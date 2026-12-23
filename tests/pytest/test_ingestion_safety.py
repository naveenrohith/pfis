"""Ownership, atomicity, and privacy regression tests for source ingestion."""

from datetime import UTC, datetime

from app.models.email import RawEmail
from app.services.connectors.source_record import SourceRecord, SourceType
from app.services.domain_events import domain_event_dispatcher
from app.services.ingestion.persistence import persist_source_records
from sqlalchemy import select

from tests.pytest.helpers import create_user


def _record(user_id: str, message_id: str | None, *, source_type=SourceType.GMAIL):
    return SourceRecord(
        user_id=user_id,
        source_type=source_type,
        source_message_id=message_id,
        sender="HDFC Bank <alerts@hdfcbank.net>",
        subject="Payment alert",
        body="INR 750.00 was debited via UPI to BOOKMYSHOW",
        received_at=datetime(2026, 7, 20, tzinfo=UTC),
    )


async def test_source_record_ownership_mismatch_is_rejected(client, test_session_factory):
    owner = await create_user(client, "source-owner")
    other = await create_user(client, "source-other")

    async with test_session_factory() as db:
        stats = await persist_source_records(
            db,
            owner["id"],
            SourceType.GMAIL,
            [
                _record(other["id"], "cross-user"),
                _record(owner["id"], "wrong-source", source_type=SourceType.DEMO),
            ],
        )
        await db.commit()
        stored = await db.scalars(select(RawEmail).where(RawEmail.user_id == owner["id"]))

    assert stats["emails_failed"] == 2
    assert stats["emails_stored"] == 0
    assert all(error["error"] == "source_ownership_mismatch" for error in stats["errors"])
    assert list(stored) == []


async def test_source_persistence_rolls_back_when_event_publication_fails(
    client, test_session_factory, monkeypatch
):
    user = await create_user(client, "source-atomic")
    secret = "raw-email-secret-must-not-leak"

    async def fail_publish(_event):
        raise RuntimeError(secret)

    monkeypatch.setattr(domain_event_dispatcher, "publish", fail_publish)

    async with test_session_factory() as db:
        stats = await persist_source_records(
            db,
            user["id"],
            SourceType.GMAIL,
            [_record(user["id"], "event-failure")],
        )
        await db.commit()
        stored = await db.scalar(
            select(RawEmail).where(RawEmail.gmail_message_id == f"{user['id']}:event-failure")
        )

    assert stats["emails_failed"] == 1
    assert stats["emails_stored"] == 0
    assert secret not in str(stats)
    assert stats["errors"][0]["error"] == "source_processing_runtimeerror"
    assert stored is None


async def test_duplicate_source_records_are_counted_without_double_storage(
    client, test_session_factory
):
    user = await create_user(client, "source-duplicate")
    record = _record(user["id"], "same-message")

    async with test_session_factory() as db:
        stats = await persist_source_records(
            db,
            user["id"],
            SourceType.GMAIL,
            [record, record],
        )
        await db.commit()
        stored = await db.scalars(select(RawEmail).where(RawEmail.user_id == user["id"]))

    assert stats["emails_stored"] == 1
    assert stats["emails_skipped_duplicate"] == 1
    assert len(list(stored)) == 1


async def test_legacy_unscoped_message_id_is_reused_without_duplicate_evidence(
    client, test_session_factory
):
    user = await create_user(client, "legacy-message-id")
    record = _record(user["id"], "legacy-message")

    async with test_session_factory() as db:
        db.add(
            RawEmail(
                user_id=user["id"],
                gmail_message_id="legacy-message",
                subject="Existing legacy source",
                body="The pre-multi-user row remains the canonical evidence.",
            )
        )
        await db.commit()

        stats = await persist_source_records(db, user["id"], SourceType.GMAIL, [record])
        await db.commit()
        stored = list(await db.scalars(select(RawEmail).where(RawEmail.user_id == user["id"])))

    assert stats["emails_stored"] == 0
    assert stats["emails_skipped_duplicate"] == 1
    assert len(stored) == 1


async def test_legacy_and_scoped_message_ids_are_duplicate_safe(client, test_session_factory):
    user = await create_user(client, "legacy-and-scoped-message-id")
    record = _record(user["id"], "dual-message")

    async with test_session_factory() as db:
        db.add_all(
            [
                RawEmail(
                    user_id=user["id"],
                    gmail_message_id="dual-message",
                    subject="Existing legacy source",
                ),
                RawEmail(
                    user_id=user["id"],
                    gmail_message_id=f'{user["id"]}:dual-message',
                    subject="Existing scoped source",
                ),
            ]
        )
        await db.commit()

        stats = await persist_source_records(db, user["id"], SourceType.GMAIL, [record])
        await db.commit()
        stored = list(await db.scalars(select(RawEmail).where(RawEmail.user_id == user["id"])))

    assert stats["emails_stored"] == 0
    assert stats["emails_skipped_duplicate"] == 1
    assert len(stored) == 2


async def test_batch_dedup_uses_one_lookup_for_mixed_new_existing_and_repeated_ids(
    client, test_session_factory
):
    import app.database as database_module

    from tests.pytest.query_budget_helpers import QueryRecorder

    user = await create_user(client, "batch-dedup")
    async with test_session_factory() as db:
        db.add_all(
            [
                RawEmail(user_id=user["id"], gmail_message_id=f'{user["id"]}:existing-{index}')
                for index in range(5)
            ]
        )
        await db.commit()

        records = [_record(user["id"], f"existing-{index}") for index in range(5)]
        records += [_record(user["id"], f"new-{index}") for index in range(20)]
        records.append(_record(user["id"], "new-0"))

        with QueryRecorder(database_module.engine.sync_engine) as recorder:
            stats = await persist_source_records(db, user["id"], SourceType.GMAIL, records)
        await db.commit()
        stored = list(await db.scalars(select(RawEmail).where(RawEmail.user_id == user["id"])))

    lookups = [
        statement
        for statement in recorder.statements
        if statement.lstrip().upper().startswith("SELECT") and "raw_emails" in statement
    ]
    assert len(lookups) == 1
    assert stats["emails_stored"] == 20
    assert stats["emails_skipped_duplicate"] == 6
    assert len(stored) == 25

"""API regression tests for email counts, correction learning, and pipeline behavior."""

# pyright: reportMissingImports=false

from __future__ import annotations

from datetime import UTC, datetime

from app.models.category import Merchant, UserMerchantRule
from app.models.email import RawEmail
from app.models.sync import ParseFailure, UserCorrection
from app.models.transaction import Transaction
from app.services.parser.normalizer import invalidate_merchant_cache, resolve_merchant
from app.services.parser.pipeline import retry_parse_failures
from sqlalchemy import select

from tests.pytest.helpers import create_user


async def test_spending_drill_matches_summary_before_pagination(client):
    user = await create_user(client, "spending")
    categories = (await client.get("/api/categories/")).json()
    food = next(c for c in categories if c["name"] == "Food")
    params = {"user_id": user["id"], "month": 5, "year": 2026}
    for kind, amount, status in [
        ("debit", 250, "completed"),
        ("refund", 50, "posted"),
        ("credit", 5000, "completed"),
        ("debit", 1000, "pending"),
    ]:
        response = await client.post(
            "/api/transactions/",
            params={"user_id": user["id"]},
            json={
                "amount": amount,
                "transaction_type": kind,
                "transaction_status": status,
                "merchant_raw": "Local Cafe",
                "category_id": food["id"],
                "transaction_date": "2026-05-05",
                "reference_id": f"CAFE{amount}",
            },
        )
        response.raise_for_status()
    summary = await client.get("/api/transactions/summary", params=params)
    summary.raise_for_status()
    category = summary.json()["category_breakdown"][0]
    assert category["total"] == 200
    assert category["count"] == 2
    params["category_id"] = food["id"]
    ledger = await client.get("/api/transactions/", params=params)
    assert len(ledger.json()) == 4
    rows = []
    for offset in (0, 1):
        page = await client.get(
            "/api/transactions/",
            params={**params, "spend_only": True, "limit": 1, "offset": offset},
        )
        page.raise_for_status()
        assert int(page.headers["X-Total-Count"]) == category["count"]
        rows.extend(page.json())
    assert {r["transaction_type"] for r in rows} == {"debit", "refund"}


async def test_gmail_email_counts_respect_filters(client):
    user = await create_user(client, "counts")

    sync_response = await client.post(f"/api/gmail/demo-sync?user_id={user['id']}")
    sync_response.raise_for_status()
    assert sync_response.json()["stats"]["emails_stored"] == 13

    unprocessed = await client.get(f"/api/gmail/emails?user_id={user['id']}&processed=false")
    unprocessed.raise_for_status()
    unprocessed_payload = unprocessed.json()
    assert unprocessed_payload["total"] == 13
    assert unprocessed_payload["all_total"] == 13
    assert unprocessed_payload["processed_total"] == 0
    assert unprocessed_payload["unprocessed_total"] == 13
    assert len(unprocessed_payload["emails"]) == 13

    pipeline_response = await client.post(f"/api/pipeline/process?user_id={user['id']}")
    pipeline_response.raise_for_status()
    assert pipeline_response.json()["stats"]["stored"] == 13

    processed = await client.get(f"/api/gmail/emails?user_id={user['id']}&processed=false")
    processed.raise_for_status()
    processed_payload = processed.json()
    assert processed_payload["total"] == 0
    assert processed_payload["processed_total"] == 13
    assert processed_payload["unprocessed_total"] == 0


async def test_correction_learning_updates_alias_and_history(client, test_session_factory):
    user = await create_user(client, "learning")
    other_user = await create_user(client, "learning-other")
    categories_response = await client.get("/api/categories/")
    categories_response.raise_for_status()
    categories = categories_response.json()
    food = next(category for category in categories if category["name"] == "Food")

    create_response = await client.post(
        f"/api/transactions/?user_id={user['id']}",
        json={
            "amount": 245.0,
            "transaction_type": "debit",
            "merchant_raw": "LOCAL CAFE BLR",
            "merchant_normalized": "Local Cafe Blr",
            "category_id": food["id"],
            "transaction_date": "2026-05-05",
            "account_last4": "1234",
            "reference_id": "LCB245",
            "confidence_score": 0.72,
            "merchant_resolution_source": "user_rule",
            "merchant_resolution_confidence": 1.0,
            "merchant_rule_id": "forged-rule-id",
        },
    )
    create_response.raise_for_status()
    transaction = create_response.json()
    assert transaction["merchant_resolution_source"] == "manual"
    assert transaction["merchant_resolution_confidence"] == 1.0
    assert transaction["merchant_rule_id"] is None

    correction_response = await client.patch(
        f"/api/transactions/{transaction['id']}",
        json={
            "merchant_normalized": "Cafe Nero",
            "category_id": food["id"],
            "amount": 250.0,
        },
    )
    correction_response.raise_for_status()
    corrected = correction_response.json()
    assert corrected["merchant_normalized"] == "Cafe Nero"
    assert corrected["amount"] == 250.0
    assert corrected["reviewed_flag"] is True
    assert corrected["reviewed_at"] is not None
    assert corrected["merchant_resolution_source"] == "user_rule"
    assert corrected["merchant_resolution_confidence"] == 1.0
    assert corrected["merchant_rule_id"] is not None

    async with test_session_factory() as db:
        correction_rows = await db.execute(
            select(UserCorrection).where(UserCorrection.transaction_id == transaction["id"])
        )
        corrections = correction_rows.scalars().all()
        assert {row.field_corrected for row in corrections} >= {"merchant_normalized", "amount"}

        merchant_result = await db.execute(
            select(Merchant).where(Merchant.normalized_name == "Cafe Nero")
        )
        assert merchant_result.scalar_one_or_none() is None

        rule_result = await db.execute(
            select(UserMerchantRule).where(UserMerchantRule.user_id == user["id"])
        )
        rule = rule_result.scalar_one()
        assert rule.raw_descriptor == "LOCAL CAFE BLR"
        assert rule.normalized_name == "Cafe Nero"
        assert rule.category_id == food["id"]

        own_resolution = await resolve_merchant(db, "LOCAL CAFE BLR", user_id=user["id"])
        assert own_resolution.normalized_name == "Cafe Nero"
        assert own_resolution.category_id == food["id"]
        assert own_resolution.source == "user_rule"
        assert own_resolution.rule_id == rule.id

        other_resolution = await resolve_merchant(db, "LOCAL CAFE BLR", user_id=other_user["id"])
        assert other_resolution.normalized_name == "Local Cafe Blr"
        assert other_resolution.category_id is None
        assert other_resolution.source == "descriptor_rules"


async def test_canonical_merchant_name_outranks_a_conflicting_legacy_alias(
    test_session_factory,
):
    async with test_session_factory() as db:
        db.add(
            Merchant(
                normalized_name="Legacy custom label",
                aliases='["Amazon"]',
                category_default_id=None,
            )
        )
        await db.commit()
        invalidate_merchant_cache()
        resolution = await resolve_merchant(db, "Amazon")
        assert resolution.normalized_name == "Amazon"
        assert resolution.source == "canonical_name"
        assert resolution.confidence == 1.0


async def test_pipeline_dedup_remains_user_scoped(client):
    first_user = await create_user(client, "scopea")
    second_user = await create_user(client, "scopeb")
    categories_response = await client.get("/api/categories/")
    categories = categories_response.json()
    food = next(category for category in categories if category["name"] == "Food")

    payload = {
        "amount": 450.0,
        "transaction_type": "debit",
        "merchant_raw": "SWIGGY",
        "merchant_normalized": "Swiggy",
        "category_id": food["id"],
        "transaction_date": "2026-05-05",
        "account_last4": "1234",
        "reference_id": "shared-fingerprint",
        "confidence_score": 0.9,
    }

    response_one = await client.post(f"/api/transactions/?user_id={first_user['id']}", json=payload)
    response_two = await client.post(
        f"/api/transactions/?user_id={second_user['id']}", json=payload
    )

    response_one.raise_for_status()
    response_two.raise_for_status()
    assert response_one.json()["id"] != response_two.json()["id"]


async def test_bulk_review_updates_apply_shared_changes(client):
    user = await create_user(client, "bulkreview")
    categories_response = await client.get("/api/categories/")
    categories_response.raise_for_status()
    categories = categories_response.json()
    transport = next(category for category in categories if category["name"] == "Transport")

    created_ids = []
    for idx in range(2):
        response = await client.post(
            f"/api/transactions/?user_id={user['id']}",
            json={
                "amount": 120.0 + idx,
                "transaction_type": "debit",
                "merchant_raw": f"AUTO RICKSHAW {idx}",
                "merchant_normalized": f"Auto Rickshaw {idx}",
                "category_id": None,
                "transaction_date": "2026-05-06",
                "account_last4": "9876",
                "reference_id": f"bulk-{idx}",
                "confidence_score": 0.52,
            },
        )
        response.raise_for_status()
        payload = response.json()
        assert payload["reviewed_flag"] is False
        created_ids.append(payload["id"])

    bulk_response = await client.patch(
        f"/api/transactions/bulk-update?user_id={user['id']}",
        json={
            "transaction_ids": created_ids,
            "category_id": transport["id"],
            "transaction_type": "debit",
            "reviewed_flag": True,
        },
    )
    bulk_response.raise_for_status()
    bulk_payload = bulk_response.json()
    assert bulk_payload["requested_count"] == 2
    assert bulk_payload["updated_count"] == 2
    assert bulk_payload["failed"] == []

    list_response = await client.get(f"/api/transactions/?user_id={user['id']}&month=5&year=2026")
    list_response.raise_for_status()
    transactions = list_response.json()
    assert len(transactions) == 2
    assert all(txn["category_id"] == transport["id"] for txn in transactions)
    assert all(txn["reviewed_flag"] is True for txn in transactions)
    assert all(txn["reviewed_at"] is not None for txn in transactions)


async def test_retry_parse_failures_reclassifies_balance_alerts_as_non_transaction(
    client, test_session_factory
):
    user = await create_user(client, "retryignore")

    async with test_session_factory() as db:
        raw_email = RawEmail(
            user_id=user["id"],
            gmail_message_id=f"{user['id']}:balance-alert-1",
            subject="View: Account update for your HDFC Bank A/c",
            body=(
                "Dear Customer, the available balance in your account ending XX1441 is Rs. INR 8,795.88 "
                "as of 23-MAR-26. For real-time balance updates, call us at 1800 270 3333. "
                "Thank you for banking with us!"
            ),
            sender="HDFC Bank InstaAlerts <alerts@hdfcbank.net>",
            received_at=datetime.now(UTC),
            processed_flag=True,
        )
        db.add(raw_email)
        await db.flush()

        db.add(
            ParseFailure(
                email_id=raw_email.id,
                error_message="Invalid parse: amount=8795.88, type=None",
                parser_version=1,
                resolved=False,
            )
        )
        await db.commit()

        stats = await retry_parse_failures(db, user["id"], limit=5)
        assert stats["retried_failures"] == 1
        assert stats["skipped_non_transaction"] == 1
        assert stats["stored"] == 0

        failure_result = await db.execute(
            select(ParseFailure).where(ParseFailure.email_id == raw_email.id)
        )
        failure = failure_result.scalar_one()
        assert failure.resolved is True

        transaction_result = await db.execute(
            select(Transaction).where(Transaction.user_id == user["id"])
        )
        assert transaction_result.scalars().all() == []

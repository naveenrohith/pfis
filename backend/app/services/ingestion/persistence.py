"""Persistence helpers for connector-neutral source records."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.email import RawEmail
from app.services.classification import ClassificationType, classify_source_record
from app.services.connectors.source_record import SourceRecord, SourceType
from app.services.domain_events import DomainEvent, domain_event_dispatcher

SKIP_STORAGE_TYPES = {
    ClassificationType.OTP,
    ClassificationType.PROMOTION,
    ClassificationType.IGNORE,
}
_DEDUP_LOOKUP_CHUNK = 1000


async def persist_source_records(
    db: AsyncSession,
    user_id: str,
    source_type: SourceType,
    records: list[SourceRecord],
) -> dict[str, Any]:
    stats: dict[str, Any] = {
        "emails_fetched": len(records),
        "emails_processed": 0,
        "emails_stored": 0,
        "emails_skipped_otp": 0,
        "emails_skipped_promo": 0,
        "emails_skipped_ignore": 0,
        "emails_skipped_duplicate": 0,
        "emails_failed": 0,
        "classification_counts": {},
        "errors": [],
    }

    known_message_ids = await _existing_message_ids(db, user_id, records)

    for record in records:
        scoped_message_id = _scoped_message_id(user_id, record.source_message_id)
        if record.user_id != user_id or record.source_type != source_type:
            stats["emails_failed"] += 1
            stats["errors"].append(
                {
                    "source_message_id": scoped_message_id,
                    "error": "source_ownership_mismatch",
                }
            )
            continue
        try:
            async with db.begin_nested():
                if scoped_message_id and not known_message_ids.isdisjoint(
                    _message_id_candidates(user_id, record.source_message_id)
                ):
                    stats["emails_skipped_duplicate"] += 1
                    continue

                classification = classify_source_record(record.sender, record.subject, record.body)
                _increment(stats["classification_counts"], classification.classification.value)
                if classification.classification in SKIP_STORAGE_TYPES:
                    if classification.classification == ClassificationType.OTP:
                        stats["emails_skipped_otp"] += 1
                    elif classification.classification == ClassificationType.PROMOTION:
                        stats["emails_skipped_promo"] += 1
                    else:
                        stats["emails_skipped_ignore"] += 1
                    continue

                db.add(
                    RawEmail(
                        user_id=user_id,
                        gmail_message_id=scoped_message_id,
                        subject=record.subject,
                        body=record.body,
                        sender=record.sender,
                        received_at=record.received_at or datetime.now(UTC),
                        processed_flag=False,
                    )
                )
                await db.flush()
                await domain_event_dispatcher.publish(
                    DomainEvent(
                        "RawEmailStored",
                        user_id,
                        source_type,
                        {
                            "source_message_id": scoped_message_id,
                            "classification": classification.classification.value,
                            "confidence": classification.confidence,
                        },
                    )
                )
            if scoped_message_id:
                known_message_ids.add(scoped_message_id)
            stats["emails_processed"] += 1
            stats["emails_stored"] += 1
        except IntegrityError:
            if scoped_message_id and await _message_exists(
                db,
                user_id,
                record.source_message_id,
                scoped_message_id,
            ):
                stats["emails_skipped_duplicate"] += 1
            else:
                stats["emails_failed"] += 1
                stats["errors"].append(
                    {
                        "source_message_id": scoped_message_id,
                        "error": "database_constraint_rejected",
                    }
                )
        except Exception as exc:
            stats["emails_failed"] += 1
            stats["errors"].append(
                {
                    "source_message_id": scoped_message_id,
                    "error": f"source_processing_{type(exc).__name__.lower()}",
                }
            )

    return stats


def _scoped_message_id(user_id: str, message_id: str | None) -> str | None:
    if not message_id:
        return None
    return message_id if message_id.startswith(f"{user_id}:") else f"{user_id}:{message_id}"


def _message_id_candidates(user_id: str, message_id: str | None) -> list[str]:
    scoped_message_id = _scoped_message_id(user_id, message_id)
    if scoped_message_id is None:
        return []
    candidates = [scoped_message_id]
    if message_id and message_id != scoped_message_id:
        candidates.append(message_id)
    return candidates


def _increment(counts: dict[str, int], key: str) -> None:
    counts[key] = counts.get(key, 0) + 1


async def _existing_message_ids(
    db: AsyncSession,
    user_id: str,
    records: list[SourceRecord],
) -> set[str]:
    """Load already-stored message IDs for a whole batch in bounded IN queries."""
    candidates = sorted(
        {
            candidate
            for record in records
            if record.user_id == user_id
            for candidate in _message_id_candidates(user_id, record.source_message_id)
        }
    )
    known: set[str] = set()
    for start in range(0, len(candidates), _DEDUP_LOOKUP_CHUNK):
        chunk = candidates[start : start + _DEDUP_LOOKUP_CHUNK]
        rows = await db.scalars(
            select(RawEmail.gmail_message_id).where(
                RawEmail.user_id == user_id,
                RawEmail.gmail_message_id.in_(chunk),
            )
        )
        known.update(message_id for message_id in rows if message_id)
    return known


async def _message_exists(
    db: AsyncSession,
    user_id: str,
    message_id: str | None,
    scoped_message_id: str,
) -> bool:
    existing = await db.scalar(
        select(RawEmail.id).where(
            RawEmail.user_id == user_id,
            RawEmail.gmail_message_id.in_(_message_id_candidates(user_id, message_id)),
        )
    )
    return existing is not None

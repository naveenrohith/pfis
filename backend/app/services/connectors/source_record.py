"""Source record contract for connector-driven ingestion."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from enum import Enum


class SourceType(str, Enum):
    GMAIL = "gmail"
    DEMO = "demo"
    SMS = "sms"
    PDF = "pdf"
    BANK_API = "bank_api"


@dataclass(frozen=True)
class SourceRecord:
    """Connector-neutral source payload that can feed the parser pipeline."""

    user_id: str
    source_type: SourceType
    source_message_id: str | None
    sender: str
    subject: str
    body: str
    received_at: datetime | None = None

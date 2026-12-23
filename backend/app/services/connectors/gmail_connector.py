"""Gmail connector implementation for connector-driven ingestion."""

from __future__ import annotations

import asyncio
import base64
import logging
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime, timedelta
from typing import Any

from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError

from app.models.email import GmailAccount
from app.security import decrypt_secret, encrypt_secret
from app.services.classification.engine import KNOWN_BANK_SENDERS
from app.services.connectors.base import (
    BackfillOptions,
    ConnectorBatch,
    ConnectorCursor,
    ConnectorError,
    ConnectorErrorType,
)
from app.services.connectors.errors import classify_connector_exception, is_rate_limited
from app.services.connectors.source_record import SourceRecord, SourceType
from app.services.gmail.oauth_service import build_credentials
from app.utils.text import clean_html_to_text

logger = logging.getLogger(__name__)

# Gmail enforces a per-user, per-minute quota. Waiting up to ~1 minute lets the
# window reset instead of failing a whole backfill on one throttled request.
RATE_LIMIT_BACKOFF_SECONDS = (2.0, 4.0, 8.0, 16.0, 32.0)
MAX_RETRY_AFTER_SECONDS = 60.0
_sleep = asyncio.sleep

KnownMessageIdsLookup = Callable[[list[str]], Awaitable[set[str]]]


def _retry_after_seconds(exc: Exception) -> float | None:
    headers = getattr(exc, "resp", None)
    getter = getattr(headers, "get", None)
    if not callable(getter):
        return None
    try:
        value = float(getter("retry-after"))
    except (TypeError, ValueError):
        return None
    return value if value >= 0 else None


class GmailRequestPacer:
    """Spaces out sequential Gmail requests after throttling, then relaxes on success."""

    MIN_GAP_SECONDS = 0.25
    MAX_GAP_SECONDS = 2.0

    def __init__(self) -> None:
        self.gap_seconds = 0.0

    async def wait(self) -> None:
        if self.gap_seconds > 0:
            await _sleep(self.gap_seconds)

    def throttled(self) -> None:
        self.gap_seconds = min(
            max(self.gap_seconds * 2, self.MIN_GAP_SECONDS), self.MAX_GAP_SECONDS
        )

    def succeeded(self) -> None:
        self.gap_seconds *= 0.9
        if self.gap_seconds < 0.05:
            self.gap_seconds = 0.0


async def execute_gmail_request(request: Any, pacer: GmailRequestPacer | None = None) -> Any:
    """Execute one Gmail API request, backing off while Gmail rate-limits the user."""
    attempt = 0
    while True:
        if pacer is not None:
            await pacer.wait()
        try:
            response = await asyncio.to_thread(request.execute)
        except HttpError as exc:
            if attempt >= len(RATE_LIMIT_BACKOFF_SECONDS) or not is_rate_limited(exc):
                raise
            if pacer is not None:
                pacer.throttled()
            delay = RATE_LIMIT_BACKOFF_SECONDS[attempt]
            attempt += 1
            wait = min(max(delay, _retry_after_seconds(exc) or 0.0), MAX_RETRY_AFTER_SECONDS)
            logger.info("Gmail rate limit reached; retrying in %.0fs", wait)
            await _sleep(wait)
            continue
        if pacer is not None:
            pacer.succeeded()
        return response


class GmailConnector:
    source_type = SourceType.GMAIL.value

    def __init__(
        self,
        account: GmailAccount,
        known_message_ids: KnownMessageIdsLookup | None = None,
    ) -> None:
        self.account = account
        self._service: Any | None = None
        self._refreshed_credentials: Any | None = None
        # Already-stored messages are skipped by persistence anyway; filtering
        # them before messages.get saves most of the Gmail quota on re-syncs.
        self._known_message_ids = known_message_ids
        self._pacer = GmailRequestPacer()
        self.known_skipped = 0

    async def refresh_credentials(self) -> dict[str, Any]:
        service, credentials, refreshed = await asyncio.to_thread(self._build_service_sync)
        self._service = service
        if refreshed:
            self.account.access_token_ref = encrypt_secret(credentials.token)
            self.account.refresh_token_ref = encrypt_secret(
                credentials.refresh_token or decrypt_secret(self.account.refresh_token_ref) or ""
            )
            token_expiry = credentials.expiry
            if token_expiry is not None and token_expiry.tzinfo is None:
                token_expiry = token_expiry.replace(tzinfo=UTC)
            self.account.token_expires_at = token_expiry
            self._refreshed_credentials = credentials
        return {"refreshed": refreshed}

    async def fetch_incremental(self, user_id: str, cursor: ConnectorCursor) -> ConnectorBatch:
        service = await self._service_or_refresh()
        fallback_used = False
        latest_history_id: str | None = None
        coverage_metrics: dict[str, int | float | bool] = {
            "coverage_complete": True,
            "coverage_truncated": False,
            "coverage_pages": 0,
        }

        # The fallback window starts at the last *completed* sync (with overlap) and
        # is listed exhaustively: the date bound keeps it finite, and truncating it
        # would let the promoted cursor skip the remaining messages permanently.
        if cursor.history_id:
            try:
                refs, latest_history_id = await self._list_message_refs_by_history(
                    service, cursor.history_id
                )
            except HttpError as exc:
                if getattr(exc.resp, "status", None) != 404:
                    raise
                fallback_used = True
                refs, coverage_metrics = await self._list_message_refs_by_query_with_metadata(
                    service,
                    self._build_incremental_query(self.account.last_synced_at),
                    None,
                )
        else:
            fallback_used = True
            refs, coverage_metrics = await self._list_message_refs_by_query_with_metadata(
                service,
                self._build_incremental_query(self.account.last_synced_at),
                None,
            )

        records, errors = await self._message_refs_to_records(service, user_id, refs)
        return ConnectorBatch(
            records=records,
            cursor=ConnectorCursor(
                history_id=latest_history_id or await self._get_current_history_id(service),
                fallback_used=fallback_used,
            ),
            metrics={
                "fetched": len(refs),
                "records": len(records),
                "message_failures": len(errors),
                "known_skipped": self.known_skipped,
                "fallback_used": fallback_used,
                "credentials_refreshed": self._refreshed_credentials is not None,
                **coverage_metrics,
            },
            errors=errors,
        )

    async def fetch_backfill(self, user_id: str, options: BackfillOptions) -> ConnectorBatch:
        service = await self._service_or_refresh()
        refs, coverage_metrics = await self._list_message_refs_by_query_with_metadata(
            service,
            self._build_sender_query(),
            options.max_results,
        )
        records, errors = await self._message_refs_to_records(service, user_id, refs)
        return ConnectorBatch(
            records=records,
            cursor=ConnectorCursor(history_id=await self._get_current_history_id(service)),
            metrics={
                "fetched": len(refs),
                "records": len(records),
                "message_failures": len(errors),
                "known_skipped": self.known_skipped,
                "fallback_used": False,
                "credentials_refreshed": self._refreshed_credentials is not None,
                **coverage_metrics,
            },
            errors=errors,
        )

    def _build_service_sync(self):
        credentials = build_credentials(
            decrypt_secret(self.account.access_token_ref) or "",
            decrypt_secret(self.account.refresh_token_ref) or "",
            self.account.token_expires_at,
        )
        refreshed = False
        should_refresh = bool(
            credentials.refresh_token and (credentials.expiry is None or credentials.expired)
        )
        if should_refresh:
            logger.info("Refreshing Gmail access credentials")
            credentials.refresh(Request())
            refreshed = True
        return build("gmail", "v1", credentials=credentials), credentials, refreshed

    async def _service_or_refresh(self):
        if self._service is None:
            await self.refresh_credentials()
        return self._service

    @staticmethod
    def _build_sender_query() -> str:
        sender_list = " OR ".join(KNOWN_BANK_SENDERS.keys())
        keyword_query = (
            '"debited" OR "credited" OR "spent" OR "transaction" OR "payment" OR '
            '"UPI" OR "card" OR "account" OR "bank" OR "refund"'
        )
        return f"(from:({sender_list}) OR {keyword_query})"

    @classmethod
    def _build_incremental_query(cls, last_completed_sync_at: datetime | None) -> str:
        base_query = cls._build_sender_query()
        if last_completed_sync_at is None:
            return f"({base_query}) newer_than:7d"
        if last_completed_sync_at.tzinfo is None:
            last_completed_sync_at = last_completed_sync_at.replace(tzinfo=UTC)
        after = (last_completed_sync_at - timedelta(days=1)).strftime("%Y/%m/%d")
        return f"({base_query}) after:{after}"

    @staticmethod
    async def _get_current_history_id(service) -> str | None:
        request = service.users().getProfile(userId="me")
        profile = await execute_gmail_request(request)
        history_id = profile.get("historyId")
        return str(history_id) if history_id else None

    @staticmethod
    async def _list_message_refs_by_query(
        service, query: str, max_results: int | None
    ) -> list[dict]:
        """Return message refs while preserving the legacy list-only helper contract."""

        messages, _ = await GmailConnector._list_message_refs_by_query_with_metadata(
            service, query, max_results
        )
        return messages

    @staticmethod
    async def _list_message_refs_by_query_with_metadata(
        service, query: str, max_results: int | None
    ) -> tuple[list[dict], dict[str, int | float | bool]]:
        """List refs and report whether Gmail pagination was fully exhausted."""

        messages: list[dict[str, Any]] = []
        next_page_token: str | None = None
        seen_page_tokens: set[str] = set()
        page_count = 0
        result_size_estimate = 0
        truncated = False
        while True:
            page_size = 500 if max_results is None else min(max_results - len(messages), 500)
            if page_size <= 0:
                truncated = bool(next_page_token)
                break

            list_kwargs: dict[str, Any] = {
                "userId": "me",
                "q": query,
                "maxResults": page_size,
            }
            if next_page_token:
                list_kwargs["pageToken"] = next_page_token

            request = service.users().messages().list(**list_kwargs)
            response = await execute_gmail_request(request)
            page_count += 1
            messages.extend(response.get("messages", []))
            result_size_estimate = max(
                result_size_estimate,
                int(response.get("resultSizeEstimate") or 0),
            )
            next_page_token = response.get("nextPageToken")
            if next_page_token and next_page_token in seen_page_tokens:
                raise RuntimeError("Gmail pagination repeated a page token")
            if next_page_token:
                seen_page_tokens.add(next_page_token)
            if not next_page_token:
                truncated = bool(
                    max_results is not None
                    and (len(messages) > max_results or result_size_estimate > max_results)
                )
                break
            if max_results is not None and len(messages) >= max_results:
                truncated = True
                break

        return messages[:max_results] if max_results is not None else messages, {
            "coverage_complete": not truncated,
            "coverage_truncated": truncated,
            "coverage_pages": page_count,
            "coverage_result_size_estimate": result_size_estimate,
        }

    @staticmethod
    async def _list_message_refs_by_history(
        service, start_history_id: str
    ) -> tuple[list[dict], str | None]:
        messages_by_id: dict[str, dict] = {}
        next_page_token = None
        seen_page_tokens: set[str] = set()
        latest_history_id: str | None = None

        while True:
            list_kwargs = {
                "userId": "me",
                "startHistoryId": start_history_id,
                "historyTypes": ["messageAdded"],
                "maxResults": 500,
            }
            if next_page_token:
                list_kwargs["pageToken"] = next_page_token

            request = service.users().history().list(**list_kwargs)
            response = await execute_gmail_request(request)
            latest_history_id = str(response.get("historyId") or latest_history_id or "")
            for item in response.get("history", []):
                for added in item.get("messagesAdded", []):
                    message = added.get("message") or {}
                    message_id = message.get("id")
                    if message_id:
                        messages_by_id[message_id] = {"id": message_id}

            next_page_token = response.get("nextPageToken")
            if next_page_token and next_page_token in seen_page_tokens:
                raise RuntimeError("Gmail history pagination repeated a page token")
            if next_page_token:
                seen_page_tokens.add(next_page_token)
            if not next_page_token:
                break

        return list(messages_by_id.values()), latest_history_id or None

    async def _message_refs_to_records(
        self,
        service,
        user_id: str,
        refs: list[dict],
    ) -> tuple[list[SourceRecord], list[ConnectorError]]:
        records: list[SourceRecord] = []
        errors: list[ConnectorError] = []
        self.known_skipped = 0
        known: set[str] = set()
        if self._known_message_ids is not None:
            candidate_ids = [
                ref["id"] for ref in refs if isinstance(ref.get("id"), str) and ref.get("id")
            ]
            if candidate_ids:
                known = await self._known_message_ids(candidate_ids)
        for ref in refs:
            message_id = ref.get("id")
            if isinstance(message_id, str) and message_id in known:
                self.known_skipped += 1
                continue
            if not isinstance(message_id, str) or not message_id:
                errors.append(
                    ConnectorError(
                        ConnectorErrorType.UNKNOWN,
                        "Gmail returned an invalid message reference",
                        False,
                    )
                )
                continue
            try:
                request = service.users().messages().get(userId="me", id=message_id, format="full")
                message = await execute_gmail_request(request, self._pacer)
                records.append(self._message_to_record(user_id, message))
            except Exception as exc:
                error_type = classify_connector_exception(exc)
                if error_type != ConnectorErrorType.UNKNOWN:
                    raise
                errors.append(
                    ConnectorError(
                        ConnectorErrorType.UNKNOWN,
                        "Gmail message could not be decoded",
                        False,
                    )
                )
        return records, errors

    @classmethod
    def _message_to_record(cls, user_id: str, message: dict) -> SourceRecord:
        payload = message.get("payload", {})
        headers = cls._extract_headers(payload.get("headers", []))
        received_at = cls._parse_internal_date(message.get("internalDate"))
        return SourceRecord(
            user_id=user_id,
            source_type=SourceType.GMAIL,
            source_message_id=message.get("id"),
            sender=headers.get("from", ""),
            subject=headers.get("subject", ""),
            body=clean_html_to_text(cls._extract_email_body(payload)),
            received_at=received_at,
        )

    @staticmethod
    def _parse_internal_date(value: object) -> datetime | None:
        try:
            internal_date_ms = int(str(value))
            if internal_date_ms <= 0:
                return None
            return datetime.fromtimestamp(internal_date_ms / 1000, tz=UTC)
        except (OverflowError, TypeError, ValueError):
            return None

    @staticmethod
    def _extract_headers(headers: list[dict]) -> dict:
        result = {}
        for header in headers:
            name = header.get("name", "").lower()
            if name in ("from", "subject", "date"):
                result[name] = header.get("value", "")
        return result

    @classmethod
    def _extract_email_body(cls, payload: dict) -> str:
        if "body" in payload and payload["body"].get("data"):
            return base64.urlsafe_b64decode(payload["body"]["data"]).decode(
                "utf-8", errors="replace"
            )

        parts = payload.get("parts", [])
        for part in parts:
            if part.get("mimeType") == "text/plain" and part.get("body", {}).get("data"):
                return base64.urlsafe_b64decode(part["body"]["data"]).decode(
                    "utf-8", errors="replace"
                )
            if "parts" in part:
                nested_body = cls._extract_email_body(part)
                if nested_body:
                    return nested_body

        for part in parts:
            if part.get("mimeType") == "text/html" and part.get("body", {}).get("data"):
                return base64.urlsafe_b64decode(part["body"]["data"]).decode(
                    "utf-8", errors="replace"
                )
        return ""

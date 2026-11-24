"""Connector retry/error classification."""

from __future__ import annotations

import json

from google.auth.exceptions import RefreshError
from googleapiclient.errors import HttpError

from app.services.connectors.base import ConnectorErrorType

# Google APIs report quota and rate limits as HTTP 403 with these reasons.
# They are recoverable by waiting and must never be treated as revoked access.
_RATE_LIMIT_REASONS = frozenset(
    {
        "ratelimitexceeded",
        "userratelimitexceeded",
        "quotaexceeded",
        "dailylimitexceeded",
        "rate_limit_exceeded",
        "resource_exhausted",
    }
)
_RATE_LIMIT_MESSAGES = ("quota exceeded", "rate limit exceeded", "ratelimitexceeded")


def _google_error_reasons(exc: HttpError) -> set[str]:
    content = getattr(exc, "content", b"")
    try:
        data = json.loads(content.decode("utf-8") if isinstance(content, bytes) else content)
    except (TypeError, ValueError, UnicodeDecodeError):
        return set()
    if isinstance(data, list) and data:
        data = data[0]
    error = data.get("error") if isinstance(data, dict) else None
    if not isinstance(error, dict):
        return set()
    reasons = {error.get("status")}
    for key in ("errors", "details"):
        items = error.get(key)
        if isinstance(items, list):
            reasons.update(item.get("reason") for item in items if isinstance(item, dict))
    return {reason.lower() for reason in reasons if isinstance(reason, str)}


def is_rate_limited(exc: Exception) -> bool:
    """Return whether a provider exception is a quota or rate-limit rejection."""
    if not isinstance(exc, HttpError):
        return False
    status = getattr(getattr(exc, "resp", None), "status", None)
    if status == 429:
        return True
    if status != 403:
        return False
    if _google_error_reasons(exc) & _RATE_LIMIT_REASONS:
        return True
    message = str(exc).lower()
    return any(token in message for token in _RATE_LIMIT_MESSAGES)


def classify_connector_exception(exc: Exception) -> ConnectorErrorType:
    message = str(exc).lower()
    status = getattr(getattr(exc, "resp", None), "status", None)

    if isinstance(exc, RefreshError):
        return ConnectorErrorType.PERMANENT

    if isinstance(exc, HttpError):
        if is_rate_limited(exc):
            return ConnectorErrorType.TRANSIENT
        if status in {401, 403}:
            return ConnectorErrorType.PERMANENT
        if status in {408, 429, 500, 502, 503, 504}:
            return ConnectorErrorType.TRANSIENT
        return ConnectorErrorType.UNKNOWN

    if any(token in message for token in ("revoked", "invalid_grant", "invalid credential")):
        return ConnectorErrorType.PERMANENT
    if any(
        token in message
        for token in (
            "timeout",
            "temporarily",
            "rate limit",
            "connection",
            "servernotfound",
            "unable to find the server",
            "getaddrinfo",
            "dns",
            "network unreachable",
        )
    ):
        return ConnectorErrorType.TRANSIENT
    return ConnectorErrorType.UNKNOWN


def public_connector_error(
    error_type: ConnectorErrorType,
    *,
    provider_name: str = "Gmail",
) -> str:
    """Return a stable client-safe message without exposing provider details."""
    label = provider_name.strip() or "provider"
    if error_type == ConnectorErrorType.PERMANENT:
        return f"{label} authorization is invalid or revoked"
    if error_type == ConnectorErrorType.TRANSIENT:
        return f"{label} is temporarily unavailable"
    return f"{label} synchronization failed"

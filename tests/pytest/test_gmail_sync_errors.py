"""Gmail sync route maps provider failures to safe, actionable responses."""

from __future__ import annotations

import httplib2
import pytest
from app.api.routes import gmail as gmail_routes
from app.models.email import GmailAccount
from app.services.ingestion.activity import UserUnavailableError
from google.auth.exceptions import RefreshError
from googleapiclient.errors import HttpError

from tests.pytest.helpers import create_user

SECRET = "invalid_grant refresh_token=provider-secret"


def _http_error(status: int) -> HttpError:
    return HttpError(httplib2.Response({"status": status}), SECRET.encode())


@pytest.mark.parametrize(
    ("error", "status", "message"),
    [
        (
            RefreshError(SECRET),
            409,
            "Gmail authorization is invalid or revoked. Reconnect Gmail to continue.",
        ),
        (
            _http_error(401),
            409,
            "Gmail authorization is invalid or revoked. Reconnect Gmail to continue.",
        ),
        (_http_error(503), 503, "Internal server error"),
        (_http_error(429), 503, "Internal server error"),
        (
            UserUnavailableError(SECRET),
            409,
            "This account is no longer available for sync.",
        ),
    ],
)
async def test_gmail_sync_route_maps_provider_failures(
    client, test_session_factory, monkeypatch, error, status, message
):
    user = await create_user(client, f"gmail-sync-error-{status}")
    async with test_session_factory() as db:
        db.add(
            GmailAccount(
                user_id=user["id"],
                google_account_id=f"gmail-sync-error-{user['id']}",
                access_token_ref="access",
                refresh_token_ref="refresh",
            )
        )
        await db.commit()

    async def fail_sync(**_kwargs):
        raise error

    monkeypatch.setattr(gmail_routes, "sync_gmail_emails", fail_sync)

    response = await client.post(f"/api/gmail/sync?user_id={user['id']}")

    assert response.status_code == status
    assert response.json()["error"]["message"] == message
    assert "provider-secret" not in response.text

"""Shared request-validation helpers for API schemas."""

from typing import Any

from pydantic import field_validator


def reject_explicit_null(*fields: str) -> Any:
    """Reject an explicit JSON ``null`` for optional PATCH fields backed by NOT NULL columns.

    Omitting the field still means "leave unchanged"; only a supplied ``null`` is invalid.
    """

    def _reject(cls: type, value: object) -> object:
        if value is None:
            raise ValueError("This field cannot be null; omit it to leave it unchanged")
        return value

    return field_validator(*fields, mode="before")(_reject)

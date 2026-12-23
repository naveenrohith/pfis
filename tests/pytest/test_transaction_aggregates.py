"""Month range predicates shared by read models."""

from datetime import date

import pytest
from app.services.transaction_aggregates import month_date_bounds


@pytest.mark.parametrize(
    ("month", "year", "expected"),
    [
        (12, 2026, (date(2026, 12, 1), date(2027, 1, 1))),
        (2, 2028, (date(2028, 2, 1), date(2028, 3, 1))),
        (1, 2026, (date(2026, 1, 1), date(2026, 2, 1))),
    ],
)
def test_month_date_bounds_are_half_open_and_roll_over_years(month, year, expected):
    assert month_date_bounds(month, year) == expected

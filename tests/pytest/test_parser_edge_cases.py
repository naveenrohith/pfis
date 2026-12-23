"""Parser edge case tests — empty bodies, HTML-only, amount vs balance."""

import pytest
from app.services.parser import patterns
from app.services.parser.bank_parsers import GenericParser, HDFCParser, ICICIParser, SBIParser
from app.services.parser.normalizer import _clean_merchant_name


def test_parse_email_with_empty_body():
    """Parser handles empty body gracefully."""
    parser = GenericParser()
    result = parser.parse("Alert", "")
    assert result.amount is None
    assert result.confidence_score == 0.0


def test_parse_email_with_html_only():
    """Parser strips HTML and still extracts data."""
    parser = GenericParser()
    html_body = """
    <html><body>
    <p>Dear Customer,</p>
    <p>Rs.1,500.00 has been debited from your account XX1234 on 05-05-2026.</p>
    <p>Available balance: Rs.25,000.00</p>
    </body></html>
    """
    result = parser.parse("Transaction Alert", html_body)
    assert result.amount == 1500.0
    assert result.transaction_type is not None
    assert result.transaction_type.value == "debit"


def test_amount_extraction_prefers_transaction_context():
    """Amount extraction picks transaction amount over balance."""
    text = "Rs.500.00 has been debited from your account. Avl bal: Rs.45,670.00"
    amount = patterns.extract_amount(text)
    assert amount == 500.0


def test_amount_extraction_ignores_standalone_balance():
    """A balance is never promoted to the transaction amount."""
    text = "Your available balance is Rs.45,670.00 as of today."
    assert patterns.extract_amount(text) is None


@pytest.mark.parametrize(
    ("parser", "body", "amount", "transaction_type"),
    [
        (
            HDFCParser(),
            "Your A/c XX1234 is debited with INR 500.00 on 05-06-2026 towards "
            "UPI/SAMPLEMART. Avl Bal Rs. 45,000.00",
            500.0,
            "debit",
        ),
        (
            ICICIParser(),
            "Your ICICI Bank Credit Card XX4321 has been used for INR 1,299.00 at "
            "AMAZON on 05-Jun-2026. Avl Limit: Rs 50,000.00",
            1299.0,
            "debit",
        ),
        (
            ICICIParser(),
            "Your ICICI Bank Account XX1234 is credited with INR 50,000.00 on "
            "05-Jun-2026 by NEFT. Available balance: Rs 1,20,000.00",
            50000.0,
            "credit",
        ),
    ],
)
def test_bank_parsers_choose_transaction_amount_over_balance_or_limit(
    parser, body, amount, transaction_type
):
    result = parser.parse("Transaction alert", body)

    assert result.amount == amount
    assert result.currency == "INR"
    assert result.transaction_type is not None
    assert result.transaction_type.value == transaction_type


def test_amount_fallback_picks_earliest_non_balance_amount_by_position():
    text = "Avl Bal Rs 9,999.00. Amount ₹ 250.00 paid at SAMPLE STORE."
    assert patterns.extract_amount(text) == 250.0


def test_direction_ignores_debit_card_footer_and_card_event_stays_none():
    text = (
        "INR 50,000.00 credited to your A/c XX1234 on 05-06-2026 by NEFT. "
        "Never share your debit card PIN or OTP with anyone."
    )
    transaction_type = patterns.detect_transaction_type(text)

    assert transaction_type == "credit"
    assert patterns.detect_card_event(text, transaction_type) == "none"


def test_debit_card_usage_is_still_a_debit_purchase():
    text = "Your Debit Card XX9876 was used for Rs 420.00 at SAMPLE CAFE on 05-06-2026."
    transaction_type = patterns.detect_transaction_type(text)

    assert transaction_type == "debit"
    assert patterns.detect_card_event(text, transaction_type) == "purchase"


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("₹ 1,000.50 CR to your A/c XX1234 on 05-06-2026", "credit"),
        ("Rs 300.00 DR from your A/c XX1234 on 05-06-2026", "debit"),
    ],
)
def test_trailing_cr_dr_marker_sets_direction(text, expected):
    assert patterns.detect_transaction_type(text) == expected
    assert patterns.extract_amount(text) in {1000.5, 300.0}


def test_foreign_currency_amount_keeps_source_currency_and_ignores_inr_limit():
    body = (
        "USD 25.00 spent on your Credit Card XX4321 on 05-06-2026 at NETFLIX.COM. "
        "Available limit Rs 1,00,000.00"
    )
    result = GenericParser().parse("Card alert", body)

    assert result.amount == 25.0
    assert result.currency == "USD"
    assert result.transaction_type is not None
    assert result.transaction_type.value == "debit"


def test_date_extraction_accepts_single_digit_day_and_month():
    from datetime import date

    assert patterns.extract_date("Spent on 5/6/2026 at SAMPLE STORE") == date(2026, 6, 5)
    assert patterns.extract_date("Spent on 05/06/2026 at SAMPLE STORE") == date(2026, 6, 5)


@pytest.mark.parametrize(
    ("text", "reference", "expected"),
    [
        ("Spent on 05 Jun at SAMPLE STORE", (2026, 6, 10), (2026, 6, 5)),
        ("Spent on 28 Dec at SAMPLE STORE", (2027, 1, 2), (2026, 12, 28)),
    ],
)
def test_yearless_date_is_inferred_from_received_date(text, reference, expected):
    from datetime import date

    assert patterns.extract_date(text) is None
    assert patterns.extract_date(text, date(*reference)) == date(*expected)


def test_date_extraction_dmy4_format():
    """Date extraction handles dd-mm-yyyy format."""
    from datetime import date

    text = "Transaction on 15-03-2026 at SWIGGY"
    result = patterns.extract_date(text)
    assert result == date(2026, 3, 15)


def test_date_extraction_named_month():
    """Date extraction handles dd Mon yyyy format."""
    from datetime import date

    text = "Transaction on 05 May, 2026 at AMAZON"
    result = patterns.extract_date(text)
    assert result == date(2026, 5, 5)


def test_merchant_extraction_from_at_pattern():
    """Merchant extraction finds 'at MERCHANT' patterns."""
    text = "Rs.500.00 spent at SWIGGY via UPI on 05-05-2026"
    merchant = patterns.extract_merchant(text)
    assert merchant is not None
    assert "SWIGGY" in merchant.upper()


def test_merchant_cleaning_preserves_identity_words_and_strips_legal_suffix():
    assert (
        _clean_merchant_name("GOOGLE INDIA DIGITAL SERVICES PVT LTD")
        == "Google India Digital Services"
    )


def test_refund_takes_priority_over_credit():
    """Refund detection takes priority over generic credit keywords."""
    text = "Refund of Rs.500.00 has been credited to your account"
    txn_type = patterns.detect_transaction_type(text)
    assert txn_type == "refund"


def test_hdfc_parser_specific_patterns():
    """HDFC parser uses bank-specific patterns."""
    parser = HDFCParser()
    result = parser.parse(
        "HDFC Bank Alert",
        "Rs.1,500.00 has been debited from a/c **5678 on 05-05-26 to VPA payzomato@hdfcbank ZOMATO on 05-05-26",
    )
    assert result.bank == "HDFC"
    assert result.amount == 1500.0
    assert result.account_last4 == "5678"


def test_hdfc_parser_extracts_gateway_card_merchant():
    parser = HDFCParser()
    result = parser.parse(
        "A payment was made using your Credit Card",
        (
            "Rs. 642.00 has been debited from your HDFC Bank Credit Card ending 4349 "
            "towards RAZ*Swiggy on 16 Jun, 2026 at 12:45:10."
        ),
    )
    assert result.merchant_raw == "Swiggy"


def test_hdfc_parser_extracts_upi_credit_counterparty_and_debit_card_merchant():
    parser = HDFCParser()
    credit = parser.parse(
        "Account update",
        (
            "Rs. 2,400.00 is successfully credited to your account **1441 by VPA "
            "amazon.refunds@rapl Amazon India on 28-04-26."
        ),
    )
    debit = parser.parse(
        "Debit Card alert",
        (
            "Rs.2,200.00 is debited from your HDFC Bank Debit Card ending 1441 "
            "at PNB*Make My Trip on 26 Feb, 2026 at 08:10:00."
        ),
    )
    assert credit.merchant_raw == "Amazon India"
    assert debit.merchant_raw == "Make My Trip"


def test_sbi_parser_specific_patterns():
    """SBI parser extracts from SBI-specific format."""
    parser = SBIParser()
    result = parser.parse(
        "SBI Alert",
        "Your a/c no. XXXXXXXX1234 is debited for Rs.230.00 on 05-05-2026. Ref No 412345678901",
    )
    assert result.bank == "SBI"
    assert result.amount == 230.0
    assert result.account_last4 == "1234"


def test_icici_parser_specific_patterns():
    """ICICI parser extracts from ICICI-specific format."""
    parser = ICICIParser()
    result = parser.parse(
        "ICICI Bank Alert",
        "INR 499.00 has been debited from your ICICI Bank Account XX5678 on 05-May-2026 towards NETFLIX.COM on UPI",
    )
    assert result.bank == "ICICI"
    assert result.amount == 499.0
    assert result.account_last4 == "5678"

"""
Parser Registry
Routes emails to the correct bank-specific parser based on sender.
Fallback to GenericParser when no specific parser matches.
"""

import logging
from datetime import UTC, date, datetime, timedelta, timezone

from app.services.gmail.email_filter import is_known_sender
from app.services.parser import patterns
from app.services.parser.bank_parsers import (
    AxisParser,
    DigitalPaymentParser,
    GenericParser,
    HDFCParser,
    ICICIParser,
    KotakParser,
    SBIParser,
)
from app.services.parser.base_parser import BaseParser, ParseResult

logger = logging.getLogger(__name__)

_IST = timezone(timedelta(hours=5, minutes=30))


def _reference_date(received_at: datetime | None) -> date:
    """Indian-calendar date of receipt used to infer a missing year."""
    moment = received_at or datetime.now(UTC)
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    return moment.astimezone(_IST).date()


class ParserRegistry:
    """
    Registry of bank-specific parsers.
    Routes emails to the right parser based on sender domain.
    """

    def __init__(self) -> None:
        self._parsers: dict[str, BaseParser] = {}
        self._fallback = GenericParser()
        self._register_defaults()

    def _register_defaults(self) -> None:
        """Register all known bank parsers."""
        hdfc = HDFCParser()
        sbi = SBIParser()
        icici = ICICIParser()
        axis = AxisParser()
        kotak = KotakParser()
        digital_payment = DigitalPaymentParser()

        # Map bank names to parsers
        self._parsers["HDFC"] = hdfc
        self._parsers["HDFC_CC"] = hdfc
        self._parsers["SBI"] = sbi
        self._parsers["ICICI"] = icici
        self._parsers["ICICI_CC"] = icici
        self._parsers["AXIS"] = axis
        self._parsers["AXIS_CC"] = axis
        self._parsers["KOTAK"] = kotak

        # All others use generic
        for bank in [
            "YES",
            "PNB",
            "RBL",
            "INDUSIND",
            "FEDERAL",
        ]:
            self._parsers[bank] = self._fallback

        # Payment-network receipts have stable counterparty/amount language
        # even when no owned bank account suffix is present. Keep them
        # separate from the generic fallback so telemetry can distinguish
        # understood formats from best-effort extraction.
        for bank in ["PAYTM", "PHONEPE", "GPAY", "AMAZONPAY", "RAZORPAY", "LAZYPAY"]:
            self._parsers[bank] = digital_payment

        logger.info(f"Parser registry initialized: {len(self._parsers)} bank mappings")

    def get_parser(self, bank_name: str) -> BaseParser:
        """Get the parser for a given bank name."""
        return self._parsers.get(bank_name, self._fallback)

    def parse_email(
        self,
        sender: str,
        subject: str,
        body: str,
        received_at: datetime | None = None,
    ) -> ParseResult:
        """
        Route an email to the correct parser and return structured result.

        ``received_at`` anchors dates printed without a year ("on 05 Jun");
        when absent the current date is used.
        """
        # Identify the bank from sender
        is_known, bank_name = is_known_sender(sender)

        # Get the right parser
        parser = self.get_parser(bank_name) if is_known else self._fallback

        # Parse
        result = parser.parse(subject, body)
        combined = f"{subject} {body}"
        if result.date is None:
            result.date = patterns.extract_yearless_date(
                parser._clean_text(combined), _reference_date(received_at)
            )
            if result.date is not None:
                result.compute_confidence()
        # Security footers ("never share your debit card PIN") are not rail evidence.
        rail_text = patterns.remove_card_security_footer(combined)
        result.payment_method = patterns.detect_payment_method(rail_text)
        result.payment_rail = patterns.detect_payment_rail(rail_text)
        result.card_event = patterns.detect_card_event(
            combined,
            result.transaction_type.value if result.transaction_type else None,
        )
        result.transaction_status = patterns.detect_transaction_status(combined)
        result.transaction_timestamp = patterns.extract_transaction_timestamp(combined)
        result.used_fallback = parser is self._fallback
        result.parser_name = parser.__class__.__name__
        result.parser_version = getattr(parser, "VERSION", result.parser_version)

        # Override bank name if we know it
        if is_known:
            result.bank = bank_name

        # Merchant names and amounts stay out of INFO logs (spending data is PII-adjacent).
        logger.info(
            "Parsed [%s]: type=%s, conf=%.2f",
            result.bank,
            result.transaction_type,
            result.confidence_score,
        )

        return result


# Singleton
_registry: ParserRegistry | None = None


def get_parser_registry() -> ParserRegistry:
    """Get or create the parser registry singleton."""
    global _registry
    if _registry is None:
        _registry = ParserRegistry()
    return _registry

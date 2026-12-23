"""
Common Extraction Patterns
Shared regex patterns used across all bank parsers.
Centralizing these avoids duplication and makes improvement easier.
"""

import re
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone

# ─── Amount Extraction ───

# Rupee prefixes shared by bank-specific amount patterns: Rs / Rs. / Rs.INR / INR / ₹.
INR_PREFIX = r"(?:Rs\.?\s?(?:INR\s?)?|INR\s?|\u20B9\s?)"
AMOUNT_NUMBER = r"(\d[\d,]*(?:\.\d{1,2})?)"

# Currency token immediately before an amount. Order matters: longer tokens first.
_CURRENCY_TOKEN = r"(?P<cur>Rs\.?\s?(?:INR)?|INR|\u20B9|US\$|USD|\$|EUR|\u20AC|GBP|\u00A3|AED|SGD)"
_AMOUNT_TOKEN_RE = re.compile(
    _CURRENCY_TOKEN + r"\s?(?P<amt>\d[\d,]*(?:\.\d{1,2})?)(?![\d])",
    re.IGNORECASE,
)
_CURRENCY_BEFORE_RE = re.compile(_CURRENCY_TOKEN + r"\s?$", re.IGNORECASE)

# Context words that make a nearby amount a balance/limit snapshot, not the
# transaction amount (e.g. "Avl Bal Rs. 45,000.00", "Available limit: INR ...").
_NON_TRANSACTION_AMOUNT_CONTEXT = re.compile(
    r"\b(?:bal|balance|avl|avbl|available|limit|lmt|outstanding)\b[^\d]{0,25}$",
    re.IGNORECASE,
)
_VERB_BEFORE_AMOUNT = re.compile(
    r"\b(?:debited|credited|charged|spent|paid|withdrawn|received|refunded|deposited|"
    r"used\s+for|payment\s+of|withdrawal\s+(?:of|for)|transaction\s+of|txn\s+of|"
    r"purchase\s+of|amt|amount)"
    r"(?:\s+(?:with|for|of|by))?\s*:?\s*$",
    re.IGNORECASE,
)
_VERB_AFTER_AMOUNT = re.compile(
    r"^\s*(?:(?:has\s+been|is|was|have\s+been)\s+)?"
    r"(?:debited|credited|charged|spent|paid|withdrawn|received|refunded|deposited|"
    r"(?:CR|DR)\b)",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class AmountMatch:
    """A transaction amount with its source currency and position in the text."""

    amount: float
    currency: str
    start: int
    end: int


def normalize_currency(token: str | None) -> str:
    """Map a currency token/symbol to its ISO code. Unknown or missing tokens are INR."""
    value = (token or "").strip().upper().replace(" ", "")
    if not value or value.startswith("RS") or value in {"INR", "\u20b9"}:
        return "INR"
    if value in {"USD", "US$", "$"}:
        return "USD"
    if value in {"EUR", "\u20ac"}:
        return "EUR"
    if value in {"GBP", "\u00a3"}:
        return "GBP"
    return value


def currency_before(text: str, position: int) -> str:
    """Return the currency printed immediately before ``position`` (INR when absent)."""
    match = _CURRENCY_BEFORE_RE.search(text[max(0, position - 8) : position])
    return normalize_currency(match.group("cur") if match else None)


def _is_balance_context(text: str, start: int) -> bool:
    return bool(_NON_TRANSACTION_AMOUNT_CONTEXT.search(text[max(0, start - 40) : start]))


def _has_transaction_context(text: str, start: int, end: int) -> bool:
    return bool(
        _VERB_BEFORE_AMOUNT.search(text[max(0, start - 40) : start])
        or _VERB_AFTER_AMOUNT.search(text[end : end + 40])
    )


def find_transaction_amount(text: str) -> AmountMatch | None:
    """Locate the transaction amount and its currency.

    Amounts introduced by balance/limit wording are never chosen. Among the
    remaining candidates, the earliest amount adjacent to a transaction verb
    wins; otherwise the earliest remaining amount is used.
    """
    candidates: list[AmountMatch] = []
    contextual: list[AmountMatch] = []
    for match in _AMOUNT_TOKEN_RE.finditer(text):
        if _is_balance_context(text, match.start()):
            continue
        try:
            amount = float(match.group("amt").replace(",", ""))
        except ValueError:
            continue
        candidate = AmountMatch(
            amount=amount,
            currency=normalize_currency(match.group("cur")),
            start=match.start(),
            end=match.end(),
        )
        candidates.append(candidate)
        if _has_transaction_context(text, match.start(), match.end()):
            contextual.append(candidate)
    if contextual:
        return contextual[0]
    return candidates[0] if candidates else None


def match_amount_patterns(
    amount_patterns: Iterable[re.Pattern[str]], text: str
) -> AmountMatch | None:
    """Return the first bank-pattern amount (group 1) that is not a balance/limit."""
    for pattern in amount_patterns:
        for match in pattern.finditer(text):
            start, end = match.span(1)
            if _is_balance_context(text, match.start()):
                continue
            try:
                amount = float(match.group(1).replace(",", ""))
            except ValueError:
                continue
            return AmountMatch(amount, currency_before(text, start), start, end)
    return None


def extract_amount(text: str) -> float | None:
    """Extract the transaction amount, preferring transaction context."""
    match = find_transaction_amount(text)
    return match.amount if match else None


# ─── Transaction Type Detection ───

DEBIT_KEYWORDS = [
    r"\bdebited\b",
    r"\bspent\b",
    r"\bcharged\b",
    r"\bpurchase\b",
    r"\bpaid\b",
    r"\bwithdrawn\b",
    # A bare "debit" is a direction verb; "debit card" names a product/rail.
    r"\bdebit\b(?!\s+card)",
    r"\btransferred\b",
    r"\bpayment\s+of\b",
    r"\bpayment\s+successful\b",
    r"\b(?:credit|debit)?\s*card\b.*\bhas\s+been\s+used\s+for\b",
    r"\bcard\b[^.]{0,40}\bwas\s+used\s+for\b",
    r"\b(?:atm|cash)\s+withdrawal\b",
    r"\bis\s+debited\s+from\b",
    r"\bhas\s+been\s+debited\b",
]

CREDIT_KEYWORDS = [
    r"\bcredited\b",
    r"\breceived\b",
    r"\bdeposited\b",
    r"\bsuccessfully\s+added\s+to\s+your\s+account\b",
    r"\badded\s+to\s+your\s+account\b",
]

REFUND_KEYWORDS = [
    r"\brefund\b",
    r"\breversal\b",
    r"\breversed\b",
]


_TRAILING_DIRECTION_RE = re.compile(r"^\s*(CR|DR)\b", re.IGNORECASE)


def _keyword_spans(keywords: list[str], text: str) -> list[tuple[int, int]]:
    return [m.span() for pattern in keywords for m in re.finditer(pattern, text, re.IGNORECASE)]


def _gap(span: tuple[int, int], anchor: tuple[int, int]) -> int:
    if span[1] <= anchor[0]:
        return anchor[0] - span[1]
    if span[0] >= anchor[1]:
        return span[0] - anchor[1]
    return 0


def detect_transaction_type(text: str, amount_span: tuple[int, int] | None = None) -> str | None:
    """Detect if transaction is debit, credit, or refund.

    Direction comes from the evidence closest to the transaction amount so a
    footer ("never share your debit card PIN") cannot flip a credit alert.
    ``amount_span`` is the amount position in ``text``; when omitted, it is
    located with :func:`find_transaction_amount`.
    """
    text_lower = text.lower()

    # Check refund first (takes priority over credit)
    for pattern in REFUND_KEYWORDS:
        if re.search(pattern, text_lower):
            return "refund"

    if amount_span is None:
        amount = find_transaction_amount(text)
        amount_span = (amount.start, amount.end) if amount else None

    if amount_span is not None:
        marker = _TRAILING_DIRECTION_RE.match(text[amount_span[1] : amount_span[1] + 8])
        if marker:
            return "credit" if marker.group(1).upper() == "CR" else "debit"

    debit_spans = _keyword_spans(DEBIT_KEYWORDS, text)
    credit_spans = _keyword_spans(CREDIT_KEYWORDS, text)
    if debit_spans and credit_spans and amount_span is not None:
        nearest_debit = min(_gap(span, amount_span) for span in debit_spans)
        nearest_credit = min(_gap(span, amount_span) for span in credit_spans)
        # Ties keep the historical debit-first rule (avoids 'Credit Card' credits).
        return "credit" if nearest_credit < nearest_debit else "debit"
    if debit_spans:
        return "debit"
    if credit_spans:
        return "credit"
    return None


def detect_payment_method(text: str) -> str:
    """Identify the payment rail used by a transaction notification."""
    text_upper = text.upper()
    if "UPI" in text_upper or "VPA" in text_upper:
        return "upi"
    if "CREDIT CARD" in text_upper:
        return "credit_card"
    if "DEBIT CARD" in text_upper:
        return "debit_card"
    if "EMI" in text_upper:
        return "emi"
    if "LAZYPAY" in text_upper or "PAY LATER" in text_upper or "PAYLATER" in text_upper:
        return "pay_later"
    if "WALLET" in text_upper:
        return "wallet"
    if any(token in text_upper for token in ("NEFT", "IMPS", "RTGS")):
        return "bank_transfer"
    return "other"


def detect_payment_rail(text: str) -> str:
    """Return only the initiation rail; never infer debit-card from "debited"."""
    text_upper = text.upper()
    if re.search(r"\bATM\b", text_upper) or "CASH WITHDRAWAL" in text_upper:
        return "atm"
    if "UPI" in text_upper or "VPA" in text_upper:
        return "upi"
    if "DEBIT CARD" in text_upper:
        return "debit_card"
    if any(token in text_upper for token in ("NEFT", "IMPS", "RTGS")):
        return "transfer"
    if re.search(
        r"\b(?:bank|funds?|account)\s+transfer\b|\btransferred\b",
        text_upper,
    ):
        return "transfer"
    if "WALLET" in text_upper:
        return "wallet"
    return "other"


_CARD_FOOTER_RE = re.compile(
    r"[^.]*\b(?:never|do\s+not|don't)\s+share\b[^.]*"
    r"|\b(?:debit|credit|atm)?\s*card\s+(?:pin|cvv|details|number|expiry)\b",
    re.IGNORECASE,
)


def remove_card_security_footer(text: str) -> str:
    """Drop card security boilerplate that names a card without using it."""
    return _CARD_FOOTER_RE.sub(" ", text)


def detect_card_event(text: str, transaction_type: str | None = None) -> str:
    text_lower = text.lower()
    if "atm withdrawal" in text_lower or "cash withdrawal" in text_lower:
        return "none"
    if any(
        token in text_lower
        for token in (
            "credit card payment",
            "card payment",
            "cc billpay",
            "cc bill pay",
            "credit card bill payment",
        )
    ):
        return "payment"
    if "cashback" in text_lower:
        return "cashback"
    if "refund" in text_lower:
        return "refund"
    if "reversal" in text_lower:
        return "reversal"
    if "finance charge" in text_lower or "interest" in text_lower:
        return "interest"
    if re.search(r"\b(?:tax|gst)\b", text_lower):
        return "tax"
    if any(
        token in text_lower
        for token in (
            "annual fee",
            "processing fee",
            "late payment fee",
            "cash withdrawal fee",
            "fee charged",
            "fee of rs",
            "fee of inr",
        )
    ):
        return "fee"
    # Security/usage footers ("never share your debit card PIN") mention a card
    # without describing a card transaction.
    card_text = remove_card_security_footer(text_lower)
    if re.search(r"\bcards?\b", card_text) and transaction_type != "credit":
        return "purchase"
    return "none"


def detect_transaction_status(text: str) -> str:
    text_lower = text.lower()
    if "reversal" in text_lower and any(
        token in text_lower for token in ("initiated", "allow up to", "pending")
    ):
        return "reversal_pending"
    if "refund" in text_lower and any(
        token in text_lower for token in ("initiated", "allow up to", "pending")
    ):
        return "refund_pending"
    return "completed"


# ─── Date Extraction ───

DATE_PATTERNS = [
    # 05-05-2026, 05/05/2026, 5/6/2026 (Indian day-first order)
    (re.compile(r"(?<!\d)(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?!\d)"), "dmy4"),
    # 01 Feb, 2026 / 01 February 2026
    (re.compile(r"(\d{1,2})\s+([A-Za-z]{3,9}),?\s+(\d{4})"), "dMonth"),
    # 05-May-2026, 05-May-26
    (re.compile(r"(\d{1,2})[-/](\w{3})[-/](\d{2,4})"), "dMy"),
    # 2026-05-05
    (re.compile(r"(\d{4})[-/](\d{2})[-/](\d{2})"), "ymd"),
    # 05-05-26, 5/6/26
    (re.compile(r"(?<!\d)(\d{1,2})[-/](\d{1,2})[-/](\d{2})\b"), "dmy2"),
]

# "on 05 Jun" / "5-June" with no year printed. Only used with a reference date.
_YEARLESS_DATE_PATTERN = re.compile(
    r"(?<![\d/-])(\d{1,2})(?:st|nd|rd|th)?[\s-]+([A-Za-z]{3,9})\b(?![\s,/-]*\d)"
)

MONTH_MAP = {
    "jan": 1,
    "feb": 2,
    "mar": 3,
    "apr": 4,
    "may": 5,
    "jun": 6,
    "jul": 7,
    "aug": 8,
    "sep": 9,
    "oct": 10,
    "nov": 11,
    "dec": 12,
}


def _valid_year(year: int) -> bool:
    return 2000 <= year <= date.today().year + 1


_MONTH_NAMES = {
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "sept",
    "october",
    "november",
    "december",
}


def _yearless_month(name: str) -> int | None:
    lowered = name.lower()
    if lowered in MONTH_MAP or lowered in _MONTH_NAMES:
        return MONTH_MAP.get(lowered[:3])
    return None


def extract_yearless_date(text: str, reference_date: date) -> date | None:
    """Resolve "05 Jun" to the latest such date that is not after ``reference_date``."""
    for match in _YEARLESS_DATE_PATTERN.finditer(text):
        month = _yearless_month(match.group(2))
        if not month:
            continue
        day = int(match.group(1))
        for year in (reference_date.year, reference_date.year - 1):
            try:
                candidate = date(year, month, day)
            except ValueError:
                continue
            if candidate <= reference_date:
                return candidate
    return None


def extract_date(text: str, reference_date: date | None = None) -> date | None:
    """Extract transaction date from text.

    Dates printed without a year are resolved only when ``reference_date``
    (normally the email received date) is supplied.
    """
    for pattern, fmt in DATE_PATTERNS:
        match = pattern.search(text)
        if match:
            try:
                if fmt == "dmy4":
                    d, m, y = int(match.group(1)), int(match.group(2)), int(match.group(3))
                    if _valid_year(y):
                        return date(y, m, d)
                elif fmt == "dMonth":
                    d = int(match.group(1))
                    m_str = match.group(2).lower()[:3]
                    named_month = MONTH_MAP.get(m_str)
                    y = int(match.group(3))
                    if named_month and _valid_year(y):
                        return date(y, named_month, d)
                elif fmt == "dMy":
                    d = int(match.group(1))
                    m_str = match.group(2).lower()[:3]
                    named_month = MONTH_MAP.get(m_str)
                    if not named_month:
                        continue
                    y = int(match.group(3))
                    if y < 100:
                        y += 2000
                    if _valid_year(y):
                        return date(y, named_month, d)
                elif fmt == "ymd":
                    y, m, d = int(match.group(1)), int(match.group(2)), int(match.group(3))
                    if _valid_year(y):
                        return date(y, m, d)
                elif fmt == "dmy2":
                    d, m, y = int(match.group(1)), int(match.group(2)), int(match.group(3))
                    y += 2000
                    if _valid_year(y):
                        return date(y, m, d)
            except (ValueError, OverflowError):
                continue
    if reference_date is not None:
        return extract_yearless_date(text, reference_date)
    return None


_DATETIME_PATTERN = re.compile(
    r"(\d{1,2})\s+([A-Za-z]{3,9}),?\s+(\d{4})\s+at\s+(\d{1,2}):(\d{2})(?::(\d{2}))?",
    re.IGNORECASE,
)


def extract_transaction_timestamp(text: str) -> datetime | None:
    """Extract a bank-supplied transaction time in India Standard Time."""
    match = _DATETIME_PATTERN.search(text)
    if not match:
        return None
    try:
        day, month_name, year, hour, minute, second = match.groups()
        month = MONTH_MAP.get(month_name.lower()[:3])
        if not month:
            return None
        ist = timezone(timedelta(hours=5, minutes=30))
        return datetime(
            int(year), month, int(day), int(hour), int(minute), int(second or 0), tzinfo=ist
        )
    except ValueError:
        return None


# ─── Account Number Extraction ───

ACCOUNT_PATTERNS = [
    # XX1234, XXXX1234, X1234
    re.compile(
        r"(?:A/?c|Acct?|Account|Card)[\s.:]*(?:No\.?\s*)?(?:XX?X*)?(\d{4})\b", re.IGNORECASE
    ),
    # ending 1234
    re.compile(r"ending\s+(\d{4})\b", re.IGNORECASE),
    # XXXXXXXX1234
    re.compile(r"X{4,}(\d{4})\b"),
]


def extract_account(text: str) -> str | None:
    """Extract last 4 digits of account/card number."""
    for pattern in ACCOUNT_PATTERNS:
        match = pattern.search(text)
        if match:
            return match.group(1)
    return None


# ─── Reference ID Extraction ───

REF_PATTERNS = [
    # UPI Ref No 412345678901 / Ref No. 123456
    re.compile(r"(?:UPI\s+)?Ref\.?\s*(?:No\.?\s*)?:?\s*(\d{6,20})", re.IGNORECASE),
    # "UPI transaction reference number is 609704956003"
    re.compile(r"UPI\s+transaction\s+reference\s+number\s+is\s+(\d{6,20})", re.IGNORECASE),
    re.compile(r"UPI\s+transaction\s+reference\s+no\.?\s*:\s*(\d{6,20})", re.IGNORECASE),
    re.compile(r"Payment\s+Id\s*:?\s*([A-Za-z0-9_]{6,100})", re.IGNORECASE),
    # Transaction ID: PHO412345678906
    re.compile(r"Transaction\s+ID:?\s*(\w{6,25})", re.IGNORECASE),
    # NEFT Ref No SBIN123456789012
    re.compile(r"(?:NEFT|IMPS|RTGS)\s+Ref\s*(?:No\.?)?\s*:?\s*(\w{8,25})", re.IGNORECASE),
]


def extract_reference_id(text: str) -> str | None:
    """Extract transaction reference ID."""
    for pattern in REF_PATTERNS:
        match = pattern.search(text)
        if match:
            return match.group(1)
    return None


# ─── Merchant Extraction ───

MERCHANT_PATTERNS = [
    # HDFC NEFT credit: "from NEFT Cr-BARC0INBBIR-RANDSTAD INDIA PRIVATE LIMITED-..."
    re.compile(r"\bfrom\s+NEFT\s+Cr-[^-]+-([A-Z][A-Z0-9\s.&]+?)-", re.IGNORECASE),
    # HDFC UPI: "to VPA payzomato@hdfcbank ZOMATO on ..."
    re.compile(r"\bto\s+VPA\s+\S+\s+([A-Z][A-Z0-9\s.&-]+?)\s+on\s+\d", re.IGNORECASE),
    re.compile(r"\btowards\s+VPA\s+\S+\s+\(([^)]+)\)\s+on\s+\d", re.IGNORECASE),
    # HDFC UPI credit: "by VPA amazon.refunds@rapl Amazon India on ..."
    re.compile(r"\bby\s+VPA\s+\S+\s+([A-Z][A-Z0-9\s.&-]+?)\s+on\s+\d", re.IGNORECASE),
    # HDFC card gateway/acquirer descriptors: "towards RAZ*Swiggy on ..."
    re.compile(
        r"\btowards\s+(?:[A-Z0-9]{2,6}\*)?([A-Z][A-Z0-9\s.&_-]+?)\s+on\s+\d",
        re.IGNORECASE,
    ),
    # HDFC debit-card descriptors: "at PNB*Make My Trip on ..."
    re.compile(
        r"\bat\s+(?:[A-Z0-9]{2,6}\*)?([A-Z][A-Z0-9\s.&_-]+?)\s+on\s+\d",
        re.IGNORECASE,
    ),
    # "at SWIGGY" / "at AMAZON PAY INDIA PV"
    re.compile(
        r"\bat\s+([A-Z][A-Z0-9\s.]+?)(?:\s+(?:via|on|for|UPI|Ref|If|Available|Avl))", re.IGNORECASE
    ),
    # "to BIGBASKET" / "to SPOTIFY INDIA"
    re.compile(
        r"\bto\s+([A-Z][A-Z0-9\s.]+?)(?:\s+(?:via|using|on|was|UPI|Ref|If))",
        re.IGNORECASE,
    ),
    # "towards NETFLIX.COM" / "towards UPI-SWIGGY"
    re.compile(
        r"towards\s+(?:UPI-)?([A-Z][A-Z0-9\s./-]+?)(?:\s*(?:on|UPI|-\w+@|\.|If))", re.IGNORECASE
    ),
    # "for FLIPKART INTERNET"
    re.compile(r"\bfor\s+([A-Z][A-Z0-9\s.]+?)(?:\s+(?:on|via|UPI|Ref|If))", re.IGNORECASE),
    # "from AMAZON PAY" (refund context)
    re.compile(
        r"(?:refund|reversal)\s+from\s+([A-Z][A-Z0-9\s.]+?)(?:\s*[.\-]|\s+Avl)", re.IGNORECASE
    ),
    # "paid Rs. 350.00 to BIGBASKET via"
    re.compile(
        r"paid\s+(?:Rs\.?\s?[\d,.]+\s+)?to\s+([A-Z][A-Z0-9\s.]+?)(?:\s+(?:via|on))", re.IGNORECASE
    ),
    # "charged for FLIPKART INTERNET on"
    re.compile(
        r"charged\s+for\s+([A-Z][A-Z0-9\s./-]+?)(?:\s+on|\s*\.|\s+Available)", re.IGNORECASE
    ),
    # "credited to ... as refund from AMAZON PAY"
    re.compile(r"as\s+refund\s+from\s+([A-Z][A-Z0-9\s./-]+?)(?:\s*[.\-]|\s+Avl)", re.IGNORECASE),
]

MERCHANT_NOISE = {
    "UPI",
    "POS",
    "NEFT",
    "IMPS",
    "RTGS",
    "TXN",
    "TRANSACTION",
    "PAYMENT",
    "PURCHASE",
    "CARD",
    "DEBIT",
    "CREDIT",
    "BANK",
    "ACCOUNT",
    "CUSTOMER",
    "AVAILABLE",
    "BALANCE",
    "LIMIT",
    "ALERT",
    "MORE DETAILS",
    "DETAILS",
    "SERVICE CHARGES",
    "FEES",
    "ATM",
}


def _sanitize_merchant(merchant: str) -> str | None:
    merchant = re.sub(r"[-_]+", " ", merchant.upper())
    merchant = re.sub(r"\s+", " ", merchant).strip(" .:-")
    merchant = re.sub(r"\b(?:VPA|UTIB|HDFC|ICIC|SBIN)\b", "", merchant).strip()
    merchant = re.sub(r"\s+", " ", merchant).strip(" .:-")
    if not merchant:
        return None
    if merchant in MERCHANT_NOISE:
        return None
    if re.match(r"^(?:YOUR\s+)?(?:ACCOUNT|ACCT|A/?C|CARD|WALLET)\b", merchant):
        return None
    if merchant.isdigit() or len(merchant) < 3:
        return None
    return merchant


def extract_merchant(text: str) -> str | None:
    """Extract merchant name from text."""
    for pattern in MERCHANT_PATTERNS:
        match = pattern.search(text)
        if match:
            merchant = match.group(1).strip().rstrip(".")
            # Skip if it's just numbers, too short, or looks like an amount
            if len(merchant) >= 2 and not merchant.isdigit():
                # Skip if it starts with Rs/INR/amount pattern
                if re.match(r"^(?:Rs|INR|\d)", merchant, re.IGNORECASE):
                    continue
                sanitized = _sanitize_merchant(merchant)
                if sanitized:
                    return sanitized
    return None


def infer_generic_merchant(text: str, txn_type: str | None) -> str | None:
    """Infer a best-effort generic counterparty when the email omits merchant details."""
    text_upper = text.upper()

    if re.search(r"\bATM\b", text_upper) or "CASH WITHDRAWAL" in text_upper:
        return "ATM cash withdrawal"

    if "WALLET" in text_upper:
        if txn_type == "refund":
            return "WALLET REFUND"
        if txn_type == "credit":
            return "WALLET CREDIT"
        return "WALLET TRANSFER"

    if "UPI" in text_upper:
        if txn_type == "refund":
            return "UPI REFUND"
        if txn_type == "credit":
            return "UPI CREDIT"
        return "UPI TRANSFER"

    if "NEFT" in text_upper:
        return "NEFT CREDIT" if txn_type == "credit" else "NEFT TRANSFER"

    if "IMPS" in text_upper:
        return "IMPS CREDIT" if txn_type == "credit" else "IMPS TRANSFER"

    if "RTGS" in text_upper:
        return "RTGS CREDIT" if txn_type == "credit" else "RTGS TRANSFER"

    if any(
        token in text_upper for token in ["POS", "DEBIT CARD", "CREDIT CARD", "CHARGED", "SPENT"]
    ):
        return "CARD PURCHASE"

    if txn_type == "credit":
        return "BANK CREDIT"
    if txn_type == "refund":
        return "BANK REFUND"
    if txn_type == "debit":
        return "BANK DEBIT"
    return None

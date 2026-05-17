"""Intent router — natural-language → structured intent.

Layered:
  1. Regex / heuristic for the obvious cases (covers ~80% of real chats):
     - "50000 ăn cơm"            → AddExpense(50000, "ăn cơm")
     - "50k cafe"                → AddExpense(50000, "cafe")
     - "1.2m sách kindle"        → AddExpense(1_200_000, "sách kindle")
     - "recent" / "lịch sử"      → ListExpenses(5)
  2. LLM fallback (TODO — only when ANTHROPIC/OPENAI/GEMINI key is set).

Keep this module pure (no IO) so it's easy to unit-test.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

# "50000", "50.000", "50,000", "50k", "1.2m" — followed by optional separator + free text.
# Group 1: digits (with internal . / ,), Group 2: suffix k|m (case-insensitive),
# Group 3: rest of the line.
_LEADING_AMOUNT = re.compile(
    r"^\s*(\d[\d.,]*)\s*([kKmM]?)\s*[-:.–]?\s*(.*?)\s*$",  # noqa: RUF001 — en-dash kept on purpose, users paste it
    re.UNICODE,
)

_LEADING_INCOME_AMOUNT = re.compile(
    r"^\s*\+\s*(\d[\d.,]*)\s*([kKmM]?)\s*[-:.–]?\s*(.*?)\s*$",
    re.UNICODE,
)

_LIST_TRIGGERS = {
    "recent",
    "last",
    "show",
    "expenses",
    "show expenses",
    "show recent",
    "lịch sử",
    "gần đây",
    "chi tiêu gần đây",
    "lần gần đây",
}


@dataclass(slots=True, frozen=True)
class AddExpense:
    amount: float
    note: str | None
    category: str | None = None


@dataclass(slots=True, frozen=True)
class AddIncome:
    amount: float
    note: str | None


@dataclass(slots=True, frozen=True)
class ListExpenses:
    limit: int = 5


@dataclass(slots=True, frozen=True)
class Unknown:
    text: str


Intent = AddExpense | AddIncome | ListExpenses | Unknown


def _parse_amount(num_str: str, suffix: str) -> float | None:
    """Parse number with locale-flexible separators.

    Heuristic:
      - Comma is always thousands separator (English style) — strip.
      - Dot WITHOUT a k/m suffix is thousands separator (Vietnamese style:
        "50.000" = 50000) — strip.
      - Dot WITH a k/m suffix is decimal point ("1.2m" = 1,200,000) — keep.
    """
    has_suffix = bool(suffix)
    cleaned = num_str.replace(",", "")
    if not has_suffix:
        cleaned = cleaned.replace(".", "")
    if not cleaned:
        return None
    try:
        n = float(cleaned)
    except ValueError:
        return None
    s = suffix.lower()
    if s == "k":
        n *= 1_000
    elif s == "m":
        n *= 1_000_000
    return n if n > 0 else None


def route(text: str) -> Intent:
    t = (text or "").strip()
    if not t:
        return Unknown(text=text)

    # 1) Listing intents
    if t.lower() in _LIST_TRIGGERS:
        return ListExpenses()

    # 2) Leading '+' and amount → income
    if t.startswith("+"):
        m = _LEADING_INCOME_AMOUNT.match(t)
        if m:
            amount = _parse_amount(m.group(1), m.group(2))
            if amount is not None:
                rest = m.group(3).strip() or None
                return AddIncome(amount=amount, note=rest)

    # 3) Leading amount → expense
    m = _LEADING_AMOUNT.match(t)
    if m:
        amount = _parse_amount(m.group(1), m.group(2))
        if amount is not None:
            rest = m.group(3).strip() or None
            return AddExpense(amount=amount, note=rest)

    return Unknown(text=t)

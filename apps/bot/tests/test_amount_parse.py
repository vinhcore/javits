"""Smoke test cho parser amount — gốc của expense command."""

from __future__ import annotations

import pytest

from javits_bot.handlers.expense import _parse_amount


@pytest.mark.parametrize(
    ("token", "expected"),
    [
        ("50000", 50_000),
        ("50.000", 50_000),
        ("50,000", 50_000),
        ("50k", 50_000),
        ("50K", 50_000),
        ("1.2m", 1_200_000),
        ("1.2M", 1_200_000),
    ],
)
def test_parse_amount_valid(token: str, expected: float) -> None:
    assert _parse_amount(token) == expected


@pytest.mark.parametrize("token", ["", "abc", "-50k", "0", "k", "50x"])
def test_parse_amount_invalid(token: str) -> None:
    assert _parse_amount(token) is None

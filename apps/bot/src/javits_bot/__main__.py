"""Entrypoint: ``python -m javits_bot``.

Equivalent to the ``javits-bot`` console script defined in ``pyproject.toml``.
"""

from __future__ import annotations

import asyncio

from javits_bot.app import main

if __name__ == "__main__":
    asyncio.run(main())

"""Typed wrappers around MCP tools.

Mỗi function ở đây tương ứng 1 tool đã đăng ký ở
``apps/api/lib/mcp/tools/index.ts``. Naming convention:
backend ``expense.add`` → bot ``expense_add``.
"""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field

from javits_bot.mcp.client import get_mcp

# ---------------------------------------------------------------------
# expense.add
# ---------------------------------------------------------------------


class ExpenseAddInput(BaseModel):
    amount: float = Field(..., gt=0)
    currency: str = "VND"
    category: str | None = None
    note: str | None = None
    source: str = "BOT"


class ExpenseResult(BaseModel):
    id: str
    amount: str
    currency: str
    category: str | None = None
    note: str | None = None
    spent_at: str  # ISO

    @classmethod
    def from_api(cls, data: dict[str, Any]) -> ExpenseResult:
        return cls(
            id=data["id"],
            amount=data["amount"],
            currency=data["currency"],
            category=data.get("category"),
            note=data.get("note"),
            spent_at=data["spentAt"],
        )


class ExpenseAddResult(BaseModel):
    expense: ExpenseResult
    budget_warning: str | None = None
    category_remaining: float | None = None
    category_limit: float | None = None
    total_remaining: float | None = None
    total_budget: float | None = None

    @classmethod
    def from_api(cls, data: dict[str, Any]) -> ExpenseAddResult:
        return cls(
            expense=ExpenseResult.from_api(data),
            budget_warning=data.get("budgetWarning"),
            category_remaining=data.get("categoryRemaining"),
            category_limit=data.get("categoryLimit"),
            total_remaining=data.get("totalRemaining"),
            total_budget=data.get("totalBudget"),
        )


async def expense_add(user_id: str, payload: ExpenseAddInput) -> ExpenseAddResult:
    data = await get_mcp().call_tool(
        "expense.add",
        user_id=user_id,
        payload=payload.model_dump(exclude_none=True),
    )
    return ExpenseAddResult.from_api(data)


# ---------------------------------------------------------------------
# expense.list
# ---------------------------------------------------------------------


async def expense_list(user_id: str, *, limit: int = 10) -> list[ExpenseResult]:
    data = await get_mcp().call_tool(
        "expense.list",
        user_id=user_id,
        payload={"limit": limit},
    )
    items = data.get("items", []) if isinstance(data, dict) else []
    return [ExpenseResult.from_api(i) for i in items]


# ---------------------------------------------------------------------
# expense.smart_add — free text → LLM classify → save
# ---------------------------------------------------------------------


class SmartAddInput(BaseModel):
    text: str
    source: str = "BOT"


class ClassifiedFields(BaseModel):
    """Mirror of `classifiedExpenseSchema` in apps/api/lib/domain/expense.ts."""

    amount: float
    currency: str = "VND"
    category_code: str
    note: str | None = None


class SmartAddResult(BaseModel):
    expense: ExpenseResult
    classified: ClassifiedFields
    budget_warning: str | None = None
    category_remaining: float | None = None
    category_limit: float | None = None
    total_remaining: float | None = None
    total_budget: float | None = None

    @classmethod
    def from_api(cls, data: dict[str, Any]) -> SmartAddResult:
        exp_data = data["expense"]
        cat = exp_data.get("category")
        return cls(
            expense=ExpenseResult(
                id=exp_data["id"],
                amount=exp_data["amount"],
                currency=exp_data["currency"],
                category=cat["name"] if isinstance(cat, dict) else cat,
                note=exp_data.get("note"),
                spent_at=exp_data["spentAt"],
            ),
            classified=ClassifiedFields.model_validate(data["classified"]),
            budget_warning=data.get("budgetWarning"),
            category_remaining=data.get("categoryRemaining"),
            category_limit=data.get("categoryLimit"),
            total_remaining=data.get("totalRemaining"),
            total_budget=data.get("totalBudget"),
        )


async def expense_smart_add(user_id: str, payload: SmartAddInput) -> SmartAddResult:
    data = await get_mcp().call_tool(
        "expense.smart_add",
        user_id=user_id,
        payload=payload.model_dump(exclude_none=True),
    )
    return SmartAddResult.from_api(data)


# ---------------------------------------------------------------------
# expert.route — multi-agent classifier (Phase 1 / Sprint 0)
# ---------------------------------------------------------------------


class ExpertRouteResult(BaseModel):
    """Mirror of `routeMessage` output in apps/api/lib/domain/router.ts."""

    expert_id: str
    expert_type: str  # MONEY | GOAL_HABIT | PM | CONCIERGE | CUSTOM
    confidence: float
    source: str  # heuristic | llm | fallback

    @classmethod
    def from_api(cls, data: dict[str, Any]) -> ExpertRouteResult:
        return cls(
            expert_id=data["expertId"],
            expert_type=data["expertType"],
            confidence=float(data.get("confidence", 0.0)),
            source=data.get("source", "fallback"),
        )


async def expert_route(user_id: str, message: str) -> ExpertRouteResult:
    """Classify a message → which expert should answer.

    Bot calls this before generating a reply so the response can use the
    matching voice (Money / Goal-Habit / PM / Concierge). Phase 1 Sprint 0
    only logs the result; Sprint 1+ render expert-specific replies.
    """
    data = await get_mcp().call_tool(
        "expert.route",
        user_id=user_id,
        payload={"message": message},
    )
    return ExpertRouteResult.from_api(data)
# ---------------------------------------------------------------------
# expert.chat — multi-agent conversation
# ---------------------------------------------------------------------


class ExpertChatResult(BaseModel):
    text: str
    expert_type: str
    expert_id: str
    tool_executed: str | None = None

    @classmethod
    def from_api(cls, data: dict[str, Any]) -> ExpertChatResult:
        return cls(
            text=data["text"],
            expert_type=data["expertType"],
            expert_id=data["expertId"],
            tool_executed=data.get("toolExecuted"),
        )


async def expert_chat(user_id: str, message: str) -> ExpertChatResult:
    data = await get_mcp().call_tool(
        "expert.chat",
        user_id=user_id,
        payload={"message": message},
    )
    return ExpertChatResult.from_api(data)


# ---------------------------------------------------------------------
# expense.undo — xóa khoản chi gần nhất (trong 10 phút)
# ---------------------------------------------------------------------


class UndoResult(BaseModel):
    deleted: ExpenseResult | None = None
    message: str

    @classmethod
    def from_api(cls, data: dict[str, Any]) -> UndoResult:
        raw = data.get("deleted")
        return cls(
            deleted=ExpenseResult.from_api(raw) if raw else None,
            message=data["message"],
        )


async def expense_undo(user_id: str) -> UndoResult:
    data = await get_mcp().call_tool(
        "expense.undo",
        user_id=user_id,
        payload={},
    )
    return UndoResult.from_api(data)


# ---------------------------------------------------------------------
# income.add
# ---------------------------------------------------------------------


class IncomeAddInput(BaseModel):
    amount: float = Field(..., gt=0)
    currency: str = "VND"
    note: str | None = None
    source: str = "BOT"


class IncomeResult(BaseModel):
    id: str
    amount: str
    currency: str
    note: str | None = None
    received_at: str  # ISO

    @classmethod
    def from_api(cls, data: dict[str, Any]) -> IncomeResult:
        return cls(
            id=data["id"],
            amount=data["amount"],
            currency=data["currency"],
            note=data.get("note"),
            received_at=data["receivedAt"],
        )


class IncomeAddResult(BaseModel):
    income: IncomeResult
    total_remaining: float | None = None
    total_budget: float | None = None
    total_income: float | None = None

    @classmethod
    def from_api(cls, data: dict[str, Any]) -> IncomeAddResult:
        return cls(
            income=IncomeResult.from_api(data),
            total_remaining=data.get("totalRemaining"),
            total_budget=data.get("totalBudget"),
            total_income=data.get("totalIncome"),
        )


async def income_add(user_id: str, payload: IncomeAddInput) -> IncomeAddResult:
    data = await get_mcp().call_tool(
        "income.add",
        user_id=user_id,
        payload=payload.model_dump(exclude_none=True),
    )
    return IncomeAddResult.from_api(data)


# ---------------------------------------------------------------------
# income.list
# ---------------------------------------------------------------------


async def income_list(user_id: str, *, limit: int = 10) -> list[IncomeResult]:
    data = await get_mcp().call_tool(
        "income.list",
        user_id=user_id,
        payload={"limit": limit},
    )
    items = data.get("items", []) if isinstance(data, dict) else []
    return [IncomeResult.from_api(i) for i in items]


# ---------------------------------------------------------------------
# expense.smart_add_image — base64 photo → Vision LLM → save
# ---------------------------------------------------------------------


class SmartAddImageInput(BaseModel):
    image: str  # base64 string
    mime_type: str = "image/jpeg"
    caption: str | None = None
    source: str = "BOT"


async def expense_smart_add_image(
    user_id: str, payload: SmartAddImageInput
) -> SmartAddResult:
    data = await get_mcp().call_tool(
        "expense.smart_add_image",
        user_id=user_id,
        payload=payload.model_dump(exclude_none=True),
    )
    return SmartAddResult.from_api(data)


# ---------------------------------------------------------------------
# gmail.get_summary
# ---------------------------------------------------------------------


class GmailSummaryResult(BaseModel):
    summary: str

    @classmethod
    def from_api(cls, data: dict[str, Any]) -> GmailSummaryResult:
        return cls(summary=data["summary"])


async def gmail_get_summary(user_id: str, *, limit: int = 10) -> GmailSummaryResult:
    data = await get_mcp().call_tool(
        "gmail.get_summary",
        user_id=user_id,
        payload={"limit": limit},
    )
    return GmailSummaryResult.from_api(data)


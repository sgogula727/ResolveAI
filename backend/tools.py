"""Allowlisted ticket actions. Only the current ticket may be mutated."""
from .models import Ticket


def route(ticket: Ticket, category: str) -> None:
    ticket.category = category if category in {"accounts", "billing", "technical", "security"} else "general"


def resolve(ticket: Ticket, reply: str) -> None:
    ticket.ai_response = reply
    ticket.status = "resolved"
    ticket.resolved, ticket.escalated = True, False


def escalate(ticket: Ticket, reply: str) -> None:
    ticket.ai_response = reply or "Your request has been queued for human review."
    ticket.status = "escalated"
    ticket.resolved, ticket.escalated = False, True


def dispatch(ticket: Ticket, decision: dict, has_context: bool) -> str:
    route(ticket, decision.get("category") or "general")
    reply = decision.get("ai_response")
    if decision.get("tool") == "resolve" and has_context and isinstance(reply, str) and reply.strip() \
            and ticket.priority not in {"high", "urgent"} and ticket.category != "security" \
            and not decision.get("escalated"):
        resolve(ticket, reply)
        return "resolve"
    escalate(ticket, "")
    return "escalate"

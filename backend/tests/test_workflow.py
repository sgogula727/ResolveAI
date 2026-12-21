from time import perf_counter

from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from backend import main
from backend.config import settings
from backend.models import Base


def test_offline_workflows(monkeypatch):
    monkeypatch.setattr(settings, "mistral_api_key", None)
    engine = create_async_engine("sqlite+aiosqlite://")
    sessions = async_sessionmaker(engine, expire_on_commit=False)

    async def init():
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

    async def session():
        async with sessions() as db:
            yield db

    monkeypatch.setattr(main, "init_db", init)
    monkeypatch.setitem(main.app.dependency_overrides, main.get_session, session)
    with TestClient(main.app) as client:
        for description, status in [
            ("I forgot my password", "resolved"),
            ("How do I download my receipt?", "resolved"),
            ("Share my dashboard", "resolved"),
            ("Refund a double charge", "escalated"),
            ("Something strange happened", "escalated"),
        ]:
            start = perf_counter()
            response = client.post("/tickets", json={
                "subject": "Help", "description": description, "customer_email": "demo@example.com"
            })
            print(description, round(1000*(perf_counter()-start)), "ms")
            assert response.status_code == 200
            ticket = response.json()
            assert ticket["status"] == status
            path = f"/tickets/{ticket['id']}"
            assert len(client.get(path + "/actions").json()) == 3
            assert len(client.get(path + "/metrics").json()) == 3


def test_tool_dispatch():
    from backend.models import Ticket
    from backend.tools import dispatch
    ticket = Ticket(priority="normal")
    args = dict(tool="resolve", category="billing", ai_response="Open Billing.")
    assert dispatch(ticket, args, True) == "resolve"
    assert ticket.resolved and ticket.category == "billing"
    assert dispatch(ticket, args, False) == "escalate"
    assert ticket.escalated and not ticket.resolved
    assert dispatch(ticket, dict(args, tool="unknown"), True) == "escalate"

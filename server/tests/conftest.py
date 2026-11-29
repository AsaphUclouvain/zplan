import os

# Settings are read at import time: point them at the test services first.
os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://zuser:zpass@127.0.0.1:5432/zplan_test")
os.environ.setdefault("REDIS_URL", "redis://127.0.0.1:6379/15")
os.environ.setdefault("SECRET_KEY", "test-secret")
os.environ.setdefault("ALGORITHM", "HS256")
os.environ.setdefault("GOOGLE_CLIENT_ID", "test")
os.environ.setdefault("GOOGLE_CLIENT_SECRET", "test")
os.environ.setdefault("CHECKIN_JWT_SECRET", "test")
os.environ.setdefault("NOTIFICATION_WORKERS_ENABLED", "false")

import uuid
from datetime import date, timedelta

import httpx
import pytest
import pytest_asyncio
from sqlmodel import SQLModel

from app.core import redis as redis_core
from app.core.database import AsyncSessionLocal, async_engine, _import_models
from app.core.time_config import utc_now
from app.main import app
from app.models.goal import Goal
from app.models.work_session import WorkSession
from app.schemas.goal import GoalFrequency, GoalStatus
from app.schemas.work_session import WorkSessionStatus

PASSWORD = "Passw0rd!"


@pytest_asyncio.fixture(scope="session", autouse=True)
async def services():
    _import_models()
    async with async_engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.drop_all)
        await conn.run_sync(SQLModel.metadata.create_all)
    await redis_core.init_redis()
    yield
    await redis_core.close_redis()
    await async_engine.dispose()


@pytest_asyncio.fixture(autouse=True)
async def clean_redis():
    await redis_core.get_redis().flushdb()
    yield


@pytest_asyncio.fixture
async def make_client():
    clients = []

    async def _make(base_url: str = "http://test") -> httpx.AsyncClient:
        transport = httpx.ASGITransport(app=app) if base_url == "http://test" else None
        client = httpx.AsyncClient(transport=transport, base_url=base_url)
        clients.append(client)
        return client

    yield _make
    for client in clients:
        await client.aclose()


async def register(client: httpx.AsyncClient) -> None:
    res = await client.post(
        "/api/v1/auth/register",
        json={"name": "tester", "email": f"{uuid.uuid4().hex[:10]}@test.dev", "password": PASSWORD},
    )
    assert res.status_code == 201, res.text


async def me(client: httpx.AsyncClient) -> uuid.UUID:
    res = await client.get("/api/v1/auth/me")
    assert res.status_code == 200, res.text
    return uuid.UUID(res.json()["id"])


async def pending_work_session(user_id: uuid.UUID, day: date, description: str = "Read chapter 3") -> uuid.UUID:
    """A goal with one unscheduled work session, as GoalService.add_goal leaves it."""
    async with AsyncSessionLocal() as session:
        goal = Goal(
            user_id=user_id,
            description=description,
            deadline=day + timedelta(days=30),
            frequency=GoalFrequency.daily,
            min_session_duration=30,
            status=GoalStatus.active,
        )
        session.add(goal)
        await session.flush()
        ws = WorkSession(
            user_id=user_id,
            goal_id=goal.id,
            scheduled_date=day,
            status=WorkSessionStatus.pending,
        )
        session.add(ws)
        await session.commit()
        return ws.id


def slot_body(ws_id: uuid.UUID, start_in: timedelta, length: timedelta) -> dict:
    start = utc_now() + start_in
    end = start + length
    return {
        "id": str(ws_id),
        "day": start.date().isoformat(),
        "start_time": start.isoformat(),
        "end_time": end.isoformat(),
        "detail": None,
    }

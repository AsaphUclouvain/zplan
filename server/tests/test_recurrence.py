"""Planned days from a goal's start date and rhythm (D30): calendar months
counted from the start, clamped to the month's last day, never chained."""
import json
import uuid
from datetime import date
from pathlib import Path

import pytest
from sqlmodel import select

from app.core.database import AsyncSessionLocal
from app.core.time_config import utc_now
from app.models.work_session import WorkSession
from app.schemas.goal import GoalFrequency
from app.services.recurrence import add_months, occurrence_dates

from tests.conftest import register

MONTHLY = GoalFrequency.monthly


CASES = json.loads(
    (Path(__file__).resolve().parents[2] / "shared" / "recurrence-cases.json").read_text()
)["cases"]


@pytest.mark.parametrize("case", CASES, ids=[c["name"] for c in CASES])
def test_shared_cases(case):
    """The same cases the add-goal form is checked against (client: npm run test:recurrence)."""
    days = occurrence_dates(
        date.fromisoformat(case["start"]),
        date.fromisoformat(case["deadline"]),
        GoalFrequency(case["frequency"]),
        case.get("frequency_value"),
    )
    assert [d.isoformat() for d in days] == case["expected"]


def test_monthly_gaps_follow_the_month_being_left():
    days = occurrence_dates(date(2026, 12, 10), date(2027, 4, 10), MONTHLY)
    assert [(b - a).days for a, b in zip(days, days[1:])] == [31, 31, 28, 31]


def test_add_months():
    assert add_months(date(2027, 1, 31), 1) == date(2027, 2, 28)
    assert add_months(date(2027, 1, 31), 13) == date(2028, 2, 29)
    assert add_months(date(2026, 12, 10), 0) == date(2026, 12, 10)


def test_irregular_and_a_missing_n_are_refused():
    with pytest.raises(ValueError):
        occurrence_dates(date(2026, 12, 10), date(2027, 1, 10), GoalFrequency.irregular)
    with pytest.raises(ValueError):
        occurrence_dates(date(2026, 12, 10), date(2027, 1, 10), GoalFrequency.n_days, None)


async def test_a_monthly_goal_books_its_sessions_on_calendar_months(make_client):
    client = await make_client()
    await register(client)
    start = utc_now().date()
    deadline = add_months(start, 3)
    res = await client.post("/api/v1/goal/add", json={
        "description": "Monthly review",
        "start_date": start.isoformat(),
        "deadline": deadline.isoformat(),
        "frequency": "monthly",
        "min_session_duration": 30,
        "milestones": [],
    })
    assert res.status_code == 201, res.text
    expected = [add_months(start, n) for n in range(4)]
    assert [ws["scheduled_date"] for ws in res.json()["work_sessions"]] == [d.isoformat() for d in expected]

    async with AsyncSessionLocal() as session:
        stored = (await session.exec(
            select(WorkSession.scheduled_date)
            .where(WorkSession.goal_id == uuid.UUID(res.json()["id"]))
            .order_by(WorkSession.scheduled_date)
        )).all()
    assert list(stored) == expected


async def test_every_zero_days_is_refused_not_a_crash(make_client):
    client = await make_client()
    await register(client)
    start = utc_now().date()
    res = await client.post("/api/v1/goal/add", json={
        "description": "Every zero days",
        "start_date": start.isoformat(),
        "deadline": add_months(start, 1).isoformat(),
        "frequency": "n_days",
        "frequency_value": 0,
        "min_session_duration": 30,
        "milestones": [],
    })
    assert res.status_code == 422, res.text

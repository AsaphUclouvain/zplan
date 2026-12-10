"""Planned days from a goal's start date and rhythm (D30): calendar months
counted from the start, clamped to the month's last day, never chained."""
from datetime import date, timedelta

import pytest
from sqlmodel import select

from app.core.database import AsyncSessionLocal
from app.core.time_config import utc_now
from app.models.work_session import WorkSession
from app.schemas.goal import GoalFrequency
from app.services.recurrence import add_months, occurrence_dates

from tests.conftest import register

MONTHLY = GoalFrequency.monthly


def test_monthly_keeps_the_start_day_number():
    days = occurrence_dates(date(2026, 12, 10), date(2027, 4, 10), MONTHLY)
    assert days == [date(2026, 12, 10), date(2027, 1, 10), date(2027, 2, 10), date(2027, 3, 10), date(2027, 4, 10)]
    # the gaps follow the month being left: 31, 31, 28, 31 days
    assert [(b - a).days for a, b in zip(days, days[1:])] == [31, 31, 28, 31]


def test_monthly_clamps_to_the_last_day_and_the_clamp_does_not_stick():
    days = occurrence_dates(date(2027, 1, 31), date(2027, 5, 31), MONTHLY)
    assert days == [date(2027, 1, 31), date(2027, 2, 28), date(2027, 3, 31), date(2027, 4, 30), date(2027, 5, 31)]


def test_monthly_lands_on_february_29_in_a_leap_year():
    assert occurrence_dates(date(2028, 1, 30), date(2028, 3, 30), MONTHLY) == [
        date(2028, 1, 30), date(2028, 2, 29), date(2028, 3, 30)
    ]


def test_monthly_crosses_the_year_and_stops_at_the_deadline():
    assert occurrence_dates(date(2026, 11, 15), date(2027, 2, 14), MONTHLY) == [
        date(2026, 11, 15), date(2026, 12, 15), date(2027, 1, 15)
    ]


def test_add_months():
    assert add_months(date(2027, 1, 31), 1) == date(2027, 2, 28)
    assert add_months(date(2027, 1, 31), 13) == date(2028, 2, 29)
    assert add_months(date(2026, 12, 10), 0) == date(2026, 12, 10)


def test_daily_weekly_and_every_n_days():
    start = date(2026, 12, 10)
    assert occurrence_dates(start, start + timedelta(days=2), GoalFrequency.daily) == [
        start, start + timedelta(days=1), start + timedelta(days=2)
    ]
    assert occurrence_dates(start, start + timedelta(days=14), GoalFrequency.weekly) == [
        start, start + timedelta(days=7), start + timedelta(days=14)
    ]
    assert occurrence_dates(start, start + timedelta(days=7), GoalFrequency.n_days, 3) == [
        start, start + timedelta(days=3), start + timedelta(days=6)
    ]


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
            .where(WorkSession.goal_id == __import__("uuid").UUID(res.json()["id"]))
            .order_by(WorkSession.scheduled_date)
        )).all()
    assert list(stored) == expected

from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel

from app.schemas.goal import GoalStatus, GoalFrequency
from app.schemas.work_session import WorkSessionStatus


class DayProgress(BaseModel):
    date: date
    # Minutes the user confirmed they worked.
    confirmed_minutes: int
    # Minutes booked on the calendar and not confirmed (yet).
    planned_minutes: int


class ProgressPublic(BaseModel):
    start: date
    end: date
    days: list[DayProgress]
    confirmed_minutes: int
    planned_minutes: int
    sessions_confirmed: int
    sessions_skipped: int


class GoalSessionPublic(BaseModel):
    id: str
    date: date
    milestone_id: Optional[str]
    status: WorkSessionStatus
    start_time: Optional[datetime]
    end_time: Optional[datetime]
    confirmed_minutes: Optional[int]


class GoalMilestoneProgress(BaseModel):
    id: str
    description: str
    target_date: date
    sessions_total: int
    sessions_done: int
    confirmed_minutes: int
    planned_minutes: int


class GoalDetail(BaseModel):
    id: str
    description: str
    start_date: date
    deadline: date
    status: GoalStatus
    frequency: GoalFrequency
    frequency_value: Optional[int]
    min_session_duration: int
    success_rate: float
    # Goal-wide totals: planned = every session at its minimum duration.
    sessions_total: int
    sessions_done: int
    confirmed_minutes: int
    planned_minutes: int
    # The nearest milestone not past yet, the one to focus on.
    focus_milestone_id: Optional[str]
    milestones: list[GoalMilestoneProgress]
    sessions: list[GoalSessionPublic]

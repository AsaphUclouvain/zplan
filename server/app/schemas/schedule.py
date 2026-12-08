from __future__ import annotations
from uuid import UUID
from typing import Optional
from pydantic import BaseModel, Field, field_validator, model_validator
from datetime import datetime, date

class SlotTimes(BaseModel):
    """Where a work session sits in the calendar, shared by booking and moving."""
    id: UUID
    day: date
    start_time: datetime
    end_time: datetime

    @field_validator("day")
    @classmethod
    def validate_day(cls, day: date) -> date:
        if day < date.today():
            raise ValueError("day must be today or in the future")
        return day

    @model_validator(mode="after")
    def check_start_and_end_time(self) -> SlotTimes:
        if self.start_time.tzinfo is None or self.end_time.tzinfo is None:
            raise ValueError("start_time and end_time must be timezone aware")
        if self.end_time <= self.start_time:
            raise ValueError("end_time must be greater than start_time")
        if (self.end_time - self.start_time).total_seconds() > 24 * 3600:
            raise ValueError("slot can't take longer than 24 hours")
        if self.start_time.date() != self.day:
            raise ValueError("start_time and day mismatch")
        return self

class UserScheduleSlot(SlotTimes):
    detail: Optional[str]

class UserScheduleSlotMove(SlotTimes):
    """Moving or resizing a booked slot keeps its detail."""

class UserScheduleSlotPublic(BaseModel):
    id: str
    day: date
    start_time: datetime
    end_time: datetime
    title: str
    description: Optional[str]
    detail: Optional[str]
    standalone: bool = False
    goal_id: Optional[str] = None
    # Days the slot may move to; window_end None means no end.
    window_start: Optional[date] = None
    window_end: Optional[date] = None
    # Set once the user confirmed what they really did.
    confirmed_minutes: Optional[int] = None

class UserScheduleSlotBatch(BaseModel):
    last_order_index: int
    scheduled_slots: list[UserScheduleSlotPublic]

class WorkSessionPublic(BaseModel):
    id: str
    date: date
    title: str
    description: Optional[str]
    min_duration: int
    standalone: bool
    order: int
    detail: Optional[str]
    goal_id: Optional[str] = None
    # Days its slot may be booked on; window_end None means no end. A
    # session left in the backlog outside its window can't be booked there.
    window_start: Optional[date] = None
    window_end: Optional[date] = None

class WorkSessionBatch(BaseModel):
    last_order_index: int
    work_sessions: list[WorkSessionPublic]

class DayWindow(BaseModel):
    dates: list[date]

class WorkSessionCreate(BaseModel):
    """A standalone session added from the backlog, with no goal behind it."""
    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=1000)
    date: date
    min_duration: int = Field(ge=1, le=1440)

    @field_validator("title")
    @classmethod
    def strip_title(cls, title: str) -> str:
        title = title.strip()
        if not title:
            raise ValueError("title can't be blank")
        return title

    @field_validator("date")
    @classmethod
    def validate_date(cls, day: date) -> date:
        if day < date.today():
            raise ValueError("date must be today or in the future")
        return day

class WorkSessionMove(BaseModel):
    """Put a pending session on any day from today on, at a place in that day."""
    id: UUID
    date: date
    # Index among the day's other pending sessions; None puts it last.
    order: Optional[int] = Field(default=None, ge=0)

class SessionConfirm(BaseModel):
    """What the user really worked on a session that has started. 0: not done."""
    minutes: int = Field(ge=0, le=1440)

class SessionToConfirm(BaseModel):
    id: str
    title: str
    standalone: bool
    goal_id: Optional[str]
    start_time: datetime
    end_time: datetime
    planned_minutes: int
    # Last moment the session can still be confirmed.
    confirm_until: datetime

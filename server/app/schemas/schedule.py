from __future__ import annotations
from uuid import UUID
from typing import Optional
from pydantic import BaseModel, field_validator, model_validator
from datetime import datetime, date

class UserScheduleSlot(BaseModel):
    id: UUID
    day: date
    start_time: datetime
    end_time: datetime
    detail: Optional[str]

    @field_validator("day")
    @classmethod
    def validate_day(cls, day: date) -> date:
        if day < date.today():
            raise ValueError("day must be today or in the future")
        return day

    @model_validator(mode="after")
    def check_start_and_end_time(self) -> UserScheduleSlot:
        if self.start_time.tzinfo is None or self.end_time.tzinfo is None:
            raise ValueError("start_time and end_time must be timezone aware")
        if self.end_time <= self.start_time:
            raise ValueError("end_time must be greater than start_time")
        if (self.end_time - self.start_time).total_seconds() > 24 * 3600:
            raise ValueError("slot can't take longer than 24 hours")
        if self.start_time.date() != self.day:
            raise ValueError("start_time and day mismatch")
        return self

class UserScheduleSlotPublic(BaseModel):
    id: str
    day: date
    start_time: datetime
    end_time: datetime
    description: str
    detail: Optional[str]

class UserScheduleSlotBatch(BaseModel):
    last_order_index: int
    scheduled_slots: list[UserScheduleSlotPublic]

class WorkSessionPublic(BaseModel):
    id: str
    date: date
    description: str
    min_duration: int
    order: int
    detail: Optional[str]

class WorkSessionBatch(BaseModel):
    last_order_index: int
    work_sessions: list[WorkSessionPublic]

class DayWindow(BaseModel):
    dates: list[date]

class WorkSessionUpdate(BaseModel):
    id: UUID
    date: date

from __future__ import annotations
from pydantic import BaseModel, Field, field_validator, model_validator
from typing import Optional
from datetime import date
from enum import Enum
from app.schemas.work_session import UserWorkSession
 

class GoalFrequency(str, Enum):
    daily = "daily"
    weekly = "weekly"
    monthly = "monthly"
    n_days = "n_days"
    irregular = "irregular"

class GoalStatus(str, Enum):
    active = "active"
    archived = "archived"
    future = "future"

class UserMilestone(BaseModel):
    description: str = Field(min_length=1, max_length=500)
    target_date: date

class UserGoal(BaseModel):
    description: str = Field(min_length=1, max_length=500)
    start_date: date
    deadline: date
    frequency: GoalFrequency
    frequency_value: Optional[int] = Field(default=None, ge=1)
    list_dates: Optional[list[date]] = Field(default=None)
    min_session_duration: int = Field(ge=1)# In minutes
    milestones: list[UserMilestone]

    @field_validator("list_dates")
    @classmethod
    def list_dates_sorted(cls, v: Optional[list[date]]) -> Optional[list[date]]:
        if v and any(v[i] > v[i + 1] for i in range(len(v) - 1)):
            raise ValueError("list_dates must be sorted in ascending order")
        return v

    @field_validator("milestones")
    @classmethod
    def milestones_sorted_by_target_date(cls, v: list[UserMilestone]) -> list[UserMilestone]:
        if v and any(v[i].target_date > v[i + 1].target_date for i in range(len(v) - 1)):
            raise ValueError("milestones must be sorted by target_date")
        return v

    @model_validator(mode="after")
    def check_deadline_after_start(self) -> UserGoal:
        if self.deadline < self.start_date:
            raise ValueError("deadline must be on or after start_date")
        return self

    @model_validator(mode="after")
    def check_frequency_consistency(self) -> UserGoal:
        if self.frequency == GoalFrequency.irregular and not self.list_dates:
            raise ValueError("list_dates cannot be empty when frequency is irregular")
        if self.frequency == GoalFrequency.n_days and self.frequency_value is None:
            raise ValueError("frequency_value cannot be None when frequency is n_days")
        return self

class UserMilestonePublic(BaseModel):
    id: str
    goal_id: str
    description: str
    target_date: date

class UserGoalPublic(BaseModel):
    id: str
    description: str
    start_date: date
    deadline: date
    milestones: list[UserMilestonePublic]
    work_sessions: list[UserWorkSession]

class GoalResponse(BaseModel):
    page: int
    limit: int
    total: int
    data: list[UserGoalPublic]

class GoalItem(BaseModel):
    id: str
    description: str
    # The goal's own name; description is its next milestone when it has one.
    goal_description: Optional[str] = None
    start_date: date
    deadline: date
    status: GoalStatus
    success_rate: float

class GoalPublic(BaseModel):
    page: int
    limit: int
    total: int
    data: list[GoalItem]


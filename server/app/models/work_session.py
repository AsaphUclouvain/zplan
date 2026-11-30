import uuid
from enum import Enum
from typing import Optional
from datetime import datetime, date
from sqlmodel import Field, SQLModel
from sqlalchemy import Column, DateTime, Enum as SAEnum
from app.schemas.work_session import WorkSessionStatus


class WorkSession(SQLModel, table=True):
    __tablename__ = 'work_sessions'

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: Optional[uuid.UUID] = Field(default=None, foreign_key="users.id")
    goal_id: Optional[uuid.UUID] = Field(default=None, foreign_key="goals.id")
    milestone_id: Optional[uuid.UUID] = Field(default=None, foreign_key="milestones.id")
    scheduled_date: date
    # Set only on standalone sessions (no goal). A goal session takes its
    # title and minimum duration from its goal or milestone.
    title: Optional[str] = Field(default=None, max_length=200)
    description: Optional[str] = Field(default=None, max_length=1000)
    min_duration: Optional[int] = Field(default=None)
    detail: Optional[str] = Field(default=None, max_length=500)
    start_time: Optional[datetime] = Field(
        default=None,
        sa_column=Column(DateTime(timezone=True))
    )
    end_time: Optional[datetime] = Field(
        default=None,
        sa_column=Column(DateTime(timezone=True))
    )
    success_rate: Optional[float] = Field(default=0.0, ge=0.0, le=100.0)
    status: WorkSessionStatus = Field(
        sa_column=Column(
            SAEnum(WorkSessionStatus),
            nullable=False
        )
    )

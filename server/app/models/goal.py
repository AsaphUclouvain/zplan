import uuid
from typing import Optional
from datetime import date
from sqlmodel import Field, SQLModel
from app.core.time_config import utc_now
from sqlalchemy import Column, Enum as SAEnum
from app.schemas.goal import GoalFrequency, GoalStatus

class Goal(SQLModel, table=True):
    __tablename__ = 'goals'

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: Optional[uuid.UUID] = Field(default=None, foreign_key="users.id")
    description: str = Field(max_length=500)
    start_date: date = Field(default_factory=date.today)
    deadline: date
    frequency: GoalFrequency = Field(
        sa_column=Column(SAEnum(GoalFrequency), nullable=False),
    )
    frequency_value: Optional[int] = Field(default=None)
    min_session_duration: int
    status: GoalStatus = Field(
        sa_column=Column(
            SAEnum(GoalStatus),
            nullable=False
        )
    )
    success_rate: Optional[float] = Field(default=0.0, ge=0.0, le=100.0)
    created_at: date = Field(default_factory=date.today)

import uuid
from typing import Optional
from datetime import date
from sqlmodel import Field, SQLModel

class Milestone(SQLModel, table=True):
    __tablename__ = 'milestones'

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    goal_id: Optional[uuid.UUID] = Field(default=None, foreign_key="goals.id")
    description: str = Field(max_length=500)
    target_date: date #The target date replace a status here
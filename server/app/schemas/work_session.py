from enum import Enum
from typing import Optional
from datetime import date, datetime
from pydantic import BaseModel

class WorkSessionStatus(str, Enum):
    pending = "pending"
    scheduled = "scheduled"
    in_progress = "in_progress"
    completed = "completed"

class UserWorkSession(BaseModel):
    id: str
    goal_id: str
    milestone_id: Optional[str]
    scheduled_date: date
    description: str
    detail: Optional[str]
    min_duration: int
    status: WorkSessionStatus
    success_rate: float
    start_time: Optional[datetime]
    end_time: Optional[datetime]

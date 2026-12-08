"""The checklist and the links of a standalone task (a work session with no goal)."""
import uuid
from typing import Optional
from sqlmodel import Field, SQLModel
from sqlalchemy import Column, ForeignKey, Uuid


def _task_fk() -> Column:
    # The rows go with their task when it is deleted.
    return Column(Uuid, ForeignKey("work_sessions.id", ondelete="CASCADE"), nullable=False, index=True)


class TaskStep(SQLModel, table=True):
    __tablename__ = 'task_steps'

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    ws_id: uuid.UUID = Field(sa_column=_task_fk())
    position: int
    title: str = Field(max_length=200)
    done: bool = Field(default=False)


class TaskResource(SQLModel, table=True):
    __tablename__ = 'task_resources'

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    ws_id: uuid.UUID = Field(sa_column=_task_fk())
    position: int
    label: str = Field(max_length=200)
    url: Optional[str] = Field(default=None, max_length=2000)

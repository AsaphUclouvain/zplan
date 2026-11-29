import enum
import uuid
from datetime import datetime
from typing import Optional
from sqlalchemy import Column, Enum as SAEnum
from sqlalchemy import DateTime, Enum, Index, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlmodel import Field, SQLModel


class EventStatus(str, enum.Enum):
    pending = "pending"
    promoted = "promoted"
    claimed = "claimed"
    sent = "sent"
    failed = "failed"
    cancelled = "cancelled"

class EventType(str, enum.Enum):
    # payload["kind"] says which reminder it is (pre_start, start, end).
    notification = "notification"


class Event(SQLModel, table=True):
    __tablename__: str = "events"
    __table_args__ = (
        Index("idx_events_sweep", "status", "due_at_utc"),
        Index("idx_events_user_created", "user_id", "created_at"),
        Index("idx_events_reconcile_claimed", "status", "updated_at"),
    )

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id")
    ws_id: uuid.UUID = Field(foreign_key="work_sessions.id")
    title: str = Field(max_length=512)
    payload: dict = Field(
        default_factory=dict,
        sa_type=JSONB,
    )
    due_at_utc: datetime = Field(sa_type=DateTime(timezone=True))
    type: EventType = Field(
        default=EventType.notification,
        sa_column=Column(SAEnum(EventType), nullable=False)
    )
    status: EventStatus = Field(
        default=EventStatus.pending,
        sa_column=Column(SAEnum(EventStatus), nullable=False),
    )
    attempts: int = Field(default=0)
    promoted_at: Optional[datetime] = Field(default=None, sa_type=DateTime(timezone=True))
    sent_at: Optional[datetime] = Field(default=None, sa_type=DateTime(timezone=True))
    last_error: Optional[str] = Field(default=None, max_length=1024)
    created_at: datetime = Field(
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"server_default": func.now()},
    )
    updated_at: datetime = Field(
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"server_default": func.now(), "onupdate": func.now()},
    )

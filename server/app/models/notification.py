import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import DateTime, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlmodel import Field, SQLModel


class Notification(SQLModel, table=True):
    __tablename__: str = "notifications"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    event_id: uuid.UUID = Field(foreign_key="events.id", index=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True)
    channel: str = Field(max_length=32)
    delivered_at: datetime = Field(
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"server_default": func.now()},
    )
    read_at: Optional[datetime] = Field(default=None, sa_type=DateTime(timezone=True))
    detail: Optional[dict] = Field(default=None, sa_type=JSONB)

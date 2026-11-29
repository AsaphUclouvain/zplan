from __future__ import annotations
from typing import Optional
from datetime import datetime
from pydantic import BaseModel
from app.models.notification import Notification


class NotificationOut(BaseModel):
    id: str
    event_id: str
    title: str
    kind: Optional[str]
    work_session_id: Optional[str]
    channel: str
    delivered_at: datetime
    read_at: Optional[datetime]
    detail: Optional[dict]

    @classmethod
    def from_model(cls, notification: Notification) -> NotificationOut:
        detail = notification.detail or {}
        payload = detail.get("payload") or {}
        return cls(
            id=str(notification.id),
            event_id=str(notification.event_id),
            title=detail.get("title", ""),
            kind=payload.get("kind"),
            work_session_id=payload.get("work_session_id"),
            channel=notification.channel,
            delivered_at=notification.delivered_at,
            read_at=notification.read_at,
            detail=detail
        )


class NotificationPage(BaseModel):
    page: int
    limit: int
    total: int
    unread: int
    data: list[NotificationOut]

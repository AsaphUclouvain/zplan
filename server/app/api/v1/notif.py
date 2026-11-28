import logging
from datetime import datetime
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from app.core.security import AuthContext
from app.core.auth_session import resolve_active_user
from app.api.deps import get_notification_service, NotificationService

log = logging.getLogger("notif.api")
router = APIRouter()

class NotificationOut:
    id: str
    event_id: str
    user_id: str
    channel: str
    delivered_at: datetime
    detail: dict | None


class UserNotification(BaseModel):
    total: int
    page: int
    limit: int
    data: list[NotificationOut]


@router.get("/users/notifications", response_model=UserNotification)
async def user_notifications(
    limit: int = Query(50, le=200),
    notif_service: NotificationService = Depends(get_notification_service),
    auth_context: AuthContext = Depends(resolve_active_user)
):
    return await notif_service.get_notifications(
        limit,
        auth_context
    )


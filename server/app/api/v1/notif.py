from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from app.core.security import AuthContext
from app.core.auth_session import resolve_active_user
from app.api.deps import get_notification_service
from app.services.notification import NotificationService
from app.schemas.notification import NotificationPage

router = APIRouter(prefix="/notification")


@router.get("/list", response_model=NotificationPage)
async def list_notifications(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    notif_service: NotificationService = Depends(get_notification_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> NotificationPage:
    return await notif_service.get_notifications(
        page=page,
        limit=limit,
        auth_context=auth_context
    )


@router.patch("/read/{notification_id}", status_code=204)
async def mark_notification_read(
    notification_id: UUID,
    notif_service: NotificationService = Depends(get_notification_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> None:
    await notif_service.mark_read(
        notification_id=notification_id,
        auth_context=auth_context
    )


@router.patch("/read-all", status_code=204)
async def mark_all_notifications_read(
    notif_service: NotificationService = Depends(get_notification_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> None:
    await notif_service.mark_all_read(auth_context=auth_context)

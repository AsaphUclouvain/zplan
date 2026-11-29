from typing import Optional
from uuid import UUID
from fastapi import status, HTTPException
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, func, update
from app.models.notification import Notification
from app.core.security import AuthContext
from app.core.time_config import utc_now
from app.schemas.notification import NotificationOut, NotificationPage


class NotificationService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_notifications(
        self,
        page: int,
        limit: int,
        auth_context: Optional[AuthContext]
    ) -> NotificationPage:
        user_id = self._user_id(auth_context)

        total = (
            await self.session.exec(
                select(func.count(Notification.id)).where(Notification.user_id == user_id)
            )
        ).one()
        unread = (
            await self.session.exec(
                select(func.count(Notification.id)).where(
                    Notification.user_id == user_id,
                    Notification.read_at == None
                )
            )
        ).one()

        rows = (
            await self.session.exec(
                select(Notification)
                .where(Notification.user_id == user_id)
                .order_by(Notification.delivered_at.desc())
                .offset((page - 1) * limit)
                .limit(limit)
            )
        ).all()

        return NotificationPage(
            page=page,
            limit=limit,
            total=total,
            unread=unread,
            data=[NotificationOut.from_model(n) for n in rows]
        )

    async def mark_read(
        self,
        notification_id: UUID,
        auth_context: Optional[AuthContext]
    ) -> None:
        user_id = self._user_id(auth_context)

        notification = (
            await self.session.exec(
                select(Notification).where(Notification.id == notification_id)
            )
        ).first()

        # Someone else's notification answers like a missing one.
        if not notification or notification.user_id != user_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="notification not found"
            )

        if notification.read_at is None:
            notification.read_at = utc_now()

    async def mark_all_read(
        self,
        auth_context: Optional[AuthContext]
    ) -> None:
        user_id = self._user_id(auth_context)

        await self.session.exec(
            update(Notification)
            .where(Notification.user_id == user_id, Notification.read_at == None)
            .values(read_at=utc_now())
        )

    @staticmethod
    def _user_id(auth_context: Optional[AuthContext]) -> UUID:
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )
        return auth_context.user.id

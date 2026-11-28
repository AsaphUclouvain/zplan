from sqlalchemy.ext.asyncio import AsyncSession
from app.models.notification import Notification
from app.core.security import AuthContext
from sqlmodel import select



class NotificationService:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_notifications(
        self,
        limit: int,
        auth_context: AuthContext
    ):
        return  (
            await self.session.exec(
                    select(Notification)
                    .where(Notification.user_id == auth_context.user_id)
                    .order_by(Notification.delivered_at.desc())
                    .limit(limit)
            )
        ).all()

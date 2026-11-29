from typing import Optional
from fastapi import Depends, Cookie
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from app.core.security import AuthContext, decode_token
from app.models.user import User
from app.core.database import get_session

async def resolve_active_user(
    access_token: Optional[str] = Cookie(default=None),
    session: AsyncSession = Depends(get_session, scope="function"),
) -> Optional[AuthContext]:
    if not access_token:
        return None

    payload = decode_token(access_token)
    if not payload:
        return None

    user = (
        await session.exec(
            select(User).where(User.id == payload["sub"])
        )
    ).first()

    if not user:
        return None

    return AuthContext(user=user)
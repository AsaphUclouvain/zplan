import asyncio
import json
from typing import Optional

from fastapi import APIRouter, Cookie, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlmodel import select

from app.core.sse_hub import connect, disconnect
from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.security import decode_token
from app.models.user import User

router = APIRouter()


async def _stream_user_id(access_token: Optional[str]) -> str:
    """
    Same check as resolve_active_user, with a session closed right away:
    a stream stays open for minutes and must not hold a database connection.
    """
    payload = decode_token(access_token) if access_token else None
    if payload:
        async with AsyncSessionLocal() as session:
            user = (
                await session.exec(select(User).where(User.id == payload["sub"]))
            ).first()
        if user:
            return str(user.id)
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="User not logged in"
    )


@router.get("/stream")
async def stream(access_token: Optional[str] = Cookie(default=None)):
    user_id = await _stream_user_id(access_token)
    queue = connect(user_id)

    async def gen():
        try:
            yield ": connected\n\n"
            yield f"retry: 3000\nevent: ready\ndata: {json.dumps({'user_id': user_id})}\n\n"
            while True:
                try:
                    payload = await asyncio.wait_for(queue.get(), timeout=settings.PING_INTERVAL)
                    yield f"event: notification\ndata: {payload}\n\n"
                except asyncio.TimeoutError:
                    yield ": ping\n\n"
        finally:
            disconnect(user_id, queue)


    return StreamingResponse(
        gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )

import asyncio
import json

from fastapi import APIRouter
from fastapi.responses import StreamingResponse

from app.core.sse_hub import connect, disconnect
from app.core.config import settings

router = APIRouter()


@router.get("/stream/{user_id}")
async def stream(user_id: str):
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


import asyncio
from contextlib import asynccontextmanager, suppress
from fastapi import FastAPI
from app.core.config import settings
from app.core.redis import init_redis, close_redis
from app.core.database import create_db_and_tables, dispose_engine
from app.services.promotion import promotion_loop
from app.services.dispatcher import dispatch_loop
from app.services.reconcilier import reconcile_loop


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_redis()
    if settings.auto_create_tables:
        await create_db_and_tables()

    # Postgres -> Redis -> SSE pipeline. The SSE hub lives in this process,
    # so run the server with a single worker.
    workers: list[asyncio.Task] = []
    if settings.NOTIFICATION_WORKERS_ENABLED:
        workers = [
            asyncio.create_task(promotion_loop(), name="notif-promotion"),
            asyncio.create_task(dispatch_loop(), name="notif-dispatcher"),
            asyncio.create_task(reconcile_loop(), name="notif-reconciler"),
        ]

    yield

    for task in workers:
        task.cancel()
    for task in workers:
        with suppress(asyncio.CancelledError):
            await task

    await close_redis()
    await dispose_engine()
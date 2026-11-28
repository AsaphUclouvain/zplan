from contextlib import asynccontextmanager
from fastapi import FastAPI
from app.core.config import settings
from app.core.redis import init_redis, close_redis
from app.core.database import create_db_and_tables, dispose_engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_redis()
    if settings.auto_create_tables:
        await create_db_and_tables()

    yield

    await close_redis()
    await dispose_engine()
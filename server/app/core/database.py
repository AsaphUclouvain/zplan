from sqlalchemy import text, create_engine, Engine
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine, async_sessionmaker
from sqlalchemy.orm import sessionmaker
from sqlmodel import SQLModel, Session
from sqlmodel.ext.asyncio.session import AsyncSession
from contextlib import contextmanager
from collections.abc import Generator
from app.core.config import settings

sync_database_url = settings.DATABASE_URL
if "postgresql+asyncpg" in sync_database_url:
    sync_database_url = sync_database_url.replace("postgresql+asyncpg", "postgresql")

async_engine: AsyncEngine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    pool_size=settings.DB_POOL_SIZE,
    max_overflow=settings.DB_MAX_OVERFLOW,
    pool_pre_ping=True,
    pool_recycle=settings.DB_POOL_RECYCLE,
)

sync_engine: Engine = create_engine(
    sync_database_url,
    echo=False,
    pool_size=settings.DB_POOL_SIZE,
    max_overflow=settings.DB_MAX_OVERFLOW,
    pool_pre_ping=True,
    pool_recycle=settings.DB_POOL_RECYCLE,
)

AsyncSessionLocal = async_sessionmaker(
    bind=async_engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

SessionLocal = sessionmaker(
    bind=sync_engine,
    class_=Session,
    expire_on_commit=False,
)

# Ensure all SQLModel tables are registered
def _import_models() -> None:
    import app.models.user          # noqa: F401
    import app.models.goal          # noqa: F401
    import app.models.work_session  # noqa: F401
    import app.models.milestone     # noqa: F401
    import app.models.event         # noqa: F401
    import app.models.notification  # noqa: F401

@contextmanager
def get_session_sync() -> Generator[Session, None, None]:
    with SessionLocal() as session:
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise

async def get_session() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise

async def create_db_and_tables() -> None:
    _import_models()
    async with async_engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)


async def dispose_engine() -> None:
    await async_engine.dispose()

async def check_database() -> bool:
    async with async_engine.connect() as conn:
        await conn.execute(text("SELECT 1"))
    return True


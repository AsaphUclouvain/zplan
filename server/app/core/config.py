from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


def to_async_database_url(url: str) -> str:
    """The URL for asyncpg, from any Postgres URL.

    Hosted Postgres (Neon) hands out `postgresql://...?sslmode=require
    &channel_binding=require`. asyncpg takes neither key: it wants `ssl`.
    """
    parts = urlsplit(url)
    scheme = parts.scheme
    if scheme in ("postgres", "postgresql", "postgresql+asyncpg"):
        scheme = "postgresql+asyncpg"
    query = dict(parse_qsl(parts.query))
    query.pop("channel_binding", None)
    sslmode = query.pop("sslmode", None)
    if sslmode and sslmode != "disable" and "ssl" not in query:
        query["ssl"] = sslmode
    return urlunsplit((scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))


def to_sync_database_url(url: str) -> str:
    """The same database for psycopg2 (migrations, sync sessions)."""
    parts = urlsplit(to_async_database_url(url))
    query = dict(parse_qsl(parts.query))
    ssl = query.pop("ssl", None)
    if ssl:
        query["sslmode"] = ssl
    return urlunsplit(("postgresql", parts.netloc, parts.path, urlencode(query), parts.fragment))


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )
    DATABASE_URL: str

    REDIS_URL: str

    SECRET_KEY: str
    ALGORITHM: str
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 25
    REFRESH_TOKEN_EXPIRE_MINUTES: int = 10080
    GRACE_PERIOD: int = 100

    FRONTEND_URL: str = "http://localhost:3000"
    ENVIRONMENT: str = "development"

    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 20
    DB_POOL_RECYCLE: int = 1800
    REDIS_MAX_CONNECTIONS: int = 50

    GOOGLE_CLIENT_ID: str
    GOOGLE_CLIENT_SECRET: str
    GOOGLE_REDIRECT_URI: str="http://localhost:8000/api/v1/auth/google/callback"
    STATE_MAX_AGE_SECONDS: int = 600

    PROMOTE_WINDOW_SECONDS: int = 3600
    PROMOTE_INTERVAL_SECONDS: float = 5.0

    DISPATCH_INTERVAL_SECONDS: float = 1.0
    DISPATCH_BATCH_SIZE: int = 50

    RECONCILE_INTERVAL_SECONDS: float = 60.0
    OVERDUE_GRACE_SECONDS: int = 30
    CLAIM_TIMEOUT_SECONDS: int = 60

    MAX_ATTEMPTS: int = 5
    RETRY_BASE_BACKOFF_SECONDS: float = 5.0
    RETRY_MAX_BACKOFF_SECONDS: float = 300.0

    PING_INTERVAL: int = 15

    PRE_START_REMINDER_MINUTES: int = 10
    NOTIFICATION_WORKERS_ENABLED: bool = True

    @field_validator("DATABASE_URL")
    @classmethod
    def _async_driver(cls, v: str) -> str:
        return to_async_database_url(v)

    @property
    def sync_database_url(self) -> str:
        return to_sync_database_url(self.DATABASE_URL)

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"


settings = Settings()
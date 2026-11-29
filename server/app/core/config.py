from pydantic_settings import BaseSettings, SettingsConfigDict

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
    AUTO_CREATE_TABLES: bool = True

    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 20
    DB_POOL_RECYCLE: int = 1800
    REDIS_MAX_CONNECTIONS: int = 50

    GOOGLE_CLIENT_ID: str
    GOOGLE_CLIENT_SECRET: str
    GOOGLE_REDIRECT_URI: str="http://localhost:8000/api/v1/auth/google/callback"
    STATE_MAX_AGE_SECONDS: int = 600

    CHECKIN_JWT_SECRET: str
    CHECKIN_INTERVAL: int = 20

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

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"

    @property
    def auto_create_tables(self) -> bool:
        return self.AUTO_CREATE_TABLES and not self.is_production


settings = Settings()
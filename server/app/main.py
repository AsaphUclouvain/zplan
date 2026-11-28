from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.lifespan import lifespan
from app.core.database import check_database
from app.core.redis import check_redis
from app.core.exceptions import register_exception_handler
from app.api.v1.router import api_router

app = FastAPI(
    title="ZPlan",
    version="1.0.0",
    docs_url="/docs" if not settings.is_production else None,
    lifespan=lifespan
)

register_exception_handler(app)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")

@app.get("/api/v1/health")
async def health():
    try:
        await check_database()
        await check_redis()
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Service indisponible") from exc
    return {"status": "ok", "db": "ok", "redis": "ok"}

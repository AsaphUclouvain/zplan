import redis.asyncio as aioredis
from redis.asyncio.connection import ConnectionPool
from redis.commands.core import AsyncScript
from app.core.redis_keys import reminders, inflight
from app.core.config import settings
from . import lua_scripts

_pool: ConnectionPool | None = None
redis_client: aioredis.Redis | None = None
_refresh_token_sha: AsyncScript = None


async def init_redis() -> None:
    global _pool, redis_client, _refresh_token_sha
    _pool = ConnectionPool.from_url(
        settings.REDIS_URL,
        encoding="utf-8",
        decode_responses=True,
        max_connections=settings.REDIS_MAX_CONNECTIONS,
    )
    redis_client = aioredis.Redis(connection_pool=_pool)
    _refresh_token_sha = redis_client.register_script(lua_scripts.LUA_REFRESH_SCRIPT)


async def close_redis() -> None:
    global _pool, redis_client
    if redis_client is not None:
        await redis_client.aclose()
        redis_client = None
    if _pool is not None:
        await _pool.disconnect()
        _pool = None


def get_redis() -> aioredis.Redis:
    if redis_client is None:
        raise RuntimeError("Redis not initialized")
    return redis_client

def get_refresh_token_sha() -> AsyncScript:
    if _refresh_token_sha is None:
        raise RuntimeError("Script not initialized")
    return _refresh_token_sha

async def check_redis() -> bool:
    r = get_redis()
    return await r.ping()

async def zadd(event_id: str, score: float) -> None:
    if redis_client is None:
        raise RuntimeError("Redis not initialized")
    await redis_client.zadd(reminders(), {event_id: score})

async def claim_due(now_epoch: float, limit: int) -> list[int]:
    if redis_client is None:
        raise RuntimeError("Redis not initialized")
    result = await redis_client.eval(
        lua_scripts.CLAIM_LUA, 2, reminders(), inflight(), now_epoch, limit, now_epoch
    )
    return [str(m) for m in result]

async def requeue(event_id: str, score: float) -> None:
    if redis_client is None:
        raise RuntimeError("Redis not initialized")
    await redis_client.eval(
        lua_scripts.REQUEUE_LUA, 2, reminders(), inflight(), event_id, score
    )

async def clear(event_id: str) -> None:
    if redis_client is None:
        raise RuntimeError("Redis not initialized")
    await redis_client.eval(lua_scripts.CLEAR_LUA, 2, reminders(), inflight(), event_id)

async def stale_inflight(older_than_epoch: float) -> list[str]:
    if redis_client is None:
        raise RuntimeError("Redis not initialized")
    return [str(m) for m in await redis_client.zrangebyscore(inflight(), "-inf", older_than_epoch)]

async def inflight_score(event_id: str) -> float | None:
    if redis_client is None:
        raise RuntimeError("Redis not initialized")
    s = await redis_client.zscore(inflight(), event_id)
    return float(s) if s is not None else None

async def count() -> dict:
    if redis_client is None:
        raise RuntimeError("Redis not initialized")
    import time as _time
    now = _time.time()
    return {
        "due": await redis_client.zcount(reminders(), "-inf", now),
        "scheduled_future": await redis_client.zcount(reminders(), f"({now}", "+inf"),
        "inflight": await redis_client.zcard(inflight())
    }
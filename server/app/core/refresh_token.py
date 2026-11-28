import uuid

from app.core.redis import get_redis
from app.core.config import settings
from app.core.security import create_access_token, create_refresh_token
from app.core.redis_keys import refresh_family, refresh_active

async def create_refresh_session(user_id: str) -> tuple[str, str, str, str]:
    family_id = str(uuid.uuid4())
    jti = str(uuid.uuid4())

    access_token  = create_access_token(user_id)
    refresh_token = create_refresh_token(user_id, jti)

    redis = get_redis()
    ttl = settings.REFRESH_TOKEN_EXPIRE_MINUTES * 60
    family_key = refresh_family(family_id)
    active_key = refresh_active(jti)

    pipeline = redis.pipeline()
    pipeline.hset(family_key, mapping={"user_id": user_id, "current_jti": jti})
    pipeline.expire(family_key, ttl)
    pipeline.hset(active_key, mapping={"user_id":user_id, "family_id":family_id})
    pipeline.expire(active_key, ttl)
    await pipeline.execute()

    return access_token, refresh_token, family_id, jti



# These two operations may be done atomically
async def invalidate_refresh_family(family_id: str) -> None:
    redis = get_redis()
    family_key = refresh_family(family_id)
    family_data = await redis.hgetall(family_key)
    if not family_data:
        return
    current_jti = family_data.get("current_jti")
    if current_jti:
        await redis.delete(refresh_active(current_jti))
    await redis.delete(family_key)


async def invalidate_refresh_token(jti: str) -> None:
    redis = get_redis()
    active_key = refresh_active(jti)
    active_data = await redis.hgetall(active_key)
    if not active_data:
        return
    family_id = active_data.get("family_id")
    if family_id:
        await redis.delete(refresh_family(family_id))
    await redis.delete(active_key)

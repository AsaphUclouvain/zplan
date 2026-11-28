import uuid
from datetime import timedelta
from typing import Optional
import bcrypt
from jose import JWTError, jwt
from app.core.config import settings
from app.core.time_config import utc_now
from app.models.user import User

class AuthContext:
    def __init__(self, user: User) -> None:
        self.user = user

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode(), hashed.encode())


def create_access_token(user_id: str) -> str:
    expire = utc_now() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode(
        {"sub": user_id, "exp": expire},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )


def create_refresh_token(
    user_id: str,
    jti: str | None = None,
) -> str:
    expire = utc_now() + timedelta(minutes=settings.REFRESH_TOKEN_EXPIRE_MINUTES)
    if jti is None:
        jti = str(uuid.uuid4())
    return jwt.encode(
        {"sub": user_id, "exp": expire, "jti": jti},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )


def decode_refresh_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        if not payload.get("sub") or not payload.get("jti"):
            return None
        return payload
    except JWTError:
        return None


def decode_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        return None


def _cookie_kwargs(max_age: int) -> dict:
    return {
        "httponly": True,
        "secure": settings.is_production,
        "samesite": "lax",
        "max_age": max_age,
    }


def set_auth_cookie(response, access_token: str, refresh_token: str | None = None) -> None:
    response.set_cookie(
        key="access_token",
        value=access_token,
        **_cookie_kwargs(settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60),
    )
    if refresh_token is not None:
        response.set_cookie(
            key="refresh_token",
            value=refresh_token,
            **_cookie_kwargs(settings.REFRESH_TOKEN_EXPIRE_MINUTES * 60),
        )


def set_guest_auth_cookies(response, access_token: str) -> None:
    response.delete_cookie(key="refresh_token")
    set_auth_cookie(response, access_token)


def set_user_auth_cookies(response, access_token: str, refresh_token: str) -> None:
    set_auth_cookie(response, access_token, refresh_token)


def clear_auth_cookie(response) -> None:
    response.delete_cookie(key="access_token")
    response.delete_cookie(key="refresh_token")

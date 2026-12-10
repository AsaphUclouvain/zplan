import uuid
import time
from datetime import date
from typing import Optional
from fastapi import HTTPException, status
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from app.schemas.auth import AuthResponse, UserPublic, UserLogin, UserRegister, UserUpdate, AuthProvider
from app.core.redis import get_redis, get_refresh_token_sha
from app.core.redis_keys import refresh_family, refresh_active, refresh_used
from app.core.config import settings
from app.core.security import create_refresh_token, create_access_token, AuthContext, hash_password, verify_password, decode_refresh_token
from app.services.oauth import safe_continue_path
from app.core.refresh_token import create_refresh_session, invalidate_refresh_family, invalidate_refresh_token
from app.models.user import User

class AuthService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def login(
        self,
        data: UserLogin,
        auth_context: Optional[AuthContext] = None
    ) -> tuple[AuthResponse, str]:
        if auth_context: # fix: this is not supposed to be an error
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, 
                detail="Already authenticated"
            )

        user = (
            await self.session.exec(
                select(User).where(User.email == data.email)
            )
        ).first()

        if not user or not verify_password(data.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password"
            )

        access_token, refresh_token, _, _ = await create_refresh_session(str(user.id))
        # Only a path on our own site: never an open redirect.
        redirect_url = safe_continue_path(data.continue_url)
        return self._build_response(
            user=user,
            redirect_url=redirect_url,
            access_token=access_token,
            refresh_token=refresh_token
        )

    async def register(
        self,
        data: UserRegister,
        auth_context: Optional[AuthContext] = None
    ) -> tuple[AuthResponse, str]:
        if auth_context:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, 
                detail="Already authenticated"
            )

        user = (
            await self.session.exec(
                select(User).where(User.email == data.email)
            )
        ).first()

        if user:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Email already used"
            )

        user = User(
            name=data.name,
            email=data.email,
            password_hash=hash_password(data.password),
            auth_provider=AuthProvider.direct,
        )
        self.session.add(user)
        await self.session.flush()
        await self.session.refresh(user)

        access_token, refresh_token, _, _ = await create_refresh_session(str(user.id))
        # Only a path on our own site: never an open redirect.
        redirect_url = safe_continue_path(data.continue_url)
        return self._build_response(
            user=user,
            redirect_url=redirect_url,
            access_token=access_token,
            refresh_token=refresh_token
        )

    async def refresh(
        self, 
        refresh_token: Optional[str],
        auth_context: Optional[AuthContext]
    ) -> tuple[AuthResponse, str]:
        if auth_context:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User already authenticated"
            )
        if not refresh_token:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid refresh token"
            )

        payload = decode_refresh_token(refresh_token)
        if not payload:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired refresh token"
            )            

        user_id = payload["sub"]
        jti = payload["jti"]
        new_jti = str(uuid.uuid4())
        current_timestamp = time.time()

        redis = get_redis()
        refresh_token_sha = get_refresh_token_sha()
        keys = [
            refresh_active(jti),
            refresh_used(jti),
            refresh_active(new_jti)
        ]

        args = [
            new_jti,
            str(current_timestamp),
            str(settings.GRACE_PERIOD),
            str(settings.REFRESH_TOKEN_EXPIRE_MINUTES * 60),
        ]
        active_data_raw = await refresh_token_sha(keys=keys, args=args)

        if active_data_raw:
            active_data = dict(zip(active_data_raw[0::2], active_data_raw[1::2]))
            if active_data["user_id"] != user_id:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Invalid refresh token"
                )

            family_id = active_data["family_id"]
            new_refresh_token = create_refresh_token(user_id, new_jti)
            new_access_token = create_access_token(user_id)
            

            family_key = refresh_family(family_id)
            pipeline = redis.pipeline()
            pipeline.hset(
                family_key,
                mapping={
                    "user_id":user_id,
                    "current_jti":new_jti
                }
            )
            pipeline.expire(family_key, settings.REFRESH_TOKEN_EXPIRE_MINUTES * 60)
            await pipeline.execute()

            user = (
                await self.session.exec(select(User).where(User.id == user_id))
            ).first()

            if not user:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="User not found"
                )

            return self._build_response(
                    user=user,
                    redirect_url=None,
                    access_token=new_access_token,
                    refresh_token=new_refresh_token
                )


        used_data = await redis.hgetall(refresh_used(jti))
        if used_data:
            # Gestion du cas d'un leger decallage entre la suppression redis et la lecture
            time_passed = current_timestamp - float(used_data["used_at"])
            if time_passed < settings.GRACE_PERIOD:
                new_refresh_token = create_refresh_token(used_data["user_id"], used_data["child_id"])
                new_access_token = create_access_token(used_data["user_id"])

                user = (
                    await self.session.exec(select(User).where(User.id == user_id))
                ).first()

                if not user:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="User not found"
                    )

                return self._build_response(
                    user=user,
                    redirect_url=None,
                    access_token=new_access_token,
                    refresh_token=new_refresh_token
                )

            await invalidate_refresh_family(used_data["family_id"])
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh Token reuse"
            )

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token unknow or expired"
        )

    async def logout(self, refresh_token: Optional[str]) -> None:
        if refresh_token:
            payload = decode_refresh_token(refresh_token)
            if payload and payload.get("jti"):
                await invalidate_refresh_token(payload["jti"])


    def get_me(self, auth_context: Optional[AuthContext] = None) -> UserPublic:
        return UserPublic.from_user(self._require_user(auth_context))

    async def update_me(self, data: UserUpdate, auth_context: Optional[AuthContext] = None) -> UserPublic:
        """Settings: the signed-in user changes their own display name."""
        user = self._require_user(auth_context)
        user.name = data.name
        user.updated_at = date.today()
        self.session.add(user)
        await self.session.commit()
        await self.session.refresh(user)
        return UserPublic.from_user(user)

    @staticmethod
    def _require_user(auth_context: Optional[AuthContext]) -> User:
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Access token expired"
            )
        return auth_context.user

    def _build_response(
        self, 
        user: User,
        redirect_url: str,
        access_token: str,
        refresh_token: str
    ) -> tuple[AuthResponse, str]:
        response = AuthResponse(
            access_token=access_token,
            redirect_url=redirect_url,
            user=UserPublic.from_user(user)
        )
        return response, refresh_token


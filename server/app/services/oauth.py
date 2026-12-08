from jose import jwt
import time
import urllib
import secrets
import httpx
from typing import Optional
from fastapi import Response, HTTPException, status
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from app.core.config import settings
from app.core.security import AuthContext
from app.models.user import User, AuthProvider
from app.schemas.auth import AuthResponse, UserPublic
from app.core.refresh_token import create_refresh_session


def safe_continue_path(continue_url: Optional[str]) -> str:
    """Keep only a path on our own site, so the callback can't be used as an open redirect."""
    if (
        not continue_url
        or not continue_url.startswith("/")
        or continue_url.startswith("//")
        or "\\" in continue_url
    ):
        return "/"
    return continue_url


class OAuthService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    @staticmethod
    def get_google_auth_url(
        continue_url: Optional[str],
        auth_context: Optional[AuthContext]
    ) -> str:
        if auth_context:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User already authenticated"
            )
        client_id = settings.GOOGLE_CLIENT_ID
        redirect_uri = settings.GOOGLE_REDIRECT_URI
        if not client_id or not redirect_uri:
            raise HTTPException(
                status_code=status.HTTP_501_NOT_IMPLEMENTED,
                detail="Google OAuth not configured"
            )
        nonce = secrets.token_urlsafe(16)
        state = jwt.encode(
            {
                "continue_url": safe_continue_path(continue_url),
                "nonce": nonce,
                "iat": int(time.time()),
                "exp": int(time.time()) + settings.STATE_MAX_AGE_SECONDS,
            },
            settings.SECRET_KEY,
            algorithm=settings.ALGORITHM,
        )
        params = {
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "access_type": "offline",
            "prompt": "select_account",
        }
        return "https://accounts.google.com/o/oauth2/v2/auth?" + urllib.parse.urlencode(params)

    async def connect(
        self,
        code: Optional[str],
        state: Optional[str],
    ) -> AuthResponse:
        profile = await self._get_profile(code, state)

        result = await self.session.exec(
            select(User).where(User.email == profile["email"])
        )
        user = result.first()

        if not user:
            user = User(
                name=profile["name"],
                email=profile["email"],
                auth_provider=AuthProvider.google,
                password=None
            )
            self.session.add(user)
            await self.session.flush()
            await self.session.refresh(user)

        access_token, refresh_token, _, _ = await create_refresh_session(str(user.id))
        redirect_url = safe_continue_path(profile["continue_url"])
        response = AuthResponse(
            access_token=access_token,
            redirect_url=redirect_url,
            user=UserPublic(
                id=str(user.id),
                name=user.name,
                email=user.email,
            ),
        )
        return response, refresh_token

    async def _get_profile(
        self,
        code: Optional[str],
        state: Optional[str],
    ) -> dict:
        client_id = settings.GOOGLE_CLIENT_ID
        client_secret = settings.GOOGLE_CLIENT_SECRET
        redirect_uri = settings.GOOGLE_REDIRECT_URI
        if not client_id or not client_secret or not redirect_uri:
            raise HTTPException(
                status_code=status.HTTP_501_NOT_IMPLEMENTED,
                detail="Google OAuth not properly configured",
            )

        continue_url = self._verify_callback_state(state)

        if not code:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Code missing"
            )

        profile = await self._fetch_profile(code, client_id, client_secret, redirect_uri)
        email = profile.get("email")
        name = profile.get("name") or (email.split("@")[0] if email else None)
        # An account is matched by email, so only accept an address Google has verified.
        if not email or profile.get("verified_email") is False:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Google account has no verified email",
            )
        return {
            "name": name,
            "email": email,
            "continue_url": continue_url
        }

    @staticmethod
    def _verify_callback_state(state: Optional[str]) -> Optional[str]:
        if not state:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="State missing")
        try:
            payload = jwt.decode(state, settings.SECRET_KEY, algorithms=["HS256"])
        except jwt.ExpiredSignatureError:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="State expired")
        except jwt.JWTError:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid state")
        return payload["continue_url"]


    @staticmethod
    async def _fetch_profile(
        code: str,
        client_id: str,
        client_secret: str,
        redirect_uri: str,
    ) -> dict:
        token_url = "https://oauth2.googleapis.com/token"
        token_data = {
            "code": code,
            "client_id": client_id,
            "client_secret":client_secret,
            "redirect_uri": redirect_uri,
            "grant_type": "authorization_code"
        }
        async with httpx.AsyncClient() as client:
            token_resp = await client.post(token_url, data=token_data)
            if token_resp.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Failure of the token exchange with google"
                )
            google_access_token = token_resp.json().get("access_token")

            userinfo_resp = await client.get(
                "https://www.googleapis.com/oauth2/v2/userinfo",
                params={"access_token": google_access_token}
            )

            if userinfo_resp.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Impossible to get the google profile"
                )
            return userinfo_resp.json()
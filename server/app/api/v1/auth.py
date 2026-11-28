from typing import Optional
from fastapi import APIRouter, Depends, Response, Cookie
from fastapi.responses import RedirectResponse
from app.schemas.auth import UserLogin, UserRegister, UserPublic
from app.services.auth import AuthService
from app.services.oauth import OAuthService
from app.core.security import AuthContext, set_user_auth_cookies, clear_auth_cookie
from app.core.auth_session import resolve_active_user
from app.api.deps import get_auth_service, get_oauth_service
from app.schemas.auth import AuthResponse

router = APIRouter(prefix="/auth")

@router.post("/login", response_model=AuthResponse)
async def login(
    data: UserLogin,
    response: Response,
    auth_service: AuthService=Depends(get_auth_service),
    auth_context: Optional[AuthContext]=Depends(resolve_active_user)
):
    response_data, refresh_token = await auth_service.login(data, auth_context)
    set_user_auth_cookies(response, response_data.access_token, refresh_token)
    return response_data

@router.post("/register", response_model=AuthResponse, status_code=201)
async def register(
    data: UserRegister,
    response: Response,
    auth_service: AuthService=Depends(get_auth_service),
    auth_context: Optional[AuthContext]=Depends(resolve_active_user)
) -> AuthResponse:
    response_data, refresh_token = await auth_service.register(data, auth_context)
    set_user_auth_cookies(response, response_data.access_token, refresh_token)
    return response_data

@router.post("/refresh", response_model=AuthResponse)
async def refresh(
    response: Response,
    refresh_token: Optional[str] = Cookie(default=None),
    auth_service: AuthService = Depends(get_auth_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> AuthResponse:
    response_data, new_refresh_token = await auth_service.refresh(refresh_token, auth_context)
    set_user_auth_cookies(response, response_data.access_token, new_refresh_token)
    return response_data

@router.get("/me", response_model=UserPublic)
async def me(
    auth_context: Optional[AuthContext] = Depends(resolve_active_user),
    auth_service: AuthService = Depends(get_auth_service),
) -> UserPublic:
    return auth_service.get_me(auth_context)

@router.post("/logout", status_code=204)
async def logout(
    response: Response,
    refresh_token: str = Cookie(default=None),
    auth_service: AuthService = Depends(get_auth_service)
):
    await auth_service.logout(refresh_token)
    clear_auth_cookie(response)

@router.get("/google")
async def google_redirect(
    continue_url: Optional[str] = None,
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
):
    url = OAuthService.get_google_auth_url(continue_url, auth_context)
    return RedirectResponse(url)

@router.get("/google/callback", response_model=AuthResponse)
async def google_callback(
    response: Response,
    code: Optional[str] = None,
    state: Optional[str] = None,
    oauth_service: OAuthService = Depends(get_oauth_service)
) -> AuthResponse:
    response_data, refresh_token = await oauth_service.connect(code, state)
    set_user_auth_cookies(response, response_data.access_token, refresh_token)
    return response_data
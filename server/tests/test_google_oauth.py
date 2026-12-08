from urllib.parse import parse_qs, urlparse

import pytest
from jose import jwt

from app.core.config import settings
from app.services.oauth import OAuthService, safe_continue_path

pytestmark = pytest.mark.asyncio


@pytest.mark.parametrize(
    "raw, expected",
    [
        (None, "/"),
        ("", "/"),
        ("/goals", "/goals"),
        ("https://evil.example", "/"),
        ("//evil.example", "/"),
        ("/\\evil.example", "/"),
    ],
)
async def test_safe_continue_path(raw, expected):
    assert safe_continue_path(raw) == expected


async def test_google_start_redirects_to_google(make_client):
    client = await make_client()
    resp = await client.get("/api/v1/auth/google", params={"continue_url": "/goals"})
    assert resp.status_code == 302
    url = urlparse(resp.headers["location"])
    assert url.netloc == "accounts.google.com"
    query = parse_qs(url.query)
    assert query["redirect_uri"] == [settings.GOOGLE_REDIRECT_URI]
    state = jwt.decode(query["state"][0], settings.SECRET_KEY, algorithms=["HS256"])
    assert state["continue_url"] == "/goals"


async def test_google_callback_cancelled_goes_back_to_sign_in(make_client):
    client = await make_client()
    resp = await client.get("/api/v1/auth/google/callback", params={"error": "access_denied"})
    assert resp.status_code == 302
    assert resp.headers["location"].endswith("/sign-in?error=google_cancelled")


async def test_google_callback_bad_state_goes_back_to_sign_in(make_client):
    client = await make_client()
    resp = await client.get("/api/v1/auth/google/callback", params={"code": "x", "state": "bad"})
    assert resp.status_code == 302
    assert resp.headers["location"].endswith("/sign-in?error=google_failed")


async def test_google_callback_signs_in_and_redirects(make_client, monkeypatch):
    async def fake_fetch(*_args, **_kwargs):
        return {"email": "g-user@example.com", "name": "G User", "verified_email": True}

    monkeypatch.setattr(OAuthService, "_fetch_profile", staticmethod(fake_fetch))
    start = await (await make_client()).get("/api/v1/auth/google", params={"continue_url": "/goals"})
    state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]

    client = await make_client()
    resp = await client.get("/api/v1/auth/google/callback", params={"code": "c", "state": state})
    assert resp.status_code == 302
    assert resp.headers["location"] == settings.FRONTEND_URL.rstrip("/") + "/goals"
    assert "access_token" in resp.cookies and "refresh_token" in resp.cookies

    me = await client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "g-user@example.com"

    # Signed in already: starting again just goes back to the app.
    again = await client.get("/api/v1/auth/google")
    assert again.status_code == 302
    assert again.headers["location"] == settings.FRONTEND_URL.rstrip("/") + "/"


async def test_google_callback_rejects_unverified_email(make_client, monkeypatch):
    async def fake_fetch(*_args, **_kwargs):
        return {"email": "u@example.com", "name": "U", "verified_email": False}

    monkeypatch.setattr(OAuthService, "_fetch_profile", staticmethod(fake_fetch))
    start = await (await make_client()).get("/api/v1/auth/google")
    state = parse_qs(urlparse(start.headers["location"]).query)["state"][0]
    resp = await (await make_client()).get("/api/v1/auth/google/callback", params={"code": "c", "state": state})
    assert resp.headers["location"].endswith("/sign-in?error=google_failed")

"""PATCH /auth/me: the settings page changes the signed-in user's display name."""
import pytest

from tests.conftest import PASSWORD, register


async def test_me_reports_the_sign_in_method(make_client):
    client = await make_client()
    await register(client)
    res = await client.get("/api/v1/auth/me")
    assert res.status_code == 200
    assert res.json()["auth_provider"] == "direct"


async def test_update_name_is_saved_and_trimmed(make_client):
    client = await make_client()
    await register(client)
    res = await client.patch("/api/v1/auth/me", json={"name": "  Asaph N  "})
    assert res.status_code == 200, res.text
    assert res.json()["name"] == "Asaph N"
    again = await client.get("/api/v1/auth/me")
    assert again.json()["name"] == "Asaph N"


@pytest.mark.parametrize("name", ["abc", "   ab   ", "x" * 51])
async def test_update_name_uses_the_sign_up_rule(make_client, name):
    client = await make_client()
    await register(client)
    res = await client.patch("/api/v1/auth/me", json={"name": name})
    assert res.status_code == 422
    assert (await client.get("/api/v1/auth/me")).json()["name"] == "tester"


async def test_sign_up_uses_the_same_name_rule(make_client):
    client = await make_client()
    short = await client.post(
        "/api/v1/auth/register",
        json={"name": "  ab  ", "email": "short-name@test.dev", "password": PASSWORD},
    )
    assert short.status_code == 422
    padded = await client.post(
        "/api/v1/auth/register",
        json={"name": "  Asaph  ", "email": "padded-name@test.dev", "password": PASSWORD},
    )
    assert padded.status_code == 201, padded.text
    assert (await client.get("/api/v1/auth/me")).json()["name"] == "Asaph"


async def test_update_name_needs_a_session(make_client):
    client = await make_client()
    res = await client.patch("/api/v1/auth/me", json={"name": "Someone"})
    assert res.status_code == 401

import uuid

import pytest

from tests.conftest import PASSWORD

REGISTER = "/api/v1/auth/register"
LOGIN = "/api/v1/auth/login"


@pytest.mark.parametrize(
    ("continue_url", "expected"),
    [
        ("/goals/123?tab=steps", "/goals/123?tab=steps"),
        (None, "/"),
        ("https://evil.example/phish", "/"),
        ("//evil.example", "/"),
        ("/\\evil.example", "/"),
    ],
)
async def test_login_and_register_send_back_only_pages_of_our_site(make_client, continue_url, expected):
    client = await make_client()
    email = f"{uuid.uuid4().hex[:10]}@test.dev"
    body = {"email": email, "password": PASSWORD}
    if continue_url is not None:
        body["continue_url"] = continue_url

    registered = await client.post(REGISTER, json={"name": "tester", **body})
    # Registering signs in, so log in from a second browser.
    logged_in = await (await make_client()).post(LOGIN, json=body)

    assert registered.status_code == 201, registered.text
    assert logged_in.status_code == 200, logged_in.text
    assert registered.json()["redirect_url"] == expected
    assert logged_in.json()["redirect_url"] == expected

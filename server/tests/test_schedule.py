import uuid
from datetime import date, timedelta

from app.core.database import AsyncSessionLocal
from app.models.work_session import WorkSession
from app.schemas.work_session import WorkSessionStatus

from tests.conftest import me, pending_work_session, register


async def _stored(ws_id) -> WorkSession:
    async with AsyncSessionLocal() as session:
        return await session.get(WorkSession, ws_id)


async def test_owner_can_move_a_pending_session_earlier(make_client):
    client = await make_client()
    await register(client)
    ws_id = await pending_work_session(await me(client), date.today() + timedelta(days=3))

    new_day = date.today() + timedelta(days=1)
    res = await client.patch(
        "/api/v1/schedule/pending", json={"id": str(ws_id), "date": new_day.isoformat()}
    )

    assert res.status_code == 204, res.text
    assert (await _stored(ws_id)).scheduled_date == new_day


async def test_cannot_move_another_users_session(make_client):
    owner, intruder = await make_client(), await make_client()
    await register(owner)
    await register(intruder)
    day = date.today() + timedelta(days=3)
    ws_id = await pending_work_session(await me(owner), day)

    res = await intruder.patch(
        "/api/v1/schedule/pending",
        json={"id": str(ws_id), "date": (date.today() + timedelta(days=1)).isoformat()},
    )
    missing = await intruder.patch(
        "/api/v1/schedule/pending",
        json={"id": str(uuid.uuid4()), "date": (date.today() + timedelta(days=1)).isoformat()},
    )

    # Same answer as for an id that does not exist: nothing leaks.
    assert res.status_code == missing.status_code == 400
    assert res.json() == missing.json() == {"detail": "work session not found"}
    stored = await _stored(ws_id)
    assert stored.scheduled_date == day
    assert stored.status == WorkSessionStatus.pending
    assert stored.user_id == await me(owner)


async def test_moving_a_session_needs_a_login(make_client):
    client = await make_client()
    res = await client.patch(
        "/api/v1/schedule/pending",
        json={"id": str(uuid.uuid4()), "date": date.today().isoformat()},
    )
    assert res.status_code == 401

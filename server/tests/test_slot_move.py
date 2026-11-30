from datetime import timedelta

from sqlmodel import select

from app.core.database import AsyncSessionLocal
from app.core.time_config import utc_now
from app.models.event import Event, EventStatus
from app.models.work_session import WorkSession

from tests.conftest import me, pending_work_session, register, slot_body

SLOT = "/api/v1/schedule/slot"


async def _booked(client, start_in=timedelta(minutes=30), length=timedelta(minutes=50)):
    await register(client)
    ws_id = await pending_work_session(await me(client), (utc_now() + start_in).date())
    res = await client.post(SLOT, json=slot_body(ws_id, start_in, length))
    assert res.status_code == 201, res.text
    return ws_id


async def _events(ws_id, status: EventStatus):
    async with AsyncSessionLocal() as session:
        return (
            await session.exec(
                select(Event)
                .where(Event.ws_id == ws_id, Event.status == status)
                .order_by(Event.due_at_utc)
            )
        ).all()


async def _stored(ws_id) -> WorkSession:
    async with AsyncSessionLocal() as session:
        return await session.get(WorkSession, ws_id)


async def test_moving_a_slot_updates_it_and_rebuilds_its_reminders(make_client):
    client = await make_client()
    ws_id = await _booked(client)

    body = slot_body(ws_id, timedelta(minutes=90), timedelta(minutes=60))
    res = await client.patch(SLOT, json=body)

    assert res.status_code == 200, res.text
    assert res.json()["title"] == "Read chapter 3"
    stored = await _stored(ws_id)
    assert stored.start_time.isoformat() == body["start_time"]
    assert stored.end_time.isoformat() == body["end_time"]
    # The old reminders never fire; new ones follow the new times.
    assert len(await _events(ws_id, EventStatus.cancelled)) == 3
    pending = await _events(ws_id, EventStatus.pending)
    assert [e.payload["kind"] for e in pending] == ["pre_start", "start", "end"]
    assert pending[1].due_at_utc == stored.start_time
    assert pending[2].due_at_utc == stored.end_time


async def test_a_slot_cannot_shrink_below_the_minimum_duration(make_client):
    client = await make_client()
    ws_id = await _booked(client)

    res = await client.patch(SLOT, json=slot_body(ws_id, timedelta(minutes=30), timedelta(minutes=20)))

    assert res.status_code == 400
    assert res.json()["detail"] == "Slot too short"
    assert len(await _events(ws_id, EventStatus.pending)) == 3


async def test_a_slot_cannot_move_into_the_past(make_client):
    client = await make_client()
    ws_id = await _booked(client)

    res = await client.patch(SLOT, json=slot_body(ws_id, timedelta(minutes=-5), timedelta(minutes=60)))

    assert res.status_code == 400
    assert res.json()["detail"] == "Slot must be in the future"


async def test_an_unbooked_session_cannot_be_moved(make_client):
    client = await make_client()
    await register(client)
    ws_id = await pending_work_session(await me(client), utc_now().date())

    res = await client.patch(SLOT, json=slot_body(ws_id, timedelta(minutes=30), timedelta(minutes=60)))

    assert res.status_code == 400
    assert res.json()["detail"] == "Slot is locked"


async def test_another_users_slot_cannot_be_moved(make_client):
    owner, intruder = await make_client(), await make_client()
    ws_id = await _booked(owner)
    await register(intruder)

    res = await intruder.patch(SLOT, json=slot_body(ws_id, timedelta(minutes=90), timedelta(minutes=60)))

    assert res.status_code == 401
    assert len(await _events(ws_id, EventStatus.pending)) == 3

from datetime import timedelta

from sqlmodel import select

from app.core.database import AsyncSessionLocal
from app.core.time_config import utc_now
from app.models.event import Event, EventStatus
from app.models.work_session import WorkSession

from tests.conftest import me, pending_work_session, register, slot_body

ADD = "/api/v1/schedule/backlog/work_session"
BACKLOG = "/api/v1/schedule/backlog"
SLOT = "/api/v1/schedule/slot"


def _delete(ws_id):
    return f"/api/v1/schedule/backlog/delete/{ws_id}"


def _add_body(**overrides):
    body = {
        "title": "Review red-black trees",
        "description": "Insertion cases",
        "date": utc_now().date().isoformat(),
        "min_duration": 45,
    }
    return body | overrides


async def _backlog(client):
    res = await client.post(BACKLOG, json={"dates": [utc_now().date().isoformat()]})
    assert res.status_code == 200, res.text
    return [ws for batch in res.json() for ws in batch["work_sessions"]]


async def test_a_standalone_session_is_added_to_the_backlog(make_client):
    client = await make_client()
    await register(client)

    res = await client.post(ADD, json=_add_body())

    assert res.status_code == 201, res.text
    created = res.json()
    assert created["title"] == "Review red-black trees"
    assert created["description"] == "Insertion cases"
    assert created["min_duration"] == 45
    assert created["standalone"] is True
    listed = await _backlog(client)
    assert [(ws["id"], ws["title"], ws["standalone"]) for ws in listed] == [
        (created["id"], "Review red-black trees", True)
    ]


async def test_a_blank_title_or_a_past_date_is_refused(make_client):
    client = await make_client()
    await register(client)

    blank = await client.post(ADD, json=_add_body(title="   "))
    past = await client.post(ADD, json=_add_body(date=(utc_now().date() - timedelta(days=1)).isoformat()))

    assert blank.status_code == 422
    assert past.status_code == 422


async def test_a_standalone_session_books_with_its_own_duration_and_title(make_client):
    client = await make_client()
    await register(client)
    ws_id = (await client.post(ADD, json=_add_body(min_duration=45))).json()["id"]

    too_short = await client.post(SLOT, json=slot_body(ws_id, timedelta(minutes=30), timedelta(minutes=40)))
    booked = await client.post(SLOT, json=slot_body(ws_id, timedelta(minutes=30), timedelta(minutes=45)))

    assert too_short.status_code == 400
    assert booked.status_code == 201, booked.text
    assert booked.json()["title"] == "Review red-black trees"
    async with AsyncSessionLocal() as session:
        events = (await session.exec(select(Event).where(Event.ws_id == ws_id))).all()
    assert {e.title for e in events} >= {"Time to start: Review red-black trees"}


async def test_slots_of_different_sessions_cannot_overlap(make_client):
    client = await make_client()
    await register(client)
    goal_ws = await pending_work_session(await me(client), utc_now().date())
    own_ws = (await client.post(ADD, json=_add_body())).json()["id"]
    assert (await client.post(SLOT, json=slot_body(goal_ws, timedelta(minutes=30), timedelta(minutes=60)))).status_code == 201

    res = await client.post(SLOT, json=slot_body(own_ws, timedelta(minutes=60), timedelta(minutes=60)))

    assert res.status_code == 400
    assert res.json()["detail"] == "Slot already reserved"


async def test_a_standalone_session_is_deleted_with_its_old_reminders(make_client):
    client = await make_client()
    await register(client)
    ws_id = (await client.post(ADD, json=_add_body())).json()["id"]
    await client.post(SLOT, json=slot_body(ws_id, timedelta(minutes=30), timedelta(minutes=60)))
    await client.delete(f"/api/v1/schedule/slot/delete/{ws_id}")

    res = await client.delete(_delete(ws_id))

    assert res.status_code == 204, res.text
    assert await _backlog(client) == []
    async with AsyncSessionLocal() as session:
        assert await session.get(WorkSession, ws_id) is None
        assert (await session.exec(select(Event).where(Event.ws_id == ws_id))).all() == []


async def test_goal_and_booked_sessions_are_not_deleted(make_client):
    client = await make_client()
    await register(client)
    goal_ws = await pending_work_session(await me(client), utc_now().date())
    own_ws = (await client.post(ADD, json=_add_body())).json()["id"]
    await client.post(SLOT, json=slot_body(own_ws, timedelta(minutes=30), timedelta(minutes=60)))

    goal_res = await client.delete(_delete(goal_ws))
    booked_res = await client.delete(_delete(own_ws))

    assert goal_res.status_code == 400
    assert goal_res.json()["detail"] == "Goal sessions can't be deleted"
    assert booked_res.status_code == 400
    assert booked_res.json()["detail"] == "Cancel the booked slot first"


async def test_another_users_session_is_not_deleted(make_client):
    owner, intruder = await make_client(), await make_client()
    await register(owner)
    ws_id = (await owner.post(ADD, json=_add_body())).json()["id"]
    await register(intruder)

    res = await intruder.delete(_delete(ws_id))

    assert res.status_code == 401
    assert len(await _backlog(owner)) == 1


async def _backlog_ids(client):
    """Ids in the backlog for today and tomorrow (a slot can cross midnight)."""
    today = utc_now().date()
    days = [today.isoformat(), (today + timedelta(days=1)).isoformat()]
    res = await client.post(BACKLOG, json={"dates": days})
    assert res.status_code == 200, res.text
    return {ws["id"] for batch in res.json() for ws in batch["work_sessions"]}


async def test_a_booked_session_leaves_the_backlog_until_its_slot_is_cancelled(make_client):
    client = await make_client()
    await register(client)
    goal_ws = str(await pending_work_session(await me(client), utc_now().date()))
    own_ws = (await client.post(ADD, json=_add_body())).json()["id"]
    assert await _backlog_ids(client) == {goal_ws, own_ws}

    for ws_id, start_in in ((goal_ws, 30), (own_ws, 120)):
        res = await client.post(SLOT, json=slot_body(ws_id, timedelta(minutes=start_in), timedelta(minutes=60)))
        assert res.status_code == 201, res.text
    assert await _backlog_ids(client) == set()

    cancelled = await client.delete(f"/api/v1/schedule/slot/delete/{own_ws}")
    assert cancelled.status_code == 204, cancelled.text
    assert await _backlog_ids(client) == {own_ws}

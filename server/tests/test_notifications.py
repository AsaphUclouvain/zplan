import asyncio
from datetime import timedelta

from sqlmodel import select, update

from app.core import redis as redis_core
from app.core.database import AsyncSessionLocal
from app.core.sse_hub import connect, disconnect
from app.core.time_config import utc_now
from app.models.event import Event, EventStatus, EventType
from app.models.notification import Notification
from app.services import dispatcher, notifier, promotion

from tests.conftest import me, pending_work_session, register, slot_body


async def _events(ws_id):
    async with AsyncSessionLocal() as session:
        return (
            await session.exec(select(Event).where(Event.ws_id == ws_id).order_by(Event.due_at_utc))
        ).all()


async def _make_due(ws_id, kinds: set[str] | None = None):
    """Pretend the clock reached the events: move them to the past."""
    for event in await _events(ws_id):
        if kinds is None or event.payload["kind"] in kinds:
            async with AsyncSessionLocal() as session:
                await session.exec(
                    update(Event)
                    .where(Event.id == event.id)
                    .values(due_at_utc=utc_now() - timedelta(seconds=1))
                )
                await session.commit()


async def _run_pipeline() -> int:
    await promotion.sweep()
    return await dispatcher.dispatch_once()


async def _booked_session(client, start_in=timedelta(minutes=30), length=timedelta(minutes=50)):
    await register(client)
    user_id = await me(client)
    start = utc_now() + start_in
    ws_id = await pending_work_session(user_id, start.date())
    res = await client.post("/api/v1/schedule/slot", json=slot_body(ws_id, start_in, length))
    assert res.status_code == 201, res.text
    return user_id, ws_id


async def test_booking_creates_reminder_events(make_client):
    client = await make_client()
    _, ws_id = await _booked_session(client)

    events = await _events(ws_id)
    kinds = [e.payload["kind"] for e in events]
    # 50 min session, check-in every 20 min: pre_start, start, +20, +40, end
    assert kinds == ["pre_start", "start", "checkin", "checkin", "end"]
    assert [e.type for e in events] == [
        EventType.regular, EventType.step, EventType.checkin, EventType.checkin, EventType.step
    ]
    assert all(e.status == EventStatus.pending for e in events)
    assert events[1].due_at_utc - events[0].due_at_utc == timedelta(minutes=10)
    assert events[0].title == "Starts in 10 min: Read chapter 3"


async def test_booking_twice_at_once_creates_events_once(make_client):
    # React dev mode runs the booking effect twice, so the client sends two
    # identical requests at the same time.
    client = await make_client()
    await register(client)
    start_in, length = timedelta(minutes=30), timedelta(minutes=50)
    ws_id = await pending_work_session(await me(client), (utc_now() + start_in).date())
    body = slot_body(ws_id, start_in, length)

    first, second = await asyncio.gather(
        client.post("/api/v1/schedule/slot", json=body),
        client.post("/api/v1/schedule/slot", json=body),
    )

    assert sorted([first.status_code, second.status_code]) == [201, 400]
    kinds = [e.payload["kind"] for e in await _events(ws_id)]
    assert kinds == ["pre_start", "start", "checkin", "checkin", "end"]


async def test_past_moments_are_not_scheduled(make_client):
    client = await make_client()
    # Starts in 5 min: the 10-min warning is already past.
    _, ws_id = await _booked_session(client, start_in=timedelta(minutes=5), length=timedelta(minutes=30))
    kinds = [e.payload["kind"] for e in await _events(ws_id)]
    assert kinds == ["start", "checkin", "end"]


async def test_due_event_is_delivered_listed_and_marked_read(make_client):
    client = await make_client()
    user_id, ws_id = await _booked_session(client)
    await _make_due(ws_id, {"pre_start"})

    queue = connect(str(user_id))
    try:
        assert await _run_pipeline() == 1
        live = queue.get_nowait()
    finally:
        disconnect(str(user_id), queue)

    assert '"kind": "pre_start"' in live
    events = await _events(ws_id)
    # Only the due one is sent; the others wait (in Redis if due within the hour).
    assert events[0].status == EventStatus.sent
    assert {e.status for e in events[1:]} <= {EventStatus.promoted, EventStatus.pending}
    assert await redis_core.get_redis().zcard("reminders:inflight") == 0

    res = await client.get("/api/v1/notification/list")
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["total"] == 1 and body["unread"] == 1
    item = body["data"][0]
    assert item["kind"] == "pre_start"
    assert item["work_session_id"] == str(ws_id)
    assert item["channel"] == "sse"
    assert item["read_at"] is None
    # The live payload carries the same id as the stored row.
    assert item["id"] in live

    res = await client.patch(f"/api/v1/notification/read/{item['id']}")
    assert res.status_code == 204
    body = (await client.get("/api/v1/notification/list")).json()
    assert body["unread"] == 0 and body["data"][0]["read_at"] is not None


async def test_offline_user_still_gets_it_in_the_list(make_client):
    client = await make_client()
    _, ws_id = await _booked_session(client)
    await _make_due(ws_id, {"start"})
    assert await _run_pipeline() == 1

    body = (await client.get("/api/v1/notification/list")).json()
    assert body["total"] == 1
    assert body["data"][0]["channel"] == "push_mock"


async def test_mark_all_read(make_client):
    client = await make_client()
    _, ws_id = await _booked_session(client)
    await _make_due(ws_id, {"pre_start", "start"})
    assert await _run_pipeline() == 2

    assert (await client.get("/api/v1/notification/list")).json()["unread"] == 2
    assert (await client.patch("/api/v1/notification/read-all")).status_code == 204
    assert (await client.get("/api/v1/notification/list")).json()["unread"] == 0


async def test_deleting_the_slot_cancels_what_has_not_fired(make_client):
    client = await make_client()
    user_id, ws_id = await _booked_session(client)

    # pre_start already promoted to Redis when the slot is deleted
    await _make_due(ws_id, {"pre_start"})
    await promotion.sweep()

    res = await client.delete(f"/api/v1/schedule/slot/delete/{ws_id}")
    assert res.status_code == 204, res.text
    assert {e.status for e in await _events(ws_id)} == {EventStatus.cancelled}

    queue = connect(str(user_id))
    try:
        await dispatcher.dispatch_once()
        assert queue.empty()
    finally:
        disconnect(str(user_id), queue)
    assert (await client.get("/api/v1/notification/list")).json()["total"] == 0
    assert await redis_core.get_redis().zcard("reminders:inflight") == 0


async def test_users_are_isolated(make_client):
    alice = await make_client()
    bob = await make_client()
    alice_id, ws_id = await _booked_session(alice)
    await register(bob)
    bob_id = await me(bob)
    await _make_due(ws_id, {"pre_start"})

    bob_queue = connect(str(bob_id))
    try:
        await _run_pipeline()
        assert bob_queue.empty()
    finally:
        disconnect(str(bob_id), bob_queue)

    alice_item = (await alice.get("/api/v1/notification/list")).json()["data"][0]
    assert (await bob.get("/api/v1/notification/list")).json()["total"] == 0
    # Bob cannot mark Alice's notification read, and learns nothing about it.
    assert (await bob.patch(f"/api/v1/notification/read/{alice_item['id']}")).status_code == 404
    await bob.patch("/api/v1/notification/read-all")
    assert (await alice.get("/api/v1/notification/list")).json()["unread"] == 1


async def test_not_logged_in_is_refused(make_client):
    client = await make_client()
    assert (await client.get("/api/v1/notification/list")).status_code == 401
    assert (await client.patch("/api/v1/notification/read-all")).status_code == 401
    assert (await client.get("/api/v1/stream")).status_code == 401
    client.cookies.set("access_token", "not-a-jwt")
    assert (await client.get("/api/v1/stream")).status_code == 401


async def test_failed_delivery_is_retried_then_marked_failed(make_client, monkeypatch):
    client = await make_client()
    _, ws_id = await _booked_session(client)
    await _make_due(ws_id, {"pre_start"})

    async def broken(**kwargs):
        raise ConnectionError("push provider down")

    monkeypatch.setattr(notifier, "notify", broken)
    await _run_pipeline()

    event = (await _events(ws_id))[0]
    assert event.status == EventStatus.promoted
    assert event.attempts == 1
    assert "push provider down" in event.last_error
    # Requeued with a backoff, not due again right away.
    assert await redis_core.get_redis().zscore("reminders", str(event.id)) is not None
    assert await dispatcher.dispatch_once() == 0

    # Out of attempts: marked failed instead of retrying forever.
    async with AsyncSessionLocal() as session:
        await session.exec(update(Event).where(Event.id == event.id).values(attempts=5))
        await session.commit()
    await redis_core.requeue(str(event.id), 0)
    await dispatcher.dispatch_once()
    assert (await _events(ws_id))[0].status == EventStatus.failed


async def test_retry_after_crash_does_not_duplicate(make_client):
    client = await make_client()
    user_id, ws_id = await _booked_session(client)
    event = (await _events(ws_id))[0]

    # Same event notified twice, as after a crash before it was marked sent.
    for _ in range(2):
        await notifier.notify(event.id, user_id, event.title, event.due_at_utc, event.payload)

    async with AsyncSessionLocal() as session:
        rows = (await session.exec(select(Notification).where(Notification.event_id == event.id))).all()
    assert len(rows) == 1

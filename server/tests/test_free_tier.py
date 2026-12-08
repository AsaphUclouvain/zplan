"""Free tier: free backlog order, the calendar window, confirming sessions,
progress, the goal page and the standalone task page."""
from datetime import date, timedelta
import uuid

from sqlmodel import select

from app.core.database import AsyncSessionLocal
from app.core.time_config import utc_now
from app.models.goal import Goal
from app.models.task_item import TaskStep
from app.models.work_session import WorkSession

from tests.conftest import me, pending_work_session, register, slot_body

BACKLOG = "/api/v1/schedule/backlog"
SLOT = "/api/v1/schedule/slot"
TASK = "/api/v1/task"


def _today() -> date:
    return utc_now().date()


def _slot_on(ws_id, day: date, hour: int = 10, minutes: int = 60) -> dict:
    start = utc_now().replace(year=day.year, month=day.month, day=day.day, hour=hour, minute=0, second=0, microsecond=0)
    return {
        "id": str(ws_id),
        "day": day.isoformat(),
        "start_time": start.isoformat(),
        "end_time": (start + timedelta(minutes=minutes)).isoformat(),
        "detail": None,
    }


async def _task(client, title="Task", day=None, minutes=30, **extra) -> dict:
    body = {"title": title, "date": (day or _today()).isoformat(), "min_duration": minutes} | extra
    res = await client.post(TASK, json=body)
    assert res.status_code == 201, res.text
    return res.json()


async def _backlog_day(client, day: date) -> list[str]:
    res = await client.post(BACKLOG, json={"dates": [day.isoformat()]})
    assert res.status_code == 200, res.text
    return [ws["title"] for batch in res.json() for ws in batch["work_sessions"]]


async def _goal_with_milestones(client) -> str:
    """Daily goal over 20 days, milestone A on day 5 and B on day 10."""
    today = _today()
    res = await client.post("/api/v1/goal/add", json={
        "description": "Learn graphs",
        "start_date": today.isoformat(),
        "deadline": (today + timedelta(days=20)).isoformat(),
        "frequency": "daily",
        "min_session_duration": 30,
        "milestones": [
            {"description": "BFS", "target_date": (today + timedelta(days=5)).isoformat()},
            {"description": "Dijkstra", "target_date": (today + timedelta(days=10)).isoformat()},
        ],
    })
    assert res.status_code == 201, res.text
    return res.json()["id"]


async def _goal_session_on(goal_id: str, day: date) -> uuid.UUID:
    async with AsyncSessionLocal() as session:
        return (await session.exec(
            select(WorkSession.id).where(WorkSession.goal_id == uuid.UUID(goal_id), WorkSession.scheduled_date == day)
        )).one()


# ---- backlog: free order

async def test_the_backlog_moves_a_session_later_and_earlier(make_client):
    client = await make_client()
    await register(client)
    task = await _task(client, "Later")
    later = _today() + timedelta(days=3)

    forward = await client.patch(BACKLOG, json={"id": task["id"], "date": later.isoformat()})
    back = await client.patch(BACKLOG, json={"id": task["id"], "date": (_today() + timedelta(days=1)).isoformat()})
    past = await client.patch(BACKLOG, json={"id": task["id"], "date": (_today() - timedelta(days=1)).isoformat()})

    assert forward.status_code == 204, forward.text
    assert back.status_code == 204, back.text
    assert past.status_code == 400


async def test_the_backlog_keeps_the_order_the_user_drops(make_client):
    client = await make_client()
    await register(client)
    a = await _task(client, "A")
    await _task(client, "B")
    await _task(client, "C")
    assert await _backlog_day(client, _today()) == ["A", "B", "C"]

    res = await client.patch(BACKLOG, json={"id": a["id"], "date": _today().isoformat(), "order": 2})

    assert res.status_code == 204, res.text
    assert await _backlog_day(client, _today()) == ["B", "C", "A"]
    tomorrow = _today() + timedelta(days=1)
    await _task(client, "D", day=tomorrow)
    await client.patch(BACKLOG, json={"id": a["id"], "date": tomorrow.isoformat(), "order": 0})
    assert await _backlog_day(client, tomorrow) == ["A", "D"]
    assert await _backlog_day(client, _today()) == ["B", "C"]


async def test_someone_elses_session_cannot_be_moved_in_the_backlog(make_client):
    owner, other = await make_client(), await make_client()
    await register(owner)
    await register(other)
    task = await _task(owner)

    res = await other.patch(BACKLOG, json={"id": task["id"], "date": _today().isoformat()})

    assert res.status_code == 404


# ---- calendar: the window

async def test_a_goal_session_books_and_moves_only_inside_its_milestone(make_client):
    client = await make_client()
    await register(client)
    goal_id = await _goal_with_milestones(client)
    # Day 7 belongs to milestone B: its window is day 6 to day 10.
    ws_id = await _goal_session_on(goal_id, _today() + timedelta(days=7))

    before = await client.post(SLOT, json=_slot_on(ws_id, _today() + timedelta(days=5)))
    after = await client.post(SLOT, json=_slot_on(ws_id, _today() + timedelta(days=11)))
    earlier = await client.post(SLOT, json=_slot_on(ws_id, _today() + timedelta(days=6)))

    assert before.status_code == 400 and "window" in before.text
    assert after.status_code == 400
    assert earlier.status_code == 201, earlier.text
    assert earlier.json()["window_start"] == (_today() + timedelta(days=6)).isoformat()
    assert earlier.json()["window_end"] == (_today() + timedelta(days=10)).isoformat()

    later = await client.patch(SLOT, json=_slot_on(ws_id, _today() + timedelta(days=10)))
    outside = await client.patch(SLOT, json=_slot_on(ws_id, _today() + timedelta(days=12)))
    assert later.status_code == 200, later.text
    assert later.json()["day"] == (_today() + timedelta(days=10)).isoformat()
    assert outside.status_code == 400
    async with AsyncSessionLocal() as session:
        assert (await session.get(WorkSession, ws_id)).scheduled_date == _today() + timedelta(days=10)


async def test_a_backlog_session_moved_out_of_its_window_cannot_be_booked_there(make_client):
    client = await make_client()
    await register(client)
    goal_id = await _goal_with_milestones(client)
    ws_id = await _goal_session_on(goal_id, _today() + timedelta(days=2))
    far = _today() + timedelta(days=15)

    moved = await client.patch(BACKLOG, json={"id": str(ws_id), "date": far.isoformat()})
    booked = await client.post(SLOT, json=_slot_on(ws_id, far))

    assert moved.status_code == 204
    assert booked.status_code == 400


async def test_a_standalone_task_books_on_any_future_day(make_client):
    client = await make_client()
    await register(client)
    task = await _task(client)

    res = await client.post(SLOT, json=_slot_on(task["id"], _today() + timedelta(days=40)))

    assert res.status_code == 201, res.text
    assert res.json()["window_end"] is None


# ---- confirming sessions and progress

async def _started_slot(client, minutes=50):
    await register(client)
    ws_id = await pending_work_session(await me(client), (utc_now() + timedelta(minutes=30)).date())
    res = await client.post(SLOT, json=slot_body(ws_id, timedelta(minutes=30), timedelta(minutes=minutes)))
    assert res.status_code == 201, res.text
    async with AsyncSessionLocal() as session:
        ws = await session.get(WorkSession, ws_id)
        ws.start_time -= timedelta(hours=2)
        ws.end_time -= timedelta(hours=2)
        session.add(ws)
        await session.commit()
    return ws_id


async def test_a_started_session_is_confirmed_once_and_counts_as_progress(make_client):
    client = await make_client()
    ws_id = await _started_slot(client)

    waiting = await client.get("/api/v1/schedule/to-confirm")
    assert [s["id"] for s in waiting.json()] == [str(ws_id)]

    first = await client.post(f"{SLOT}/{ws_id}/confirm", json={"minutes": 40})
    again = await client.post(f"{SLOT}/{ws_id}/confirm", json={"minutes": 10})

    assert first.status_code == 204, first.text
    assert again.status_code == 400
    assert (await client.get("/api/v1/schedule/to-confirm")).json() == []
    async with AsyncSessionLocal() as session:
        ws = await session.get(WorkSession, ws_id)
        goal = await session.get(Goal, ws.goal_id)
    assert ws.confirmed_minutes == 40
    # one session of 30 minimum, 40 confirmed: capped at 100
    assert goal.success_rate == 100.0

    day = ws.scheduled_date
    progress = await client.get("/api/v1/progress", params={"start": day.isoformat(), "end": day.isoformat()})
    assert progress.status_code == 200, progress.text
    assert progress.json()["confirmed_minutes"] == 40
    assert progress.json()["days"][0]["confirmed_minutes"] == 40


async def test_a_session_not_started_cannot_be_confirmed(make_client):
    client = await make_client()
    await register(client)
    task = await _task(client)
    await client.post(SLOT, json=_slot_on(task["id"], _today() + timedelta(days=2)))

    res = await client.post(f"{SLOT}/{task['id']}/confirm", json={"minutes": 30})

    assert res.status_code == 400


async def test_booked_minutes_not_confirmed_show_as_planned(make_client):
    client = await make_client()
    await register(client)
    task = await _task(client)
    day = _today() + timedelta(days=2)
    await client.post(SLOT, json=_slot_on(task["id"], day, minutes=90))

    res = await client.get("/api/v1/progress", params={"start": _today().isoformat(), "end": day.isoformat()})

    assert res.json()["planned_minutes"] == 90
    assert [d["planned_minutes"] for d in res.json()["days"]] == [0, 0, 90]


# ---- goal page

async def test_the_goal_page_shows_milestones_sessions_and_focus(make_client):
    client = await make_client()
    await register(client)
    goal_id = await _goal_with_milestones(client)

    res = await client.get(f"/api/v1/goal/{goal_id}")

    assert res.status_code == 200, res.text
    detail = res.json()
    assert [m["description"] for m in detail["milestones"]] == ["BFS", "Dijkstra"]
    assert detail["focus_milestone_id"] == detail["milestones"][0]["id"]
    assert detail["sessions_total"] == len(detail["sessions"]) == 21
    assert detail["planned_minutes"] == 21 * 30
    assert detail["milestones"][0]["sessions_total"] == 6

    other = await make_client()
    await register(other)
    assert (await other.get(f"/api/v1/goal/{goal_id}")).status_code == 404


# ---- task page

async def test_a_task_is_created_with_steps_and_resources(make_client):
    client = await make_client()
    await register(client)

    task = await _task(
        client, "Write the report",
        description="Section 2",
        steps=[{"title": "Outline"}, {"title": "Draft"}],
        resources=[{"label": "Course slides", "url": "https://example.com/slides.pdf"}, {"label": "Chapter 4"}],
    )

    assert "status" not in task
    assert [s["title"] for s in task["steps"]] == ["Outline", "Draft"]
    assert [(r["label"], r["url"]) for r in task["resources"]] == [
        ("Course slides", "https://example.com/slides.pdf"), ("Chapter 4", None)
    ]
    assert "Write the report" in await _backlog_day(client, _today())


async def test_steps_are_ticked_added_and_removed(make_client):
    client = await make_client()
    await register(client)
    task = await _task(client, steps=[{"title": "Outline"}])
    step_id = task["steps"][0]["id"]

    ticked = await client.patch(f"{TASK}/{task['id']}/steps/{step_id}", json={"done": True})
    added = await client.post(f"{TASK}/{task['id']}/steps", json={"title": "Proofread"})
    removed = await client.delete(f"{TASK}/{task['id']}/steps/{step_id}")

    assert ticked.json()["done"] is True
    assert added.status_code == 201
    assert removed.status_code == 204
    detail = (await client.get(f"{TASK}/{task['id']}")).json()
    assert [(s["title"], s["done"]) for s in detail["steps"]] == [("Proofread", False)]


async def test_only_web_links_are_kept_as_resources(make_client):
    client = await make_client()
    await register(client)
    task = await _task(client)

    script = await client.post(f"{TASK}/{task['id']}/resources", json={"label": "x", "url": "javascript:alert(1)"})
    web = await client.post(f"{TASK}/{task['id']}/resources", json={"label": "Docs", "url": "https://docs.python.org"})

    assert script.status_code == 422
    assert web.status_code == 201


async def test_a_task_is_edited_but_not_below_its_booked_slot(make_client):
    client = await make_client()
    await register(client)
    task = await _task(client, minutes=30)
    await client.post(SLOT, json=_slot_on(task["id"], _today() + timedelta(days=1), minutes=45))

    renamed = await client.patch(f"{TASK}/{task['id']}", json={"title": "Renamed", "description": "New"})
    too_long = await client.patch(f"{TASK}/{task['id']}", json={"min_duration": 60})

    assert renamed.status_code == 200, renamed.text
    assert (renamed.json()["title"], renamed.json()["description"]) == ("Renamed", "New")
    assert too_long.status_code == 400


async def test_tasks_are_private_and_goal_sessions_are_not_tasks(make_client):
    owner, other = await make_client(), await make_client()
    await register(owner)
    await register(other)
    task = await _task(owner)
    goal_ws = await pending_work_session(await me(owner), _today())

    assert (await other.get(f"{TASK}/{task['id']}")).status_code == 404
    assert (await other.post(f"{TASK}/{task['id']}/steps", json={"title": "x"})).status_code == 404
    assert (await owner.get(f"{TASK}/{goal_ws}")).status_code == 404


async def test_deleting_a_task_deletes_its_steps(make_client):
    client = await make_client()
    await register(client)
    task = await _task(client, steps=[{"title": "a"}, {"title": "b"}])

    res = await client.delete(f"/api/v1/schedule/backlog/delete/{task['id']}")

    assert res.status_code == 204
    async with AsyncSessionLocal() as session:
        left = (await session.exec(select(TaskStep).where(TaskStep.ws_id == uuid.UUID(task["id"])))).all()
    assert left == []

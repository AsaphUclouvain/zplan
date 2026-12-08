"""
The allowed window of a work session: the days its slot may be booked or
moved to on the calendar.

* A goal session belongs to one stretch of its goal: the days of its
  milestone (the day after the previous milestone's target up to its own
  target), or, with no milestone, the days after the last milestone up to
  the goal's deadline. Keeping it there keeps each milestone's sessions
  inside that milestone.
* A standalone task has no end: any day from today on.

The backlog is not bound by the window: a pending session can be put on
any day from today on and in any order. The window applies once the
session goes on the calendar.
"""
from collections import defaultdict
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Iterable, Optional
from uuid import UUID

from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.models.goal import Goal
from app.models.milestone import Milestone
from app.models.work_session import WorkSession


@dataclass(frozen=True)
class Window:
    start: date
    end: Optional[date]  # None: no end

    def bounded_by_today(self, today: date) -> "Window":
        return Window(max(self.start, today), self.end)

    def contains(self, day: date) -> bool:
        return day >= self.start and (self.end is None or day <= self.end)


def window_of(
    ws: WorkSession,
    goal: Optional[Goal],
    milestone_targets: list[tuple[UUID, date]],
    today: date,
) -> Window:
    """milestone_targets: the goal's milestones as (id, target_date), sorted by date."""
    if ws.goal_id is None or goal is None:
        return Window(today, None)

    previous: Optional[date] = None
    for m_id, target in milestone_targets:
        if m_id == ws.milestone_id:
            start = previous + timedelta(days=1) if previous else goal.start_date
            return Window(start, target).bounded_by_today(today)
        previous = target
    # After the last milestone (or no milestones at all): up to the deadline.
    start = previous + timedelta(days=1) if previous else goal.start_date
    return Window(start, goal.deadline).bounded_by_today(today)


async def milestone_targets_by_goal(
    session: AsyncSession, goal_ids: Iterable[UUID]
) -> dict[UUID, list[tuple[UUID, date]]]:
    ids = {g for g in goal_ids if g is not None}
    targets: dict[UUID, list[tuple[UUID, date]]] = defaultdict(list)
    if not ids:
        return targets
    rows = (
        await session.exec(
            select(Milestone)
            .where(Milestone.goal_id.in_(ids))
            .order_by(Milestone.target_date)
        )
    ).all()
    for m in rows:
        targets[m.goal_id].append((m.id, m.target_date))
    return targets


async def load_window(session: AsyncSession, ws: WorkSession, today: date) -> Window:
    goal = await session.get(Goal, ws.goal_id) if ws.goal_id else None
    targets = await milestone_targets_by_goal(session, [ws.goal_id])
    return window_of(ws, goal, targets.get(ws.goal_id, []), today)

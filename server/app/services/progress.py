"""
Progress the user can see: hours per day on the home page and a goal's own
page. Only confirmed minutes count as done; booked minutes that are not
confirmed show as planned.
"""
from collections import defaultdict
from datetime import date, timedelta
from typing import Optional
from uuid import UUID

from fastapi import HTTPException, status
from sqlmodel import select, func
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.security import AuthContext
from app.models.goal import Goal
from app.models.milestone import Milestone
from app.models.work_session import WorkSession
from app.schemas.progress import (
    DayProgress, ProgressPublic, GoalDetail, GoalMilestoneProgress, GoalSessionPublic,
)
from app.schemas.work_session import WorkSessionStatus

MAX_RANGE_DAYS = 366


def _slot_minutes(ws: WorkSession) -> int:
    if ws.start_time is None or ws.end_time is None:
        return 0
    return int((ws.end_time - ws.start_time).total_seconds() // 60)


async def refresh_goal_success_rate(session: AsyncSession, goal_id: UUID) -> None:
    """success_rate = confirmed minutes / (sessions x minimum duration), capped at 100."""
    goal = await session.get(Goal, goal_id)
    if goal is None:
        return
    count, confirmed = (
        await session.exec(
            select(
                func.count(WorkSession.id),
                func.coalesce(func.sum(WorkSession.confirmed_minutes), 0),
            ).where(WorkSession.goal_id == goal_id)
        )
    ).one()
    planned = count * goal.min_session_duration
    goal.success_rate = round(min(100.0, 100.0 * confirmed / planned), 1) if planned else 0.0


def _require_user(auth_context: Optional[AuthContext]) -> None:
    if not auth_context:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not logged in"
        )


class ProgressService:

    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_progress(
        self,
        start: date,
        end: date,
        auth_context: Optional[AuthContext]
    ) -> ProgressPublic:
        _require_user(auth_context)
        if end < start:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="end must be after start")
        if (end - start).days >= MAX_RANGE_DAYS:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="range too long")

        rows = (
            await self.session.exec(
                select(WorkSession).where(
                    WorkSession.user_id == auth_context.user.id,
                    WorkSession.scheduled_date >= start,
                    WorkSession.scheduled_date <= end,
                    WorkSession.status.in_([WorkSessionStatus.scheduled, WorkSessionStatus.completed]),
                    WorkSession.start_time != None,
                )
            )
        ).all()

        confirmed: dict[date, int] = defaultdict(int)
        planned: dict[date, int] = defaultdict(int)
        sessions_confirmed = sessions_skipped = 0
        for ws in rows:
            if ws.confirmed_minutes is not None:
                confirmed[ws.scheduled_date] += ws.confirmed_minutes
                if ws.confirmed_minutes > 0:
                    sessions_confirmed += 1
                else:
                    sessions_skipped += 1
            else:
                planned[ws.scheduled_date] += _slot_minutes(ws)

        days = []
        day = start
        while day <= end:
            days.append(DayProgress(date=day, confirmed_minutes=confirmed[day], planned_minutes=planned[day]))
            day += timedelta(days=1)
        return ProgressPublic(
            start=start,
            end=end,
            days=days,
            confirmed_minutes=sum(confirmed.values()),
            planned_minutes=sum(planned.values()),
            sessions_confirmed=sessions_confirmed,
            sessions_skipped=sessions_skipped,
        )

    async def get_goal_detail(
        self,
        goal_id: UUID,
        auth_context: Optional[AuthContext]
    ) -> GoalDetail:
        _require_user(auth_context)
        goal = await self.session.get(Goal, goal_id)
        if goal is None or goal.user_id != auth_context.user.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="goal not found")

        milestones = (
            await self.session.exec(
                select(Milestone).where(Milestone.goal_id == goal.id).order_by(Milestone.target_date)
            )
        ).all()
        sessions = (
            await self.session.exec(
                select(WorkSession)
                .where(WorkSession.goal_id == goal.id)
                .order_by(WorkSession.scheduled_date, WorkSession.start_time)
            )
        ).all()

        minimum = goal.min_session_duration
        per_milestone: dict[Optional[UUID], dict[str, int]] = defaultdict(
            lambda: {"total": 0, "done": 0, "confirmed": 0}
        )
        for ws in sessions:
            stats = per_milestone[ws.milestone_id]
            stats["total"] += 1
            if ws.confirmed_minutes:
                stats["done"] += 1
                stats["confirmed"] += ws.confirmed_minutes

        today = date.today()
        focus = next((m for m in milestones if m.target_date >= today), None)

        return GoalDetail(
            id=str(goal.id),
            description=goal.description,
            start_date=goal.start_date,
            deadline=goal.deadline,
            status=goal.status,
            frequency=goal.frequency,
            frequency_value=goal.frequency_value,
            min_session_duration=minimum,
            success_rate=goal.success_rate or 0.0,
            sessions_total=len(sessions),
            sessions_done=sum(1 for ws in sessions if ws.confirmed_minutes),
            confirmed_minutes=sum(ws.confirmed_minutes or 0 for ws in sessions),
            planned_minutes=len(sessions) * minimum,
            focus_milestone_id=str(focus.id) if focus else None,
            milestones=[
                GoalMilestoneProgress(
                    id=str(m.id),
                    description=m.description,
                    target_date=m.target_date,
                    sessions_total=per_milestone[m.id]["total"],
                    sessions_done=per_milestone[m.id]["done"],
                    confirmed_minutes=per_milestone[m.id]["confirmed"],
                    planned_minutes=per_milestone[m.id]["total"] * minimum,
                )
                for m in milestones
            ],
            sessions=[
                GoalSessionPublic(
                    id=str(ws.id),
                    date=ws.scheduled_date,
                    milestone_id=str(ws.milestone_id) if ws.milestone_id else None,
                    status=ws.status,
                    start_time=ws.start_time,
                    end_time=ws.end_time,
                    confirmed_minutes=ws.confirmed_minutes,
                )
                for ws in sessions
            ],
        )

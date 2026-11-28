from typing import Optional
from collections import defaultdict
from uuid import UUID
from fastapi import status, HTTPException
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, func, delete
from app.schemas.goal import UserGoal, GoalFrequency, UserGoalPublic, UserMilestonePublic, GoalStatus, GoalResponse, GoalPublic, GoalItem
from app.schemas.work_session import UserWorkSession
from app.core.security import AuthContext
from app.models.goal import Goal
from app.models.milestone import Milestone
from app.models.user import User
from app.schemas.work_session import WorkSessionStatus
from app.models.work_session import WorkSession
from datetime import date, timedelta

class GoalService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def add_goal(
        self,
        data: UserGoal,
        auth_context: Optional[AuthContext]
    ) -> UserGoalPublic:
        """
        Pre:
            All these data validations are done at the pydantic level
            * data.description is not empty
            * data.start_date is today or in the future
            * data.deadline >= data.start_date
            * data.min_session_duration > 0
            * data.milestones is sorted by target_date or empty
            * data.list_dates is sorted or empty
            * if data.frequency != GoalFrequency.irregular 
            data.list_dates can't be empty
            * if data.frequency == GoalFrequency.n_days
            data.frequency_value can't be None
        """
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )
        if data.start_date == date.today():
            goal_status =  GoalStatus.active
        else:
            goal_status = GoalStatus.future
        goal = Goal(
            user_id=auth_context.user.id,
            description=data.description,
            start_date=data.start_date,
            deadline=data.deadline,
            frequency=data.frequency,
            frequency_value=data.frequency_value,
            min_session_duration=data.min_session_duration,
            status=goal_status
        )
        self.session.add(goal)
        await self.session.flush()
        milestones = []
        for milestone in data.milestones:
            m = Milestone(
                goal_id=goal.id,
                description=milestone.description,
                target_date=milestone.target_date
            )
            self.session.add(m)
            await self.session.flush()
            milestones.append(
                UserMilestonePublic(
                    id=str(m.id),
                    goal_id=str(goal.id),
                    description=m.description,
                    target_date=m.target_date
                )
            )
            
        step = {
            "daily": 1,
            "weekly": 7,
            "monthly": 30,
            "n_days": data.frequency_value, 
        }
        if data.frequency == GoalFrequency.irregular:
            work_days = data.list_dates
        else:
            work_days = self._get_work_days(step=step[data.frequency.value], goal=goal)

        work_sessions = []
        cur = 0
        for day in work_days:
            while cur < len(milestones) and day > milestones[cur].target_date:
                cur += 1

            ws = WorkSession(
                goal_id=goal.id,
                milestone_id=UUID(milestones[cur].id) if cur < len(milestones) else None,
                user_id=auth_context.user.id,
                scheduled_date=day,
                status=WorkSessionStatus.pending
            )
            self.session.add(ws)
            await self.session.flush()
            work_sessions.append(
                UserWorkSession(
                    id=str(ws.id),
                    goal_id=str(goal.id),
                    milestone_id=milestones[cur].id if cur < len(milestones) else None,
                    scheduled_date=day,
                    description=milestones[cur].description if cur < len(milestones) else goal.description,
                    detail=ws.detail,
                    min_duration=goal.min_session_duration,
                    status=ws.status,
                    success_rate=ws.success_rate,
                    start_time=ws.start_time,
                    end_time=ws.end_time
                )
            )
        return UserGoalPublic(
            id=str(goal.id),
            description=goal.description,
            start_date=goal.start_date,
            deadline=goal.deadline,
            milestones=milestones,
            work_sessions=work_sessions
        )

    async def delete_goal(
        self,
        goal_id: UUID,
        auth_context: Optional[AuthContext]
    ) -> None:
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )

        goal = (
            await self.session.exec(
                select(Goal).where(
                    Goal.id == goal_id,
                    Goal.user_id == auth_context.user.id,
                )
            )
        ).first()

        if not goal:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Goal not found"
            )

        # children first — FK constraints on goal_id would otherwise block deleting the goal
        await self.session.exec(
            delete(WorkSession).where(WorkSession.goal_id == goal.id)
        )
        await self.session.exec(
            delete(Milestone).where(Milestone.goal_id == goal.id)
        )
        await self.session.delete(goal)



    async def get_goals(
        self,
        page: int,
        limit: int,
        auth_context: Optional[AuthContext],
    ) -> GoalPublic:
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in",
            )

        status_filter = [GoalStatus.active, GoalStatus.future]

        total = (
            await self.session.exec(
                select(func.count(Goal.id)).where(
                    Goal.user_id == auth_context.user.id,
                    Goal.status.in_(status_filter),
                )
            )
        ).one()

        offset = (page - 1) * limit
        if total <= offset:
            return GoalPublic(page=page, limit=limit, total=total, data=[])

        rows = await self._fetch_goal_rows(auth_context.user.id, status_filter, offset, limit)
        data = [self._row_to_goal_item(r) for r in rows]

        return GoalPublic(page=page, limit=limit, total=total, data=data)


    async def _fetch_goal_rows(self, user_id, status_filter, offset: int, limit: int):
        """Fetch goals joined with each goal's next upcoming milestone (if any)."""
        next_milestone = (
            select(
                Milestone.description.label("m_description"),
                Milestone.target_date.label("m_target_date"),
                Milestone.goal_id.label("m_goal_id"),
                func.row_number()
                .over(partition_by=Milestone.goal_id, order_by=Milestone.target_date)
                .label("rnk"),
            )
            .where(Milestone.target_date > func.current_date())
            .subquery()
        )

        stmt = (
            select(
                Goal.id.label("g_id"),
                Goal.description.label("g_description"),
                Goal.start_date.label("g_start_date"),
                Goal.deadline.label("g_deadline"),
                Goal.status.label("g_status"),
                Goal.success_rate.label("g_success_rate"),
                next_milestone.c.m_description,
                next_milestone.c.m_target_date,
            )
            .outerjoin(
                next_milestone,
                (Goal.id == next_milestone.c.m_goal_id) & (next_milestone.c.rnk == 1),
            )
            .where(
                Goal.user_id == user_id,
                Goal.status.in_(status_filter),
            )
            .order_by(Goal.deadline, next_milestone.c.m_target_date)
            .offset(offset)
            .limit(limit)
        )
        return (await self.session.exec(stmt)).all()


    @staticmethod
    def _row_to_goal_item(row) -> GoalItem:
        """Build a GoalItem, preferring the next milestone's description/date
        over the goal's own, when one exists."""
        m = row._mapping
        has_milestone = m.get("m_description") is not None

        return GoalItem(
            id=str(m["g_id"]),
            description=m["m_description"] if has_milestone else m["g_description"],
            start_date=m["g_start_date"],
            deadline=m["m_target_date"] if has_milestone else m["g_deadline"],
            status=m["g_status"],
            success_rate=m["g_success_rate"],
        )

    async def get_goal(
        self,
        page: int,
        limit: int,
        auth_context: Optional[AuthContext]
    ) -> GoalResponse:
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )
        status_filter = [GoalStatus.active, GoalStatus.future]
        total = (
            await self.session.exec(
                select(func.count(Goal.id))
                .where(
                    Goal.user_id == auth_context.user.id,
                    Goal.status.in_(status_filter),
                )
            )
        ).one()

        offset = (page - 1) * limit
        if total <= offset:
            return GoalResponse(
                page=page,
                limit=limit,
                total=total,
                data=[]
            )

        goals = (
            await self.session.exec(
                    select(Goal)
                    .where(
                        Goal.user_id == auth_context.user.id,
                        Goal.status.in_(status_filter),
                    )
                    .order_by(goal.created_at)
                    .offset(offset)
                    .limit(limit)
            )
        ).all()

        goal_ids = {goal.id for goal in goals}     
        milestones = (
            await self.session.exec(
                select(Milestone)
                .where(Milestone.goal_id.in_(goal_ids))
                .order_by(Milestone.target_date)
            )
        ).all()

        work_sessions = (
            await self.session.exec(
                select(WorkSession)
                .where(WorkSession.goal_id.in_(goal_ids))
                .order_by(WorkSession.Schedule_date)
            )
        ).all()

        map_milestones: dict[str, Milestone] = {str(mstone.id):mstone for mstone in milestones}

        milestones_by_goal: dict[str, list[Milestone]] = defaultdict(list)
        for m in milestones:
            milestones_by_goal[str(m.goal_id)].append(m)

        work_sessions_by_goal: dict[str, list[WorkSession]] = defaultdict(list)
        for ws in work_sessions:
            work_sessions_by_goal[str(ws.goal_id)].append(ws)

        data: list[UserGoalPublic] = []
        for goal in goals:
            data.append(
                UserGoalPublic(
                    id=str(goal.id),
                    description=goal.description,
                    start_time=goal.start_time,
                    deadline=goal.deadline,
                    milestones=[
                        UserMilestonePublic(
                            id=str(mstone.id),
                            goal_id=str(mstone.goal_id),
                            description=mstone.description,
                            target_date=mstone.target_date
                        )
                        for mstone in milestones_by_goal[str(goal.id)]
                        if mstone.goal_id == goal.id
                    ],
                    work_sessions=[
                        UserWorkSession(
                            id=str(ws.id),
                            goal_id=str(ws.goal_id),
                            milestone_id=str(ws.milestone_id),
                            scheduled_date=ws.scheduled_date,
                            description=(
                                map_milestones[str(ws.milestone_id)].description
                                if ws.milestone_id else goal.description
                            ),
                            min_duration=goal.min_duration,
                            status=ws.status,
                            success_rate=ws.success_rate,
                            start_time=ws.start_time,
                            end_time=ws.end_time
                        )
                        for ws in work_sessions_by_goal[str(goal.id)]
                        if ws.goal_id == goal.id
                    ]
                )
            )
        return GoalResponse(
            page=page,
            limit=limit,
            total=total,
            data=data
        )

    def _get_work_days(
        self,
        step: int,
        goal: Goal,
    ) -> list[date]: 
        work_days = []
        current_date = goal.start_date

        while current_date <= goal.deadline:
            work_days.append(current_date)
            current_date += timedelta(days=step)

        return work_days

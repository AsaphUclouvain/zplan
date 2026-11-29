from collections import defaultdict
from typing import Optional
from datetime import timedelta, date
from uuid import UUID
from fastapi import status, HTTPException
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, func, and_
from app.core.security import AuthContext
from app.core.time_config import utc_now
from app.models.work_session import WorkSession
from app.models.goal import Goal
from app.models.milestone import Milestone
from app.schemas.work_session import WorkSessionStatus
from app.schemas.schedule import UserScheduleSlot, UserScheduleSlotPublic, WorkSessionPublic, DayWindow, WorkSessionBatch, UserScheduleSlotBatch
from app.schemas.goal import GoalStatus
from app.services.session_events import build_session_events, cancel_session_events

class ScheduleService:

    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_day_work_sessions(
        self,
        data: DayWindow,
        auth_context: Optional[AuthContext]
    ) -> list[WorkSessionBatch]:
        def idict():
            return {"last_order_index": 0, "work_sessions": []}
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )
        
        result = (
            await self.session.exec(
                select(WorkSession, Goal, Milestone)
                .join(Goal, and_(Goal.id == WorkSession.goal_id, Goal.status.in_([GoalStatus.active, GoalStatus.future])), isouter=True)
                .join(Milestone, Milestone.id == WorkSession.milestone_id, isouter=True)
                .where(
                    WorkSession.user_id == auth_context.user.id,
                    WorkSession.scheduled_date.in_(data.dates),
                    WorkSession.status == WorkSessionStatus.pending,
                    WorkSession.start_time == None,
                    WorkSession.end_time == None
                )
            )
        ).all()
        grouped_by_date = defaultdict(idict)
        for (ws, g, m) in result:
            grouped_by_date[ws.scheduled_date]["work_sessions"].append(
                WorkSessionPublic(
                    id=str(ws.id),
                    date=ws.scheduled_date,
                    description=m.description if m else g.description,
                    min_duration=g.min_session_duration,
                    order=grouped_by_date[ws.scheduled_date]["last_order_index"],
                    detail=ws.detail
                )
            )
            grouped_by_date[ws.scheduled_date]["last_order_index"] += 1

        response_data = []
        for day in grouped_by_date:
            response_data.append(
                WorkSessionBatch(
                    last_order_index=grouped_by_date[day]["last_order_index"],
                    work_sessions=grouped_by_date[day]["work_sessions"]
                )
            )
        return response_data

    async def update_day_work_session(
        self,
        ws_id: UUID,
        new_ws_date: date,
        auth_context: Optional[AuthContext]
    ) -> None:
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )

        # Only the user's own sessions: someone else's looks the same as a
        # missing one, so the answer does not reveal that it exists.
        ws = (
            await self.session.exec(
                select(WorkSession).where(
                    WorkSession.id == ws_id,
                    WorkSession.user_id == auth_context.user.id,
                )
            )
        ).first()

        if not ws:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="work session not found"
            )

        if new_ws_date > ws.scheduled_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="forecasting not allowed"
            )

        if new_ws_date < date.today():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="the new date must be today or in the future"
            )

        total_day_duration = (
            await self.session.exec(
                select(func.coalesce(func.sum(Goal.min_session_duration), 0))
                .select_from(WorkSession)
                .join(
                    Goal, 
                    and_(
                        Goal.id == WorkSession.goal_id,
                        Goal.status.in_([GoalStatus.active, GoalStatus.future])
                    ), 
                    isouter=True
                )
                .where(
                    WorkSession.user_id == auth_context.user.id,
                    WorkSession.scheduled_date == new_ws_date,
                    WorkSession.status == WorkSessionStatus.pending, 
                )
            )
        ).first()
        if total_day_duration >= 1440:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Day Full"
            )

        ws.scheduled_date = new_ws_date


    async def get_day_slots(
        self,
        data: DayWindow,
        auth_context: Optional[AuthContext]
    ) -> list[UserScheduleSlotBatch]:
        def idict():
            return {"last_order_index": 0, "scheduled_slots": []}
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )
        
        result = (
            await self.session.exec(
                select(WorkSession, Goal, Milestone)
                .join(Goal, and_(Goal.id == WorkSession.goal_id, Goal.status.in_([GoalStatus.active, GoalStatus.future])), isouter=True)
                .join(Milestone, Milestone.id == WorkSession.milestone_id, isouter=True)
                .where(
                    WorkSession.user_id == auth_context.user.id,
                    WorkSession.scheduled_date.in_(data.dates),
                    WorkSession.status == WorkSessionStatus.scheduled,
                    WorkSession.start_time != None,
                    WorkSession.end_time != None
                )
            )
        ).all()
        grouped_by_date = defaultdict(idict)
        for (ws, g, m) in result:
            grouped_by_date[ws.scheduled_date]["scheduled_slots"].append(
                UserScheduleSlotPublic(
                    id=str(ws.id),
                    day=ws.scheduled_date,
                    start_time=ws.start_time,
                    end_time=ws.end_time,
                    description=(
                        m.description
                        if m
                        else g.description
                    ),
                    detail=ws.detail
                )
            )
            grouped_by_date[ws.scheduled_date]["last_order_index"] += 1

        response_data = []
        for day in grouped_by_date:
            response_data.append(
                UserScheduleSlotBatch(
                    last_order_index=grouped_by_date[day]["last_order_index"],
                    scheduled_slots=grouped_by_date[day]["scheduled_slots"]
                )
            )
        return response_data

    async def book_slot(
        self,
        data: UserScheduleSlot,
        auth_context: Optional[AuthContext]
    ) -> UserScheduleSlotPublic:
        """
        Pre:
            Pydantic validations:
            * data.end_time > data.start_time
            * data.day >= data.today()
            * data.end_time - data.start_time <= 24 hours
            * data.start_date.date() == data.day
            * data.end_date.date() >= data.day (slot booked beetween two days)

            L’utilisateur saisit une date/heure dans son fuseau horaire local.
            Le client convertit cette valeur en UTC avant de l’envoyer.
            La requête est envoyée au backend.
            Le backend valide le payload avec Pydantic.
            Si la validation passe, le router ou le service traite les données.
        """
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )

        # Lock the row: a second booking of the same session waits here,
        # then sees it scheduled, instead of creating its events twice.
        work_session = (
            await self.session.exec(
                select(WorkSession).where(WorkSession.id == data.id).with_for_update()
            )
        ).first()

        if not work_session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="session not found"
            )

        if work_session.user_id != auth_context.user.id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid user for this work session"
            )

        if work_session.scheduled_date < date.today():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Forecasting past sessions is not allowed"
            )

        # you can only book in advance, not forcasting
        if work_session.scheduled_date < data.day:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Forecasting future sessions is not allowed"
            )

        if work_session.status != WorkSessionStatus.pending:
            print(work_session.status)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Slot already scheduled"
            )

        goal_session = (
            await self.session.exec(
                select(Goal).where(Goal.id == work_session.goal_id)
            )
        ).first()

        if data.end_time - data.start_time < timedelta(minutes=goal_session.min_session_duration):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Slot too short"
            )

        if await self._slot_overlap(work_session, data):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Slot already reserved"
            )

        work_session.status = WorkSessionStatus.scheduled 
        work_session.start_time = data.start_time
        work_session.end_time = data.end_time
        work_session.detail = data.detail
        await self.session.flush()

        milestone_session = (
            await self.session.exec(
                select(Milestone).where(Milestone.id == work_session.milestone_id)
            )
        ).first()

        # Create events for each step and chekin
        self.session.add_all(
            build_session_events(
                work_session,
                milestone_session.description if milestone_session else goal_session.description
            )
        )

        return UserScheduleSlotPublic(
            id=str(data.id),
            day=data.day,
            start_time=data.start_time,
            end_time=data.end_time,
            description=(
                milestone_session.description
                if milestone_session
                else goal_session.description
            ),
            detail=data.detail
        )

    async def delete_slot(
        self,
        work_session_id: UUID,
        auth_context: Optional[AuthContext]
    ) -> None:
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )

        work_session = (
            await self.session.exec(
                select(WorkSession).where(WorkSession.id == work_session_id)
            )
        ).first()

        if not work_session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="session not found"
            )

        if work_session.user_id != auth_context.user.id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid user for this work session"
            )

        if work_session.scheduled_date < date.today():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Forecasting past sessions is not allowed"
            )

        if work_session.status != WorkSessionStatus.scheduled:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Slot is locked"
            )

        await cancel_session_events(self.session, work_session.id)
        work_session.start_time = None
        work_session.end_time = None
        work_session.detail = None
        work_session.status = WorkSessionStatus.pending


    async def _slot_overlap(
        self,
        work_session: WorkSession,
        data: UserScheduleSlot
    ) -> bool:
        work_sessions = (
            await self.session.exec(
                select(WorkSession)
                .where(
                    WorkSession.goal_id == work_session.goal_id,
                    WorkSession.id != work_session.id,
                    WorkSession.start_time != None,
                    WorkSession.end_time != None,
                    func.date(WorkSession.start_time) == data.day
                )
            )
        ).all()
        for ws in work_sessions:
            if not (ws.start_time >= data.end_time or ws.end_time <= data.start_time):
                return True
        return False
from collections import defaultdict
from typing import Optional
from datetime import timedelta, date
from uuid import UUID
from fastapi import status, HTTPException
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, delete, func, and_, or_
from app.core.security import AuthContext
from app.core.time_config import utc_now
from app.models.work_session import WorkSession
from app.models.goal import Goal
from app.models.milestone import Milestone
from app.models.event import Event
from app.models.notification import Notification
from app.schemas.work_session import WorkSessionStatus
from app.schemas.schedule import SlotTimes, UserScheduleSlot, UserScheduleSlotMove, UserScheduleSlotPublic, WorkSessionCreate, WorkSessionPublic, DayWindow, WorkSessionBatch, UserScheduleSlotBatch
from app.schemas.goal import GoalStatus
from app.services.session_events import build_session_events, cancel_session_events

def _session_info(
    ws: WorkSession,
    goal: Optional[Goal],
    milestone: Optional[Milestone]
) -> tuple[str, Optional[str], int]:
    """
    (title, description, min_duration) of a work session. A standalone one
    carries its own; a goal one shows its milestone, else its goal.
    """
    if ws.goal_id is None:
        return ws.title, ws.description, ws.min_duration
    return (milestone or goal).description, None, goal.min_session_duration

class ScheduleService:

    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_backlog(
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
                    WorkSession.end_time == None,
                    # standalone, or its goal is still active or future
                    or_(WorkSession.goal_id == None, Goal.id != None)
                )
            )
        ).all()
        grouped_by_date = defaultdict(idict)
        for (ws, g, m) in result:
            title, description, min_duration = _session_info(ws, g, m)
            grouped_by_date[ws.scheduled_date]["work_sessions"].append(
                WorkSessionPublic(
                    id=str(ws.id),
                    date=ws.scheduled_date,
                    title=title,
                    description=description,
                    min_duration=min_duration,
                    standalone=ws.goal_id is None,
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

    async def move_backlog_work_session(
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

        ws = (
            await self.session.exec(
                select(WorkSession).where(WorkSession.id == ws_id)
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
                select(func.coalesce(func.sum(func.coalesce(WorkSession.min_duration, Goal.min_session_duration)), 0))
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
                    WorkSession.end_time != None,
                    or_(WorkSession.goal_id == None, Goal.id != None)
                )
            )
        ).all()
        grouped_by_date = defaultdict(idict)
        for (ws, g, m) in result:
            title, description, _ = _session_info(ws, g, m)
            grouped_by_date[ws.scheduled_date]["scheduled_slots"].append(
                UserScheduleSlotPublic(
                    id=str(ws.id),
                    day=ws.scheduled_date,
                    start_time=ws.start_time,
                    end_time=ws.end_time,
                    title=title,
                    description=description,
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

        title, description, min_duration = await self._load_session_info(work_session)

        if data.end_time - data.start_time < timedelta(minutes=min_duration):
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

        # Create events for each step and chekin
        self.session.add_all(build_session_events(work_session, title))

        return UserScheduleSlotPublic(
            id=str(data.id),
            day=data.day,
            start_time=data.start_time,
            end_time=data.end_time,
            title=title,
            description=description,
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

    async def move_slot(
        self,
        data: UserScheduleSlotMove,
        auth_context: Optional[AuthContext]
    ) -> UserScheduleSlotPublic:
        """
        Move or resize a booked slot. Its reminders are rebuilt for the new
        times, so nothing fires at the old ones.
        """
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )

        # Same lock as booking: two moves of one slot run one after the other.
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

        if work_session.status != WorkSessionStatus.scheduled:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Slot is locked"
            )

        if work_session.scheduled_date < date.today():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Forecasting past sessions is not allowed"
            )

        if work_session.scheduled_date < data.day:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Forecasting future sessions is not allowed"
            )

        # A slot that already started may still get a later end, but nothing
        # can be moved into the past.
        now = utc_now()
        if data.end_time <= now or (
            data.start_time != work_session.start_time and data.start_time < now
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Slot must be in the future"
            )

        title, description, min_duration = await self._load_session_info(work_session)

        if data.end_time - data.start_time < timedelta(minutes=min_duration):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Slot too short"
            )

        if await self._slot_overlap(work_session, data):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Slot already reserved"
            )

        await cancel_session_events(self.session, work_session.id)
        work_session.start_time = data.start_time
        work_session.end_time = data.end_time
        await self.session.flush()

        self.session.add_all(build_session_events(work_session, title))

        return UserScheduleSlotPublic(
            id=str(work_session.id),
            day=data.day,
            start_time=data.start_time,
            end_time=data.end_time,
            title=title,
            description=description,
            detail=work_session.detail
        )

    async def _load_session_info(self, ws: WorkSession) -> tuple[str, Optional[str], int]:
        goal = await self.session.get(Goal, ws.goal_id) if ws.goal_id else None
        milestone = await self.session.get(Milestone, ws.milestone_id) if ws.milestone_id else None
        return _session_info(ws, goal, milestone)

    async def create_work_session(
        self,
        data: WorkSessionCreate,
        auth_context: Optional[AuthContext]
    ) -> WorkSessionPublic:
        """Add a standalone session, with no goal behind it, to the backlog."""
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )

        work_session = WorkSession(
            user_id=auth_context.user.id,
            scheduled_date=data.date,
            title=data.title,
            description=data.description,
            min_duration=data.min_duration,
            status=WorkSessionStatus.pending
        )
        self.session.add(work_session)
        await self.session.flush()

        order = (
            await self.session.exec(
                select(func.count())
                .select_from(WorkSession)
                .where(
                    WorkSession.user_id == auth_context.user.id,
                    WorkSession.scheduled_date == data.date,
                    WorkSession.status == WorkSessionStatus.pending
                )
            )
        ).one() - 1

        return WorkSessionPublic(
            id=str(work_session.id),
            date=work_session.scheduled_date,
            title=work_session.title,
            description=work_session.description,
            min_duration=work_session.min_duration,
            standalone=True,
            order=order,
            detail=None
        )

    async def delete_work_session(
        self,
        work_session_id: UUID,
        auth_context: Optional[AuthContext]
    ) -> None:
        """
        Delete a standalone session that is still in the backlog. Goal
        sessions come from their goal's plan, so they can't be deleted here.
        """
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )

        work_session = await self.session.get(WorkSession, work_session_id)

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

        if work_session.goal_id is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Goal sessions can't be deleted"
            )

        if work_session.status != WorkSessionStatus.pending:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cancel the booked slot first"
            )

        # A session booked and cancelled before keeps its old reminders, and
        # those may have notifications. They go with it; the dispatcher drops
        # ids still in Redis whose event row is gone.
        event_ids = select(Event.id).where(Event.ws_id == work_session.id)
        await self.session.exec(delete(Notification).where(Notification.event_id.in_(event_ids)))
        await self.session.exec(delete(Event).where(Event.ws_id == work_session.id))
        await self.session.delete(work_session)

    async def _slot_overlap(
        self,
        work_session: WorkSession,
        data: SlotTimes
    ) -> bool:
        work_sessions = (
            await self.session.exec(
                select(WorkSession)
                .where(
                    # one person can't be in two sessions at once, whatever the goal
                    WorkSession.user_id == work_session.user_id,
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

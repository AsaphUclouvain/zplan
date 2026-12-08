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
from app.models.task_item import TaskStep, TaskResource
from app.models.goal import Goal
from app.models.milestone import Milestone
from app.models.event import Event
from app.models.notification import Notification
from app.schemas.work_session import WorkSessionStatus
from app.schemas.schedule import SlotTimes, UserScheduleSlot, UserScheduleSlotMove, UserScheduleSlotPublic, WorkSessionCreate, WorkSessionPublic, DayWindow, WorkSessionBatch, UserScheduleSlotBatch, SessionConfirm, SessionToConfirm
from app.schemas.goal import GoalStatus
from app.services.session_events import build_session_events, cancel_session_events
from app.services.session_window import Window, window_of, load_window, milestone_targets_by_goal
from app.services.progress import refresh_goal_success_rate

# How long after its end a session can still be confirmed. Past that, it
# stays unconfirmed and counts as planned time only.
CONFIRM_WINDOW = timedelta(days=7)


def _not_in_window(window: Window) -> HTTPException:
    end = window.end.isoformat() if window.end else "no end"
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"Outside the session's window ({window.start.isoformat()} to {end})"
    )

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
                # The user's own order first; sessions never placed come last.
                .order_by(
                    WorkSession.scheduled_date,
                    WorkSession.backlog_position.asc().nulls_last(),
                    Goal.deadline.asc().nulls_last(),
                    WorkSession.id,
                )
            )
        ).all()
        today = date.today()
        targets = await milestone_targets_by_goal(self.session, [ws.goal_id for (ws, _, _) in result])
        grouped_by_date = defaultdict(idict)
        for (ws, g, m) in result:
            title, description, min_duration = _session_info(ws, g, m)
            window = window_of(ws, g, targets.get(ws.goal_id, []), today)
            grouped_by_date[ws.scheduled_date]["work_sessions"].append(
                WorkSessionPublic(
                    id=str(ws.id),
                    date=ws.scheduled_date,
                    title=title,
                    description=description,
                    min_duration=min_duration,
                    standalone=ws.goal_id is None,
                    order=grouped_by_date[ws.scheduled_date]["last_order_index"],
                    detail=ws.detail,
                    goal_id=str(ws.goal_id) if ws.goal_id else None,
                    window_start=window.start,
                    window_end=window.end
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
        auth_context: Optional[AuthContext],
        order: Optional[int] = None
    ) -> None:
        """
        Put a pending session on any day from today on, earlier or later, at
        `order` among that day's pending sessions (last when None). The
        backlog is free: the session's window only applies on the calendar.
        """
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )

        ws = (
            await self.session.exec(
                select(WorkSession).where(WorkSession.id == ws_id).with_for_update()
            )
        ).first()

        # Someone else's session reads as missing.
        if not ws or ws.user_id != auth_context.user.id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="work session not found"
            )

        if ws.status != WorkSessionStatus.pending:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only sessions in the backlog can move here"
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
                    WorkSession.id != ws.id,
                )
            )
        ).first()
        if new_ws_date != ws.scheduled_date and total_day_duration >= 1440:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Day Full"
            )

        # The day's other pending sessions in the order the backlog shows
        # them, then this one inserted at its place, and all renumbered.
        others = (
            await self.session.exec(
                select(WorkSession)
                .join(Goal, Goal.id == WorkSession.goal_id, isouter=True)
                .where(
                    WorkSession.user_id == auth_context.user.id,
                    WorkSession.scheduled_date == new_ws_date,
                    WorkSession.status == WorkSessionStatus.pending,
                    WorkSession.id != ws.id,
                )
                .order_by(
                    WorkSession.backlog_position.asc().nulls_last(),
                    Goal.deadline.asc().nulls_last(),
                    WorkSession.id,
                )
            )
        ).all()
        place = len(others) if order is None else min(order, len(others))
        others.insert(place, ws)
        for position, item in enumerate(others):
            item.backlog_position = position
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
                    # confirmed sessions stay on the calendar, read only
                    WorkSession.status.in_([WorkSessionStatus.scheduled, WorkSessionStatus.completed]),
                    WorkSession.start_time != None,
                    WorkSession.end_time != None,
                    or_(WorkSession.goal_id == None, Goal.id != None)
                )
            )
        ).all()
        today = date.today()
        targets = await milestone_targets_by_goal(self.session, [ws.goal_id for (ws, _, _) in result])
        grouped_by_date = defaultdict(idict)
        for (ws, g, m) in result:
            title, description, _ = _session_info(ws, g, m)
            window = window_of(ws, g, targets.get(ws.goal_id, []), today)
            grouped_by_date[ws.scheduled_date]["scheduled_slots"].append(
                self._slot_public(ws, title, description, window)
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

        if work_session.status != WorkSessionStatus.pending:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Slot already scheduled"
            )

        # The slot goes on a day of the session's window, wherever the
        # session sits in the backlog.
        window = await load_window(self.session, work_session, date.today())
        if not window.contains(data.day):
            raise _not_in_window(window)

        if data.start_time < utc_now() - timedelta(minutes=1):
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

        work_session.status = WorkSessionStatus.scheduled
        work_session.scheduled_date = data.day
        work_session.backlog_position = None
        work_session.start_time = data.start_time
        work_session.end_time = data.end_time
        work_session.detail = data.detail
        await self.session.flush()

        # Create events for each step and chekin
        self.session.add_all(build_session_events(work_session, title))

        return self._slot_public(work_session, title, description, window)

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

        # A booked slot moves only inside its window, earlier or later.
        window = await load_window(self.session, work_session, date.today())
        if not window.contains(data.day):
            raise _not_in_window(window)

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
        work_session.scheduled_date = data.day
        work_session.start_time = data.start_time
        work_session.end_time = data.end_time
        await self.session.flush()

        self.session.add_all(build_session_events(work_session, title))

        return self._slot_public(work_session, title, description, window)

    @staticmethod
    def _slot_public(
        ws: WorkSession,
        title: str,
        description: Optional[str],
        window: Window
    ) -> UserScheduleSlotPublic:
        return UserScheduleSlotPublic(
            id=str(ws.id),
            day=ws.scheduled_date,
            start_time=ws.start_time,
            end_time=ws.end_time,
            title=title,
            description=description,
            detail=ws.detail,
            standalone=ws.goal_id is None,
            goal_id=str(ws.goal_id) if ws.goal_id else None,
            window_start=window.start,
            window_end=window.end,
            confirmed_minutes=ws.confirmed_minutes
        )

    async def sessions_to_confirm(
        self,
        auth_context: Optional[AuthContext]
    ) -> list[SessionToConfirm]:
        """Booked sessions that have started and can still be confirmed, oldest first."""
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )
        now = utc_now()
        result = (
            await self.session.exec(
                select(WorkSession, Goal, Milestone)
                .join(Goal, Goal.id == WorkSession.goal_id, isouter=True)
                .join(Milestone, Milestone.id == WorkSession.milestone_id, isouter=True)
                .where(
                    WorkSession.user_id == auth_context.user.id,
                    WorkSession.status == WorkSessionStatus.scheduled,
                    WorkSession.start_time <= now,
                    WorkSession.end_time >= now - CONFIRM_WINDOW,
                )
                .order_by(WorkSession.start_time)
            )
        ).all()
        return [
            SessionToConfirm(
                id=str(ws.id),
                title=_session_info(ws, g, m)[0],
                standalone=ws.goal_id is None,
                goal_id=str(ws.goal_id) if ws.goal_id else None,
                start_time=ws.start_time,
                end_time=ws.end_time,
                planned_minutes=int((ws.end_time - ws.start_time).total_seconds() // 60),
                confirm_until=ws.end_time + CONFIRM_WINDOW,
            )
            for (ws, g, m) in result
        ]

    async def confirm_session(
        self,
        ws_id: UUID,
        data: SessionConfirm,
        auth_context: Optional[AuthContext]
    ) -> None:
        """
        Record what the user really worked. Possible from the slot's start
        (stopping early is fine) until CONFIRM_WINDOW after its end, once.
        Only confirmed minutes count as progress.
        """
        if not auth_context:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User not logged in"
            )
        ws = (
            await self.session.exec(
                select(WorkSession).where(WorkSession.id == ws_id).with_for_update()
            )
        ).first()
        if not ws or ws.user_id != auth_context.user.id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="session not found"
            )
        if ws.status != WorkSessionStatus.scheduled or ws.start_time is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only a booked session can be confirmed"
            )
        now = utc_now()
        if now < ws.start_time:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The session has not started yet"
            )
        if now > ws.end_time + CONFIRM_WINDOW:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Too late to confirm this session"
            )

        # Reminders still ahead (a check-in, the end) have nothing left to say.
        await cancel_session_events(self.session, ws.id)
        ws.confirmed_minutes = data.minutes
        ws.confirmed_at = now
        ws.status = WorkSessionStatus.completed
        await self.session.flush()
        if ws.goal_id:
            await refresh_goal_success_rate(self.session, ws.goal_id)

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

        work_session = await self.add_standalone(
            user_id=auth_context.user.id,
            title=data.title,
            description=data.description,
            day=data.date,
            min_duration=data.min_duration,
        )
        order = work_session.backlog_position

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

    async def add_standalone(
        self,
        user_id: UUID,
        title: str,
        description: Optional[str],
        day: date,
        min_duration: int,
    ) -> WorkSession:
        """A new standalone session, last of its backlog day."""
        last = (
            await self.session.exec(
                select(func.count())
                .select_from(WorkSession)
                .where(
                    WorkSession.user_id == user_id,
                    WorkSession.scheduled_date == day,
                    WorkSession.status == WorkSessionStatus.pending
                )
            )
        ).one()
        work_session = WorkSession(
            user_id=user_id,
            scheduled_date=day,
            title=title,
            description=description,
            min_duration=min_duration,
            status=WorkSessionStatus.pending,
            backlog_position=last,
        )
        self.session.add(work_session)
        await self.session.flush()
        return work_session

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
        await self.session.exec(delete(TaskStep).where(TaskStep.ws_id == work_session.id))
        await self.session.exec(delete(TaskResource).where(TaskResource.ws_id == work_session.id))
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

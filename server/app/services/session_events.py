from datetime import datetime, timedelta
from uuid import UUID

from sqlmodel import update
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import settings
from app.core.time_config import utc_now
from app.models.event import Event, EventStatus, EventType
from app.models.work_session import WorkSession


def build_session_events(work_session: WorkSession, description: str) -> list[Event]:
    """
    One reminder before the start, one at the start, one check-in every
    CHECKIN_INTERVAL minutes while the session runs, and one at the end.
    Moments that are already past are skipped.
    """
    start, end = work_session.start_time, work_session.end_time
    now = utc_now()

    def event(kind: str, event_type: EventType, title: str, due_at: datetime) -> Event:
        return Event(
            user_id=work_session.user_id,
            ws_id=work_session.id,
            title=title,
            type=event_type,
            due_at_utc=due_at,
            payload={
                "kind": kind,
                "work_session_id": str(work_session.id),
                "description": description,
                "start_time": start.isoformat(),
                "end_time": end.isoformat(),
            },
        )

    lead = settings.PRE_START_REMINDER_MINUTES
    events = [
        event("pre_start", EventType.regular, f"Starts in {lead} min: {description}", start - timedelta(minutes=lead)),
        event("start", EventType.step, f"Time to start: {description}", start),
    ]

    step = timedelta(minutes=settings.CHECKIN_INTERVAL)
    checkin = start + step
    while checkin < end:
        events.append(event("checkin", EventType.checkin, f"Check-in: still on {description}?", checkin))
        checkin += step

    events.append(event("end", EventType.step, f"Session over: {description}", end))
    return [e for e in events if e.due_at_utc > now]


async def cancel_session_events(session: AsyncSession, ws_id: UUID) -> None:
    """
    Cancel what has not fired yet. Ids already promoted to Redis stay there:
    the dispatcher reads the status and drops cancelled events.
    """
    await session.exec(
        update(Event)
        .where(
            Event.ws_id == ws_id,
            Event.status.in_([EventStatus.pending, EventStatus.promoted]),
        )
        .values(status=EventStatus.cancelled)
    )

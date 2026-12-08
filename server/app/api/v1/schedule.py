from typing import Optional
from uuid import UUID
from datetime import datetime, date
from fastapi import APIRouter, Depends, Query
from app.api.deps import get_schedule_service
from app.schemas.schedule import SessionConfirm, SessionToConfirm, WorkSessionMove, DayWindow, WorkSessionBatch, UserScheduleSlot, UserScheduleSlotMove, WorkSessionCreate, WorkSessionPublic, UserScheduleSlotPublic, UserScheduleSlotBatch
from app.services.schedule import ScheduleService
from app.core.security import AuthContext
from app.core.auth_session import resolve_active_user
from app.core.time_config import from_iso_to_date


router = APIRouter(prefix="/schedule")

@router.post("/backlog", response_model=list[WorkSessionBatch])
async def get_backlog(
    data: DayWindow,
    schedule_service: ScheduleService = Depends(get_schedule_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> list[WorkSessionBatch]:
    return await schedule_service.get_backlog(
        data=data,
        auth_context=auth_context
    )

@router.patch("/backlog", status_code=204)
async def move_backlog_work_session(
    data: WorkSessionMove,
    schedule_service: ScheduleService = Depends(get_schedule_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
):
    await schedule_service.move_backlog_work_session(
        ws_id=data.id,
        new_ws_date=data.date,
        auth_context=auth_context,
        order=data.order
    )

@router.post("/backlog/work_session", response_model=WorkSessionPublic, status_code=201)
async def create_work_session(
    data: WorkSessionCreate,
    schedule_service: ScheduleService = Depends(get_schedule_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> WorkSessionPublic:
    return await schedule_service.create_work_session(
        data=data,
        auth_context=auth_context
    )

@router.delete("/backlog/delete/{work_session_id}", status_code=204)
async def delete_work_session(
    work_session_id: UUID,
    schedule_service: ScheduleService = Depends(get_schedule_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> None:
    await schedule_service.delete_work_session(
        work_session_id=work_session_id,
        auth_context=auth_context
    )

@router.post("/slot", response_model=UserScheduleSlotPublic, status_code=201)
async def schedule_slot(
    data: UserScheduleSlot,
    schedule_service: ScheduleService = Depends(get_schedule_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> UserScheduleSlotPublic:
    return await schedule_service.book_slot(
        data=data,
        auth_context=auth_context
    )

@router.patch("/slot", response_model=UserScheduleSlotPublic)
async def move_slot(
    data: UserScheduleSlotMove,
    schedule_service: ScheduleService = Depends(get_schedule_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> UserScheduleSlotPublic:
    return await schedule_service.move_slot(
        data=data,
        auth_context=auth_context
    )

@router.post("/scheduled", response_model=list[UserScheduleSlotBatch])
async def get_day_slots(
    data: DayWindow,
    schedule_service: ScheduleService = Depends(get_schedule_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> list[UserScheduleSlotBatch]:
    return await schedule_service.get_day_slots(
        data=data,
        auth_context=auth_context
    )

@router.get("/to-confirm", response_model=list[SessionToConfirm])
async def sessions_to_confirm(
    schedule_service: ScheduleService = Depends(get_schedule_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> list[SessionToConfirm]:
    return await schedule_service.sessions_to_confirm(auth_context=auth_context)

@router.post("/slot/{work_session_id}/confirm", status_code=204)
async def confirm_session(
    work_session_id: UUID,
    data: SessionConfirm,
    schedule_service: ScheduleService = Depends(get_schedule_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> None:
    await schedule_service.confirm_session(
        ws_id=work_session_id,
        data=data,
        auth_context=auth_context
    )

@router.delete("/slot/delete/{work_session_id}", status_code=204)
async def delete_slot(
    work_session_id: UUID,
    schedule_service: ScheduleService = Depends(get_schedule_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
):
    await schedule_service.delete_slot(
        work_session_id=work_session_id,
        auth_context=auth_context
    )

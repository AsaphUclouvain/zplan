from typing import Optional
from uuid import UUID
from datetime import datetime, date
from fastapi import APIRouter, Depends, Query
from app.api.deps import get_schedule_service
from app.schemas.schedule import WorkSessionUpdate, DayWindow, WorkSessionBatch, UserScheduleSlot, UserScheduleSlotPublic, UserScheduleSlotBatch
from app.services.schedule import ScheduleService
from app.core.security import AuthContext
from app.core.auth_session import resolve_active_user
from app.core.time_config import from_iso_to_date


router = APIRouter(prefix="/schedule")

@router.post("/pending", response_model=list[WorkSessionBatch])
async def get_day_work_sessions(
    data: DayWindow,
    schedule_service: ScheduleService = Depends(get_schedule_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> list[WorkSessionBatch]:
    return await schedule_service.get_day_work_sessions(
        data=data,
        auth_context=auth_context
    )

@router.patch("/pending", status_code=204)
async def update_day_work_session(
    data: WorkSessionUpdate,
    schedule_service: ScheduleService = Depends(get_schedule_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
):
    await schedule_service.update_day_work_session(
        ws_id=data.id,
        new_ws_date=data.date,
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
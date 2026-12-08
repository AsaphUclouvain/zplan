from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query

from app.api.deps import get_progress_service
from app.core.auth_session import resolve_active_user
from app.core.security import AuthContext
from app.schemas.progress import ProgressPublic
from app.services.progress import ProgressService

router = APIRouter(prefix="/progress")


@router.get("", response_model=ProgressPublic)
async def get_progress(
    start: date = Query(...),
    end: date = Query(...),
    progress_service: ProgressService = Depends(get_progress_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user),
) -> ProgressPublic:
    return await progress_service.get_progress(start=start, end=end, auth_context=auth_context)

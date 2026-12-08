from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, Query
from app.api.deps import get_goal_service, get_progress_service
from app.schemas.progress import GoalDetail
from app.services.progress import ProgressService
from app.schemas.goal import GoalResponse, UserGoal, UserGoalPublic, GoalPublic
from app.services.goal import GoalService
from app.core.security import AuthContext
from app.core.auth_session import resolve_active_user


router = APIRouter(prefix="/goal")

@router.post("/add", response_model=UserGoalPublic, status_code=201)
async def add_goal(
    data: UserGoal,
    goal_service: GoalService = Depends(get_goal_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> UserGoalPublic:
    return await goal_service.add_goal(
        data=data,
        auth_context=auth_context
    )

@router.get("/list", response_model=GoalPublic)
async def list_goals_old(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=50),
    goal_service: GoalService = Depends(get_goal_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
):
    return await goal_service.get_goals(
        page=page,
        limit=limit,
        auth_context=auth_context
    )

@router.get("/list/old", response_model=GoalResponse)
async def list_goal_old(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=50),
    goal_service: GoalService = Depends(get_goal_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> GoalResponse:
    return await goal_service.get_goal(
        page=page,
        limit=limit,
        auth_context=auth_context
    )

# After the fixed paths (/list, /add) so they are not read as an id.
@router.get("/{goal_id}", response_model=GoalDetail)
async def get_goal_detail(
    goal_id: UUID,
    progress_service: ProgressService = Depends(get_progress_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> GoalDetail:
    return await progress_service.get_goal_detail(goal_id=goal_id, auth_context=auth_context)

@router.delete("/delete/{goal_id}", status_code=204)
async def delete_goal(
    goal_id: UUID,
    goal_service: GoalService = Depends(get_goal_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user)
) -> None:
    await goal_service.delete_goal(goal_id=goal_id, auth_context=auth_context)
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.deps import get_task_service
from app.core.auth_session import resolve_active_user
from app.core.security import AuthContext
from app.schemas.task import (
    ResourceCreate, ResourcePublic, StepCreate, StepPublic, StepUpdate,
    TaskCreate, TaskDetail, TaskUpdate,
)
from app.services.task import TaskService

router = APIRouter(prefix="/task")


@router.post("", response_model=TaskDetail, status_code=201)
async def create_task(
    data: TaskCreate,
    task_service: TaskService = Depends(get_task_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user),
) -> TaskDetail:
    return await task_service.create_task(data=data, auth_context=auth_context)


@router.get("/{task_id}", response_model=TaskDetail)
async def get_task(
    task_id: UUID,
    task_service: TaskService = Depends(get_task_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user),
) -> TaskDetail:
    return await task_service.get_task(task_id=task_id, auth_context=auth_context)


@router.patch("/{task_id}", response_model=TaskDetail)
async def update_task(
    task_id: UUID,
    data: TaskUpdate,
    task_service: TaskService = Depends(get_task_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user),
) -> TaskDetail:
    return await task_service.update_task(task_id=task_id, data=data, auth_context=auth_context)


@router.post("/{task_id}/steps", response_model=StepPublic, status_code=201)
async def add_step(
    task_id: UUID,
    data: StepCreate,
    task_service: TaskService = Depends(get_task_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user),
) -> StepPublic:
    return await task_service.add_step(task_id=task_id, data=data, auth_context=auth_context)


@router.patch("/{task_id}/steps/{step_id}", response_model=StepPublic)
async def update_step(
    task_id: UUID,
    step_id: UUID,
    data: StepUpdate,
    task_service: TaskService = Depends(get_task_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user),
) -> StepPublic:
    return await task_service.update_step(task_id=task_id, step_id=step_id, data=data, auth_context=auth_context)


@router.delete("/{task_id}/steps/{step_id}", status_code=204)
async def delete_step(
    task_id: UUID,
    step_id: UUID,
    task_service: TaskService = Depends(get_task_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user),
) -> None:
    await task_service.delete_step(task_id=task_id, step_id=step_id, auth_context=auth_context)


@router.post("/{task_id}/resources", response_model=ResourcePublic, status_code=201)
async def add_resource(
    task_id: UUID,
    data: ResourceCreate,
    task_service: TaskService = Depends(get_task_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user),
) -> ResourcePublic:
    return await task_service.add_resource(task_id=task_id, data=data, auth_context=auth_context)


@router.delete("/{task_id}/resources/{resource_id}", status_code=204)
async def delete_resource(
    task_id: UUID,
    resource_id: UUID,
    task_service: TaskService = Depends(get_task_service),
    auth_context: Optional[AuthContext] = Depends(resolve_active_user),
) -> None:
    await task_service.delete_resource(task_id=task_id, resource_id=resource_id, auth_context=auth_context)

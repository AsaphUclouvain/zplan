"""
A standalone task (a work session with no goal) on its own page: its title,
description and minimum duration, the steps the user ticks off, and the
resources they keep for it. Goal sessions are not tasks: they take their
title from their goal or milestone.
"""
from datetime import timedelta
from typing import Optional
from uuid import UUID

from fastapi import HTTPException, status
from sqlmodel import select, func
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.security import AuthContext
from app.models.task_item import TaskResource, TaskStep
from app.models.work_session import WorkSession
from app.schemas.task import (
    ResourceCreate, ResourcePublic, StepCreate, StepPublic, StepUpdate,
    TaskCreate, TaskDetail, TaskUpdate,
)
from app.schemas.work_session import WorkSessionStatus
from app.services.schedule import ScheduleService
from app.services.session_events import build_session_events, cancel_session_events

MAX_ITEMS = 50


class TaskService:

    def __init__(self, session: AsyncSession):
        self.session = session

    async def create_task(self, data: TaskCreate, auth_context: Optional[AuthContext]) -> TaskDetail:
        user_id = self._user(auth_context)
        ws = await ScheduleService(self.session).add_standalone(
            user_id=user_id,
            title=data.title,
            description=data.description,
            day=data.date,
            min_duration=data.min_duration,
        )
        for position, step in enumerate(data.steps):
            self.session.add(TaskStep(ws_id=ws.id, position=position, title=step.title))
        for position, resource in enumerate(data.resources):
            self.session.add(TaskResource(ws_id=ws.id, position=position, label=resource.label, url=resource.url))
        await self.session.flush()
        return await self._detail(ws)

    async def get_task(self, task_id: UUID, auth_context: Optional[AuthContext]) -> TaskDetail:
        ws = await self._task(task_id, auth_context)
        return await self._detail(ws)

    async def update_task(self, task_id: UUID, data: TaskUpdate, auth_context: Optional[AuthContext]) -> TaskDetail:
        ws = await self._task(task_id, auth_context, lock=True)
        fields = data.model_fields_set
        booked = ws.status == WorkSessionStatus.scheduled and ws.start_time is not None

        if "min_duration" in fields and data.min_duration is not None:
            if booked and ws.end_time - ws.start_time < timedelta(minutes=data.min_duration):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="The booked slot is shorter than that: make it longer first"
                )
            ws.min_duration = data.min_duration
        if "description" in fields:
            ws.description = (data.description or "").strip() or None
        if "title" in fields and data.title is not None and data.title != ws.title:
            ws.title = data.title
            if booked:
                # The reminders carry the title: rebuild them with the new one.
                await cancel_session_events(self.session, ws.id)
                await self.session.flush()
                self.session.add_all(build_session_events(ws, ws.title))
        await self.session.flush()
        return await self._detail(ws)

    async def add_step(self, task_id: UUID, data: StepCreate, auth_context: Optional[AuthContext]) -> StepPublic:
        ws = await self._task(task_id, auth_context)
        position = await self._next_position(TaskStep, ws.id)
        step = TaskStep(ws_id=ws.id, position=position, title=data.title)
        self.session.add(step)
        await self.session.flush()
        return StepPublic(id=str(step.id), title=step.title, done=step.done)

    async def update_step(
        self, task_id: UUID, step_id: UUID, data: StepUpdate, auth_context: Optional[AuthContext]
    ) -> StepPublic:
        ws = await self._task(task_id, auth_context)
        step = await self.session.get(TaskStep, step_id)
        if step is None or step.ws_id != ws.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="step not found")
        if data.title is not None:
            step.title = data.title
        if data.done is not None:
            step.done = data.done
        await self.session.flush()
        return StepPublic(id=str(step.id), title=step.title, done=step.done)

    async def delete_step(self, task_id: UUID, step_id: UUID, auth_context: Optional[AuthContext]) -> None:
        ws = await self._task(task_id, auth_context)
        step = await self.session.get(TaskStep, step_id)
        if step is None or step.ws_id != ws.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="step not found")
        await self.session.delete(step)

    async def add_resource(
        self, task_id: UUID, data: ResourceCreate, auth_context: Optional[AuthContext]
    ) -> ResourcePublic:
        ws = await self._task(task_id, auth_context)
        position = await self._next_position(TaskResource, ws.id)
        resource = TaskResource(ws_id=ws.id, position=position, label=data.label, url=data.url)
        self.session.add(resource)
        await self.session.flush()
        return ResourcePublic(id=str(resource.id), label=resource.label, url=resource.url)

    async def delete_resource(self, task_id: UUID, resource_id: UUID, auth_context: Optional[AuthContext]) -> None:
        ws = await self._task(task_id, auth_context)
        resource = await self.session.get(TaskResource, resource_id)
        if resource is None or resource.ws_id != ws.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="resource not found")
        await self.session.delete(resource)

    # ---- helpers

    @staticmethod
    def _user(auth_context: Optional[AuthContext]) -> UUID:
        if not auth_context:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not logged in")
        return auth_context.user.id

    async def _task(self, task_id: UUID, auth_context: Optional[AuthContext], lock: bool = False) -> WorkSession:
        user_id = self._user(auth_context)
        stmt = select(WorkSession).where(WorkSession.id == task_id)
        if lock:
            stmt = stmt.with_for_update()
        ws = (await self.session.exec(stmt)).first()
        # Someone else's task, or a goal session, reads as missing.
        if ws is None or ws.user_id != user_id or ws.goal_id is not None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="task not found")
        return ws

    async def _next_position(self, model, ws_id: UUID) -> int:
        count, last = (
            await self.session.exec(
                select(func.count(model.id), func.max(model.position)).where(model.ws_id == ws_id)
            )
        ).one()
        if count >= MAX_ITEMS:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"At most {MAX_ITEMS} per task")
        return 0 if last is None else last + 1

    async def _detail(self, ws: WorkSession) -> TaskDetail:
        steps = (
            await self.session.exec(
                select(TaskStep).where(TaskStep.ws_id == ws.id).order_by(TaskStep.position)
            )
        ).all()
        resources = (
            await self.session.exec(
                select(TaskResource).where(TaskResource.ws_id == ws.id).order_by(TaskResource.position)
            )
        ).all()
        return TaskDetail(
            id=str(ws.id),
            title=ws.title,
            description=ws.description,
            date=ws.scheduled_date,
            min_duration=ws.min_duration,
            steps=[StepPublic(id=str(s.id), title=s.title, done=s.done) for s in steps],
            resources=[ResourcePublic(id=str(r.id), label=r.label, url=r.url) for r in resources],
        )

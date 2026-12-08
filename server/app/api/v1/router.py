from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.goal import router as goal_router
from app.api.v1.schedule import router as schedule_router
from app.api.v1.notif import router as notif_router
from app.api.v1.stream import router as stream_router
from app.api.v1.task import router as task_router
from app.api.v1.progress import router as progress_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(goal_router)
api_router.include_router(schedule_router)
api_router.include_router(notif_router)
api_router.include_router(stream_router)
api_router.include_router(task_router)
api_router.include_router(progress_router)
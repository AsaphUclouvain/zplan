from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.goal import router as goal_router
from app.api.v1.schedule import router as schedule_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(goal_router)
api_router.include_router(schedule_router)
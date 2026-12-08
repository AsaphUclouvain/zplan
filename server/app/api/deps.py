from fastapi import Depends
from sqlmodel.ext.asyncio.session import AsyncSession
from app.core.database import get_session
from app.services.auth import AuthService
from app.services.oauth import OAuthService
from app.services.goal import GoalService
from app.services.schedule import ScheduleService
from app.services.notification import NotificationService
from app.services.task import TaskService
from app.services.progress import ProgressService

def get_auth_service(session: AsyncSession = Depends(get_session, scope="function")) -> AuthService:
    return AuthService(session)

def get_oauth_service(session: AsyncSession = Depends(get_session, scope="function")) -> OAuthService:
    return OAuthService(session)

def get_goal_service(session: AsyncSession = Depends(get_session, scope="function")) -> GoalService:
    return GoalService(session)

def get_schedule_service(session: AsyncSession = Depends(get_session, scope="function")) -> ScheduleService:
    return ScheduleService(session)

def get_notification_service(session: AsyncSession = Depends(get_session, scope="function")) -> NotificationService:
    return NotificationService(session)

def get_task_service(session: AsyncSession = Depends(get_session, scope="function")) -> TaskService:
    return TaskService(session)

def get_progress_service(session: AsyncSession = Depends(get_session, scope="function")) -> ProgressService:
    return ProgressService(session)

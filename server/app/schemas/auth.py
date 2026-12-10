import re
from typing import TYPE_CHECKING, Optional
from enum import Enum
from pydantic import BaseModel, model_validator
from typing_extensions import Self

if TYPE_CHECKING:
    from app.models.user import User

EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$')
PASSWORD_REGEX = re.compile(
    r'^(?=.*\d)(?=.*[a-zA-Z])(?=.*[!"#$%&\'()*+,-./:;<=>?@[\\\]^_`{|}~])[a-zA-Z0-9!"#$%&\'()*+,-./:;<=>?@[\\\]^_`{|}~]{8,}$'
)

NAME_MIN_LENGTH = 4
NAME_MAX_LENGTH = 50


def is_valid_name(name: str) -> bool:
    """The one rule for a display name, at sign-up and in settings."""
    return NAME_MIN_LENGTH <= len(name) <= NAME_MAX_LENGTH


class AuthProvider(str, Enum):
    direct = "direct"
    google = "google"


class UserRegister(BaseModel):
    name: str
    email: str
    password: str
    continue_url: Optional[str] = None

    @model_validator(mode='after')
    def validate_user_login_fields(self) -> Self:
        if not is_valid_name(self.name):
            raise ValueError("Invalid name")

        if not EMAIL_REGEX.match(self.email):
            raise ValueError("Email invalid")

        if not PASSWORD_REGEX.match(self.password):
            raise ValueError("Weak password")
        return self

class UserLogin(BaseModel):
    email: str
    password: str
    continue_url: Optional[str] = None

    @model_validator(mode='after')
    def validate_user_login_fields(self) -> Self:
        if not EMAIL_REGEX.match(self.email):
            raise ValueError("Invalid email")

        if not PASSWORD_REGEX.match(self.password):
            raise ValueError("Incorrect email or password")
        return self

class UserUpdate(BaseModel):
    """PATCH /auth/me: what a user may change about themselves in settings."""
    name: str

    @model_validator(mode='after')
    def validate_name(self) -> Self:
        self.name = self.name.strip()
        if not is_valid_name(self.name):
            raise ValueError(f"Name must be {NAME_MIN_LENGTH} to {NAME_MAX_LENGTH} characters")
        return self

class UserPublic(BaseModel):
    id: str
    name: str
    email: str
    auth_provider: AuthProvider

    @classmethod
    def from_user(cls, user: "User") -> "UserPublic":
        return cls(id=str(user.id), name=user.name, email=user.email, auth_provider=user.auth_provider)

class AuthResponse(BaseModel):
    access_token: str
    redirect_url: Optional[str]
    user: UserPublic

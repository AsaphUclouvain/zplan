import re
from typing import Optional
from enum import Enum
from pydantic import BaseModel, model_validator
from typing_extensions import Self

EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$')
PASSWORD_REGEX = re.compile(
    r'^(?=.*\d)(?=.*[a-zA-Z])(?=.*[!"#$%&\'()*+,-./:;<=>?@[\\\]^_`{|}~])[a-zA-Z0-9!"#$%&\'()*+,-./:;<=>?@[\\\]^_`{|}~]{8,}$'
)

class UserRegister(BaseModel):
    name: str
    email: str
    password: str
    continue_url: Optional[str] = None

    @model_validator(mode='after')
    def validate_user_login_fields(self) -> Self:
        if not (4 <= len(self.name) <= 50):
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

class UserPublic(BaseModel):
    id: str
    name: str
    email: str

class AuthResponse(BaseModel):
    access_token: str
    redirect_url: Optional[str]
    user: UserPublic

class AuthProvider(str, Enum):
    direct = "direct"
    google = "google"


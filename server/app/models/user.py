import uuid
from typing import Optional
from datetime import date
from sqlmodel import Field, SQLModel
from app.schemas.auth import AuthProvider
from sqlalchemy import Column, Enum as SAEnum

class User(SQLModel, table=True):
    __tablename__ = "users"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str = Field(max_length=50)
    email: str = Field(unique=True, index=True)
    auth_provider: AuthProvider = Field(
        sa_column=Column(SAEnum(AuthProvider), nullable=False)
    )
    password_hash: Optional[str] = Field(default=None, max_length=255)
    created_at: date = Field(default_factory=date.today)
    updated_at: date = Field(default_factory=date.today)

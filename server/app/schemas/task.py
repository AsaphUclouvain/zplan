"""A standalone task on its own page: title, description, steps and resources."""
from __future__ import annotations

from datetime import date
from typing import Optional
from urllib.parse import urlparse

from pydantic import BaseModel, Field, field_validator


def _clean_title(value: str, what: str) -> str:
    value = value.strip()
    if not value:
        raise ValueError(f"{what} can't be blank")
    return value


def _clean_url(url: Optional[str]) -> Optional[str]:
    if url is None:
        return None
    url = url.strip()
    if not url:
        return None
    # Only web links: a javascript: or data: link would run in the page.
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("url must start with http:// or https://")
    return url


class StepCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)

    @field_validator("title")
    @classmethod
    def strip_title(cls, title: str) -> str:
        return _clean_title(title, "step")


class StepUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    done: Optional[bool] = None

    @field_validator("title")
    @classmethod
    def strip_title(cls, title: Optional[str]) -> Optional[str]:
        return None if title is None else _clean_title(title, "step")


class ResourceCreate(BaseModel):
    label: str = Field(min_length=1, max_length=200)
    url: Optional[str] = Field(default=None, max_length=2000)

    @field_validator("label")
    @classmethod
    def strip_label(cls, label: str) -> str:
        return _clean_title(label, "resource")

    @field_validator("url")
    @classmethod
    def check_url(cls, url: Optional[str]) -> Optional[str]:
        return _clean_url(url)


class TaskCreate(BaseModel):
    """A standalone task added from its own page, with its steps and resources."""
    title: str = Field(min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=1000)
    date: date
    min_duration: int = Field(ge=1, le=1440)
    steps: list[StepCreate] = Field(default_factory=list, max_length=50)
    resources: list[ResourceCreate] = Field(default_factory=list, max_length=50)

    @field_validator("title")
    @classmethod
    def strip_title(cls, title: str) -> str:
        return _clean_title(title, "title")

    @field_validator("date")
    @classmethod
    def validate_date(cls, day: date) -> date:
        if day < date.today():
            raise ValueError("date must be today or in the future")
        return day


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=1000)
    min_duration: Optional[int] = Field(default=None, ge=1, le=1440)

    @field_validator("title")
    @classmethod
    def strip_title(cls, title: Optional[str]) -> Optional[str]:
        return None if title is None else _clean_title(title, "title")


class StepPublic(BaseModel):
    id: str
    title: str
    done: bool


class ResourcePublic(BaseModel):
    id: str
    label: str
    url: Optional[str]


class TaskDetail(BaseModel):
    # No status on purpose: the page is about the work itself.
    id: str
    title: str
    description: Optional[str]
    date: date
    min_duration: int
    steps: list[StepPublic]
    resources: list[ResourcePublic]

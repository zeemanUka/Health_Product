from datetime import datetime
from typing import Annotated

from pydantic import EmailStr, Field, StringConstraints

from app.schemas.common import AppBaseModel


PatientName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
]
TagName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]


class PatientCreate(AppBaseModel):
    name: PatientName
    email: EmailStr | None = None
    tag_names: list[TagName] = Field(default_factory=list)


class PatientUpdate(AppBaseModel):
    name: PatientName | None = None
    email: EmailStr | None = None
    tag_names: list[TagName] | None = None


class PatientResponse(AppBaseModel):
    id: str
    name: str
    email: str | None
    tag_names: list[str]
    last_visit_at: datetime | None
    created_at: datetime
    updated_at: datetime


class PatientListResponse(AppBaseModel):
    items: list[PatientResponse]
    total: int
    page: int
    page_size: int

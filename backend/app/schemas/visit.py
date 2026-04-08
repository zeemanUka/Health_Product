from datetime import date, datetime
from typing import Annotated, Any

from pydantic import Field, StringConstraints

from app.models.enums import EmailStatus, TransformStatus
from app.schemas.common import AppBaseModel


RawNotes = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class VisitCreate(AppBaseModel):
    date_of_visit: date
    raw_notes: RawNotes


class VisitUpdate(AppBaseModel):
    date_of_visit: date | None = None
    raw_notes: RawNotes | None = None
    structured_data: dict[str, Any] | None = None
    patient_summary: str | None = None
    next_steps: str | None = None
    email_subject: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
    ] | None = None
    email_body: str | None = None
    transform_status: TransformStatus | None = None
    transformed_at: datetime | None = None
    email_status: EmailStatus | None = None
    email_sent_at: datetime | None = None


class VisitResponse(AppBaseModel):
    id: str
    patient_id: str
    date_of_visit: date
    raw_notes: str
    structured_data: dict[str, Any] | None
    patient_summary: str | None
    next_steps: str | None
    email_subject: str | None
    email_body: str | None
    transform_status: TransformStatus
    transformed_at: datetime | None
    email_status: EmailStatus
    email_sent_at: datetime | None
    created_at: datetime
    updated_at: datetime


class VisitListResponse(AppBaseModel):
    items: list[VisitResponse]

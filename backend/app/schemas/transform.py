from datetime import date, datetime
from typing import Annotated, Any

from pydantic import ConfigDict, EmailStr, Field, StringConstraints, field_validator

from app.models.enums import TransformStatus
from app.schemas.common import AppBaseModel


ShortText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)
]
BodyText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
ListItemText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=280)
]


class StrictAppBaseModel(AppBaseModel):
    model_config = ConfigDict(from_attributes=True, extra="forbid")


class NoteTransformInput(StrictAppBaseModel):
    patient_name: ShortText
    patient_email: EmailStr | None = None
    date_of_visit: date
    raw_notes: BodyText


class TransformPreviewRequest(NoteTransformInput):
    pass


class StructuredConsultationToolArgs(StrictAppBaseModel):
    visit_overview: BodyText
    clinical_findings: list[ListItemText] = Field(default_factory=list)
    diagnoses_or_impressions: list[ListItemText] = Field(default_factory=list)
    medications_mentioned: list[ListItemText] = Field(default_factory=list)
    tests_or_measurements: list[ListItemText] = Field(default_factory=list)
    follow_up_needed: bool
    follow_up_timeline: ShortText | None = None
    cautions: list[ListItemText] = Field(default_factory=list)


class DraftPatientEmailToolArgs(StrictAppBaseModel):
    subject: ShortText
    patient_summary: BodyText
    next_steps: list[ListItemText] = Field(default_factory=list)
    body: BodyText

    @field_validator("next_steps")
    @classmethod
    def validate_next_steps(cls, value: list[str]) -> list[str]:
        if not value:
            raise ValueError("At least one next step is required")
        return value


class TransformPreviewResponse(StrictAppBaseModel):
    structured_data: dict[str, Any]
    patient_summary: str
    next_steps: str
    next_step_items: list[str]
    email_subject: str
    email_body: str
    transform_status: TransformStatus
    transformed_at: datetime
    model: str

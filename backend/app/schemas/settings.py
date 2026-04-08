from typing import Annotated

from pydantic import EmailStr, StringConstraints

from app.schemas.common import AppBaseModel


SenderName = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=255),
]
DisplayField = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=255),
]


class EmailSettingsResponse(AppBaseModel):
    sender_name: str | None
    sender_email: str | None
    effective_sender_name: str | None
    effective_sender_email: str | None
    can_send_email: bool


class EmailSettingsUpdate(AppBaseModel):
    sender_name: SenderName | None = None
    sender_email: EmailStr | None = None


class ProfileSettingsResponse(AppBaseModel):
    display_name: str | None
    clinician_title: str | None
    practice_name: str | None


class ProfileSettingsUpdate(AppBaseModel):
    display_name: DisplayField | None = None
    clinician_title: DisplayField | None = None
    practice_name: DisplayField | None = None


class OperationalSettingsResponse(AppBaseModel):
    transforms_enabled: bool
    patient_email_enabled: bool


class OperationalSettingsUpdate(AppBaseModel):
    transforms_enabled: bool | None = None
    patient_email_enabled: bool | None = None

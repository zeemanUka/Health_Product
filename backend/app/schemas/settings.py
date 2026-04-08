from typing import Annotated

from pydantic import EmailStr, StringConstraints

from app.schemas.common import AppBaseModel


SenderName = Annotated[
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

from datetime import datetime

from pydantic import BaseModel


class CurrentUserResponse(BaseModel):
    clerk_user_id: str
    email: str | None
    first_name: str | None
    last_name: str | None
    display_name: str | None
    clinician_title: str | None
    practice_name: str | None
    email_sender_name: str | None
    email_sender_email: str | None
    transforms_enabled: bool = True
    patient_email_enabled: bool = True
    subscription_status: str | None
    subscription_active: bool = False
    subscription_plan_name: str | None = None
    subscription_activated_at: datetime | None = None

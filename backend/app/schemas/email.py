from pydantic import EmailStr

from app.schemas.common import AppBaseModel
from app.schemas.visit import VisitResponse


class VisitEmailDeliveryResponse(AppBaseModel):
    visit: VisitResponse
    recipient_email: EmailStr
    sender_name: str | None
    sender_email: EmailStr
    provider_message_id: str

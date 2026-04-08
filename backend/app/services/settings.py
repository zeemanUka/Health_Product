from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.user_account import UserAccount
from app.schemas.settings import EmailSettingsResponse, EmailSettingsUpdate


def build_effective_sender(user: UserAccount) -> tuple[str | None, str | None]:
    settings = get_settings()
    sender_name = (
        user.email_sender_name
        or settings.resend_from_name
        or user.display_name
        or user.first_name
    )
    sender_email = user.email_sender_email or settings.resend_from_email
    return sender_name, sender_email


def get_email_settings(user: UserAccount) -> EmailSettingsResponse:
    effective_sender_name, effective_sender_email = build_effective_sender(user)
    return EmailSettingsResponse(
        sender_name=user.email_sender_name,
        sender_email=user.email_sender_email,
        effective_sender_name=effective_sender_name,
        effective_sender_email=effective_sender_email,
        can_send_email=effective_sender_email is not None,
    )


def update_email_settings(
    db_session: Session,
    user: UserAccount,
    payload: EmailSettingsUpdate,
) -> EmailSettingsResponse:
    data = payload.model_dump(exclude_unset=True)

    if "sender_name" in data:
        user.email_sender_name = data["sender_name"]
    if "sender_email" in data:
        user.email_sender_email = data["sender_email"]

    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return get_email_settings(user)

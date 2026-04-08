from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.user_account import UserAccount
from app.schemas.settings import (
    EmailSettingsResponse,
    EmailSettingsUpdate,
    OperationalSettingsResponse,
    OperationalSettingsUpdate,
    ProfileSettingsResponse,
    ProfileSettingsUpdate,
)


def build_effective_sender(user: UserAccount) -> tuple[str | None, str | None]:
    settings = get_settings()
    sender_name = (
        user.email_sender_name
        or settings.smtp_from_name
        or user.display_name
        or user.first_name
    )
    sender_email = user.email_sender_email or settings.smtp_from_email
    return sender_name, sender_email


def get_email_settings(user: UserAccount) -> EmailSettingsResponse:
    settings = get_settings()
    effective_sender_name, effective_sender_email = build_effective_sender(user)
    return EmailSettingsResponse(
        sender_name=user.email_sender_name,
        sender_email=user.email_sender_email,
        effective_sender_name=effective_sender_name,
        effective_sender_email=effective_sender_email,
        can_send_email=bool(settings.smtp_host and effective_sender_email is not None),
    )


def get_profile_settings(user: UserAccount) -> ProfileSettingsResponse:
    return ProfileSettingsResponse(
        display_name=user.display_name,
        clinician_title=user.clinician_title,
        practice_name=user.practice_name,
    )


def update_profile_settings(
    db_session: Session,
    user: UserAccount,
    payload: ProfileSettingsUpdate,
) -> ProfileSettingsResponse:
    data = payload.model_dump(exclude_unset=True)

    if "display_name" in data:
        user.display_name = data["display_name"]
    if "clinician_title" in data:
        user.clinician_title = data["clinician_title"]
    if "practice_name" in data:
        user.practice_name = data["practice_name"]

    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return get_profile_settings(user)


def get_operational_settings(user: UserAccount) -> OperationalSettingsResponse:
    return OperationalSettingsResponse(
        transforms_enabled=user.transforms_enabled,
        patient_email_enabled=user.patient_email_enabled,
    )


def update_operational_settings(
    db_session: Session,
    user: UserAccount,
    payload: OperationalSettingsUpdate,
) -> OperationalSettingsResponse:
    data = payload.model_dump(exclude_unset=True)

    if "transforms_enabled" in data:
        user.transforms_enabled = data["transforms_enabled"]
    if "patient_email_enabled" in data:
        user.patient_email_enabled = data["patient_email_enabled"]

    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return get_operational_settings(user)


def require_transforms_enabled(user: UserAccount) -> None:
    if user.transforms_enabled:
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Consultation transforms are disabled in settings",
    )


def require_patient_email_enabled(user: UserAccount) -> None:
    if user.patient_email_enabled:
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Patient email delivery is disabled in settings",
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

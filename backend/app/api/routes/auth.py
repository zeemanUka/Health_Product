from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.models.user_account import UserAccount
from app.schemas.auth import CurrentUserResponse
from app.services.subscription import serialize_subscription


router = APIRouter(prefix="/auth")


@router.get("/me", response_model=CurrentUserResponse, tags=["auth"])
def read_current_user(
    current_user: Annotated[UserAccount, Depends(get_current_user)],
) -> CurrentUserResponse:
    subscription = (
        serialize_subscription(current_user.subscription)
        if current_user.subscription is not None
        else None
    )

    return CurrentUserResponse(
        clerk_user_id=current_user.clerk_user_id,
        email=current_user.email,
        first_name=current_user.first_name,
        last_name=current_user.last_name,
        display_name=current_user.display_name,
        clinician_title=current_user.clinician_title,
        practice_name=current_user.practice_name,
        email_sender_name=current_user.email_sender_name,
        email_sender_email=current_user.email_sender_email,
        transforms_enabled=current_user.transforms_enabled,
        patient_email_enabled=current_user.patient_email_enabled,
        subscription_status=subscription.status.value if subscription is not None else None,
        subscription_active=subscription.is_active if subscription is not None else False,
        subscription_plan_name=subscription.plan_name if subscription is not None else None,
        subscription_activated_at=subscription.activated_at if subscription is not None else None,
    )

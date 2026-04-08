from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.models.user_account import UserAccount
from app.schemas.auth import CurrentUserResponse


router = APIRouter(prefix="/auth")


@router.get("/me", response_model=CurrentUserResponse, tags=["auth"])
def read_current_user(
    current_user: Annotated[UserAccount, Depends(get_current_user)],
) -> CurrentUserResponse:
    subscription_status = None
    if current_user.subscription is not None:
        subscription_status = current_user.subscription.status.value

    return CurrentUserResponse(
        clerk_user_id=current_user.clerk_user_id,
        email=current_user.email,
        first_name=current_user.first_name,
        last_name=current_user.last_name,
        display_name=current_user.display_name,
        subscription_status=subscription_status,
    )

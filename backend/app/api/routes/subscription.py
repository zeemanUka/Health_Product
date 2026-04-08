from fastapi import APIRouter

from app.api.deps import CurrentUser, DBSession
from app.schemas.subscription import (
    PlaceholderSubscriptionActivateRequest,
    SubscriptionResponse,
)
from app.services.subscription import (
    activate_placeholder_subscription,
    cancel_placeholder_subscription,
    get_or_create_subscription,
    serialize_subscription,
)


router = APIRouter(prefix="/subscription", tags=["subscription"])


@router.get("", response_model=SubscriptionResponse)
def read_subscription(
    db_session: DBSession,
    current_user: CurrentUser,
) -> SubscriptionResponse:
    subscription = get_or_create_subscription(db_session, current_user.clerk_user_id)
    return serialize_subscription(subscription)


@router.post("/activate", response_model=SubscriptionResponse)
def activate_subscription(
    payload: PlaceholderSubscriptionActivateRequest,
    db_session: DBSession,
    current_user: CurrentUser,
) -> SubscriptionResponse:
    subscription = activate_placeholder_subscription(
        db_session,
        current_user.clerk_user_id,
        payload,
    )
    return serialize_subscription(subscription)


@router.post("/cancel", response_model=SubscriptionResponse)
def cancel_subscription(
    db_session: DBSession,
    current_user: CurrentUser,
) -> SubscriptionResponse:
    subscription = cancel_placeholder_subscription(
        db_session,
        current_user.clerk_user_id,
    )
    return serialize_subscription(subscription)

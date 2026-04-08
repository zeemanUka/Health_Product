from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.enums import SubscriptionStatus
from app.models.subscription import Subscription
from app.schemas.subscription import (
    PlaceholderSubscriptionActivateRequest,
    SubscriptionResponse,
)


PLACEHOLDER_PLAN_NAME = "CareScript Placeholder Access"


def serialize_subscription(subscription: Subscription) -> SubscriptionResponse:
    return SubscriptionResponse(
        status=subscription.status,
        is_active=subscription.status == SubscriptionStatus.active,
        plan_name=subscription.plan_name,
        activated_at=subscription.activated_at,
        placeholder_mode=True,
    )


def get_subscription(
    db_session: Session,
    clerk_user_id: str,
) -> Subscription | None:
    return db_session.scalar(
        select(Subscription).where(Subscription.clerk_user_id == clerk_user_id)
    )


def get_or_create_subscription(
    db_session: Session,
    clerk_user_id: str,
) -> Subscription:
    subscription = get_subscription(db_session, clerk_user_id)
    if subscription is not None:
        return subscription

    subscription = Subscription(
        clerk_user_id=clerk_user_id,
        status=SubscriptionStatus.inactive,
    )
    db_session.add(subscription)
    db_session.commit()
    db_session.refresh(subscription)
    return subscription


def activate_placeholder_subscription(
    db_session: Session,
    clerk_user_id: str,
    _payload: PlaceholderSubscriptionActivateRequest,
) -> Subscription:
    subscription = get_or_create_subscription(db_session, clerk_user_id)
    subscription.status = SubscriptionStatus.active
    subscription.plan_name = PLACEHOLDER_PLAN_NAME
    subscription.activated_at = datetime.now(timezone.utc)
    db_session.add(subscription)
    db_session.commit()
    db_session.refresh(subscription)
    return subscription


def cancel_placeholder_subscription(
    db_session: Session,
    clerk_user_id: str,
) -> Subscription:
    subscription = get_or_create_subscription(db_session, clerk_user_id)
    subscription.status = SubscriptionStatus.inactive
    subscription.plan_name = None
    subscription.activated_at = None
    db_session.add(subscription)
    db_session.commit()
    db_session.refresh(subscription)
    return subscription


def require_active_subscription(
    db_session: Session,
    clerk_user_id: str,
) -> Subscription:
    subscription = get_subscription(db_session, clerk_user_id)
    if subscription is None or subscription.status != SubscriptionStatus.active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="An active placeholder subscription is required",
        )
    return subscription

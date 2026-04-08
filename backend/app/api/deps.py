from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.auth import AuthContext, verify_clerk_token
from app.db.session import get_db_session
from app.models.user_account import UserAccount
from app.services.subscription import require_active_subscription
from app.services.user_account import sync_user_account


bearer_scheme = HTTPBearer(auto_error=False)


def get_auth_context(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> AuthContext:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authorization header",
        )
    return verify_clerk_token(credentials.credentials)


def get_current_user(
    db_session: Annotated[Session, Depends(get_db_session)],
    auth_context: Annotated[AuthContext, Depends(get_auth_context)],
) -> UserAccount:
    return sync_user_account(db_session, auth_context)


def get_subscribed_user(
    db_session: Annotated[Session, Depends(get_db_session)],
    current_user: Annotated[UserAccount, Depends(get_current_user)],
) -> UserAccount:
    require_active_subscription(db_session, current_user.clerk_user_id)
    return current_user


DBSession = Annotated[Session, Depends(get_db_session)]
CurrentUser = Annotated[UserAccount, Depends(get_current_user)]
SubscribedCurrentUser = Annotated[UserAccount, Depends(get_subscribed_user)]

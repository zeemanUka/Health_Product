from sqlalchemy.orm import Session

from app.core.auth import AuthContext
from app.models.user_account import UserAccount


def sync_user_account(db_session: Session, auth_context: AuthContext) -> UserAccount:
    user_account = db_session.get(UserAccount, auth_context.clerk_user_id)

    if user_account is None:
        user_account = UserAccount(
            clerk_user_id=auth_context.clerk_user_id,
            email=auth_context.email,
            first_name=auth_context.first_name,
            last_name=auth_context.last_name,
            display_name=auth_context.display_name,
        )
        db_session.add(user_account)
        db_session.commit()
        db_session.refresh(user_account)
        return user_account

    updated = False
    fields = {
        "email": auth_context.email,
        "first_name": auth_context.first_name,
        "last_name": auth_context.last_name,
    }

    for field_name, field_value in fields.items():
        if field_value is None:
            continue
        if getattr(user_account, field_name) != field_value:
            setattr(user_account, field_name, field_value)
            updated = True

    if user_account.display_name is None and auth_context.display_name is not None:
        user_account.display_name = auth_context.display_name
        updated = True

    if updated:
        db_session.add(user_account)
        db_session.commit()
        db_session.refresh(user_account)

    return user_account

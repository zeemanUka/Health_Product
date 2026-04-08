from fastapi import APIRouter

from app.api.deps import CurrentUser, DBSession
from app.schemas.settings import (
    EmailSettingsResponse,
    EmailSettingsUpdate,
    OperationalSettingsResponse,
    OperationalSettingsUpdate,
    ProfileSettingsResponse,
    ProfileSettingsUpdate,
)
from app.services.settings import (
    get_email_settings,
    get_operational_settings,
    get_profile_settings,
    update_email_settings,
    update_operational_settings,
    update_profile_settings,
)


router = APIRouter(prefix="/settings", tags=["settings"])


@router.get("/email", response_model=EmailSettingsResponse)
def read_email_settings(current_user: CurrentUser) -> EmailSettingsResponse:
    return get_email_settings(current_user)


@router.patch("/email", response_model=EmailSettingsResponse)
def update_email_settings_route(
    payload: EmailSettingsUpdate,
    db_session: DBSession,
    current_user: CurrentUser,
) -> EmailSettingsResponse:
    return update_email_settings(db_session, current_user, payload)


@router.get("/profile", response_model=ProfileSettingsResponse)
def read_profile_settings(current_user: CurrentUser) -> ProfileSettingsResponse:
    return get_profile_settings(current_user)


@router.patch("/profile", response_model=ProfileSettingsResponse)
def update_profile_settings_route(
    payload: ProfileSettingsUpdate,
    db_session: DBSession,
    current_user: CurrentUser,
) -> ProfileSettingsResponse:
    return update_profile_settings(db_session, current_user, payload)


@router.get("/operations", response_model=OperationalSettingsResponse)
def read_operational_settings(
    current_user: CurrentUser,
) -> OperationalSettingsResponse:
    return get_operational_settings(current_user)


@router.patch("/operations", response_model=OperationalSettingsResponse)
def update_operational_settings_route(
    payload: OperationalSettingsUpdate,
    db_session: DBSession,
    current_user: CurrentUser,
) -> OperationalSettingsResponse:
    return update_operational_settings(db_session, current_user, payload)

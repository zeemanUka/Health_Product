from fastapi import APIRouter

from app.api.deps import CurrentUser, DBSession
from app.schemas.settings import EmailSettingsResponse, EmailSettingsUpdate
from app.services.settings import get_email_settings, update_email_settings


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

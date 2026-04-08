from fastapi import APIRouter

from app.api.deps import DBSession, SubscribedCurrentUser
from app.schemas.tag import TagListResponse
from app.services.tag import list_tags_for_user


router = APIRouter(prefix="/tags", tags=["tags"])


@router.get("", response_model=TagListResponse)
def read_tags(
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
) -> TagListResponse:
    return TagListResponse(items=list_tags_for_user(db_session, current_user.clerk_user_id))

from fastapi import APIRouter, Response, status

from app.api.deps import CurrentUser, DBSession
from app.schemas.visit import VisitResponse, VisitUpdate
from app.services.visit import (
    delete_visit,
    get_visit_or_404,
    serialize_visit,
    update_visit,
)


router = APIRouter(prefix="/visits", tags=["visits"])


@router.get("/{visit_id}", response_model=VisitResponse)
def read_visit(
    visit_id: str,
    db_session: DBSession,
    current_user: CurrentUser,
) -> VisitResponse:
    visit = get_visit_or_404(db_session, current_user.clerk_user_id, visit_id)
    return serialize_visit(visit)


@router.patch("/{visit_id}", response_model=VisitResponse)
def update_visit_record(
    visit_id: str,
    payload: VisitUpdate,
    db_session: DBSession,
    current_user: CurrentUser,
) -> VisitResponse:
    visit = get_visit_or_404(db_session, current_user.clerk_user_id, visit_id)
    visit = update_visit(db_session, visit, payload)
    return serialize_visit(visit)


@router.delete("/{visit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_visit_record(
    visit_id: str,
    db_session: DBSession,
    current_user: CurrentUser,
) -> Response:
    visit = get_visit_or_404(db_session, current_user.clerk_user_id, visit_id)
    delete_visit(db_session, visit)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

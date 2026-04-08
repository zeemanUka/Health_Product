from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.api.deps import DBSession, SubscribedCurrentUser
from app.schemas.visit import VisitResponse, VisitUpdate
from app.schemas.transform import NoteTransformInput
from app.services.transform import (
    NoteTransformService,
    TransformServiceError,
    get_note_transform_service,
)
from app.services.visit import (
    apply_transform_result,
    delete_visit,
    get_visit_or_404,
    mark_visit_transform_failed,
    mark_visit_transform_pending,
    serialize_visit,
    update_visit,
)


router = APIRouter(prefix="/visits", tags=["visits"])
TransformServiceDependency = Annotated[
    NoteTransformService, Depends(get_note_transform_service)
]


@router.get("/{visit_id}", response_model=VisitResponse)
def read_visit(
    visit_id: str,
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
) -> VisitResponse:
    visit = get_visit_or_404(db_session, current_user.clerk_user_id, visit_id)
    return serialize_visit(visit)


@router.patch("/{visit_id}", response_model=VisitResponse)
def update_visit_record(
    visit_id: str,
    payload: VisitUpdate,
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
) -> VisitResponse:
    visit = get_visit_or_404(db_session, current_user.clerk_user_id, visit_id)
    visit = update_visit(db_session, visit, payload)
    return serialize_visit(visit)


@router.delete("/{visit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_visit_record(
    visit_id: str,
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
) -> Response:
    visit = get_visit_or_404(db_session, current_user.clerk_user_id, visit_id)
    delete_visit(db_session, visit)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{visit_id}/transform", response_model=VisitResponse)
def transform_visit_record(
    visit_id: str,
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
    transform_service: TransformServiceDependency,
) -> VisitResponse:
    visit = get_visit_or_404(db_session, current_user.clerk_user_id, visit_id)
    mark_visit_transform_pending(db_session, visit)

    transform_input = NoteTransformInput(
        patient_name=visit.patient.name,
        patient_email=visit.patient.email,
        date_of_visit=visit.date_of_visit,
        raw_notes=visit.raw_notes,
    )

    try:
        result = transform_service.transform_note(transform_input)
    except TransformServiceError as exc:
        mark_visit_transform_failed(db_session, visit)
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    visit = apply_transform_result(db_session, visit, result)
    return serialize_visit(visit)

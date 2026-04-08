from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.api.deps import DBSession, SubscribedCurrentUser
from app.schemas.email import VisitEmailDeliveryResponse
from app.schemas.visit import VisitResponse, VisitUpdate
from app.schemas.transform import NoteTransformInput
from app.services.email import (
    EmailDeliveryError,
    EmailSendRequest,
    ResendEmailService,
    build_visit_email_idempotency_key,
    get_resend_email_service,
)
from app.services.settings import build_effective_sender
from app.services.settings import (
    require_patient_email_enabled,
    require_transforms_enabled,
)
from app.services.transform import (
    NoteTransformService,
    TransformServiceError,
    get_note_transform_service,
)
from app.services.visit import (
    apply_transform_result,
    delete_visit,
    get_visit_or_404,
    mark_visit_email_failed,
    mark_visit_email_sent,
    mark_visit_transform_failed,
    mark_visit_transform_pending,
    serialize_visit,
    update_visit,
)


router = APIRouter(prefix="/visits", tags=["visits"])
TransformServiceDependency = Annotated[
    NoteTransformService, Depends(get_note_transform_service)
]
EmailServiceDependency = Annotated[
    ResendEmailService, Depends(get_resend_email_service)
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
    require_transforms_enabled(current_user)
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


@router.post("/{visit_id}/send-email", response_model=VisitEmailDeliveryResponse)
def send_visit_email(
    visit_id: str,
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
    email_service: EmailServiceDependency,
) -> VisitEmailDeliveryResponse:
    visit = get_visit_or_404(db_session, current_user.clerk_user_id, visit_id)
    require_patient_email_enabled(current_user)

    if not visit.patient.email:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Patient email is required before sending",
        )

    if not visit.email_subject or not visit.email_body:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Visit email draft is incomplete",
        )

    sender_name, sender_email = build_effective_sender(current_user)
    if not sender_email:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No sender email is configured",
        )

    try:
        result = email_service.send_email(
            EmailSendRequest(
                from_name=sender_name,
                from_email=sender_email,
                to_email=visit.patient.email,
                subject=visit.email_subject,
                text=visit.email_body,
                idempotency_key=build_visit_email_idempotency_key(
                    visit.id,
                    visit.updated_at.isoformat(),
                ),
            )
        )
    except EmailDeliveryError as exc:
        mark_visit_email_failed(db_session, visit)
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    sent_at = datetime.now(timezone.utc)
    visit = mark_visit_email_sent(
        db_session,
        visit,
        provider_message_id=result.provider_message_id,
        sent_at=sent_at,
    )
    return VisitEmailDeliveryResponse(
        visit=serialize_visit(visit),
        recipient_email=visit.patient.email,
        sender_name=sender_name,
        sender_email=sender_email,
        provider_message_id=result.provider_message_id,
    )

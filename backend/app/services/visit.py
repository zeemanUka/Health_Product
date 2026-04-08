from datetime import date, datetime, time, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.enums import EmailStatus, TransformStatus
from app.models.patient import Patient
from app.models.visit import Visit
from app.schemas.transform import TransformPreviewResponse
from app.schemas.visit import VisitCreate, VisitResponse, VisitUpdate


def visit_date_to_datetime(value: date) -> datetime:
    return datetime.combine(value, time.min, tzinfo=timezone.utc)


def serialize_visit(visit: Visit) -> VisitResponse:
    return VisitResponse(
        id=visit.id,
        patient_id=visit.patient_id,
        date_of_visit=visit.date_of_visit,
        raw_notes=visit.raw_notes,
        structured_data=visit.structured_data,
        patient_summary=visit.patient_summary,
        next_steps=visit.next_steps,
        email_subject=visit.email_subject,
        email_body=visit.email_body,
        transform_status=visit.transform_status,
        transformed_at=visit.transformed_at,
        email_status=visit.email_status,
        email_provider_message_id=visit.email_provider_message_id,
        email_sent_at=visit.email_sent_at,
        created_at=visit.created_at,
        updated_at=visit.updated_at,
    )


def recalculate_patient_last_visit(db_session: Session, patient_id: str) -> None:
    latest_visit_date = db_session.scalar(
        select(func.max(Visit.date_of_visit)).where(Visit.patient_id == patient_id)
    )
    patient = db_session.get(Patient, patient_id)
    if patient is None:
        return
    patient.last_visit_at = (
        visit_date_to_datetime(latest_visit_date) if latest_visit_date else None
    )
    db_session.add(patient)
    db_session.flush()


def create_visit(
    db_session: Session,
    patient: Patient,
    payload: VisitCreate,
) -> Visit:
    visit = Visit(
        patient_id=patient.id,
        date_of_visit=payload.date_of_visit,
        raw_notes=payload.raw_notes,
    )
    db_session.add(visit)
    db_session.flush()
    recalculate_patient_last_visit(db_session, patient.id)
    db_session.commit()
    return get_visit_by_id(db_session, visit.id)


def get_visit_by_id(db_session: Session, visit_id: str) -> Visit:
    statement = select(Visit).where(Visit.id == visit_id)
    visit = db_session.scalar(statement)
    if visit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Visit not found",
        )
    return visit


def get_visit_or_404(
    db_session: Session,
    clerk_user_id: str,
    visit_id: str,
) -> Visit:
    statement = (
        select(Visit)
        .join(Patient, Patient.id == Visit.patient_id)
        .options(selectinload(Visit.patient))
        .where(Visit.id == visit_id, Patient.clerk_user_id == clerk_user_id)
    )
    visit = db_session.scalar(statement)
    if visit is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Visit not found",
        )
    return visit


def list_patient_visits(db_session: Session, patient_id: str) -> list[Visit]:
    statement = (
        select(Visit)
        .where(Visit.patient_id == patient_id)
        .order_by(Visit.date_of_visit.desc(), Visit.created_at.desc())
    )
    return list(db_session.scalars(statement).all())


def validate_visit_patch(data: dict) -> None:
    for field_name in ["date_of_visit", "raw_notes"]:
        if field_name in data and data[field_name] is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Field '{field_name}' cannot be null",
            )


def update_visit(
    db_session: Session,
    visit: Visit,
    payload: VisitUpdate,
) -> Visit:
    data = payload.model_dump(exclude_unset=True)
    validate_visit_patch(data)
    reset_email_delivery = False

    if "email_subject" in data and visit.email_subject != data["email_subject"]:
        reset_email_delivery = True
    if "email_body" in data and visit.email_body != data["email_body"]:
        reset_email_delivery = True

    for field_name, value in data.items():
        setattr(visit, field_name, value)

    if reset_email_delivery:
        visit.email_status = EmailStatus.draft
        visit.email_provider_message_id = None
        visit.email_sent_at = None

    db_session.add(visit)
    db_session.flush()
    recalculate_patient_last_visit(db_session, visit.patient_id)
    db_session.commit()
    return get_visit_by_id(db_session, visit.id)


def delete_visit(db_session: Session, visit: Visit) -> None:
    patient_id = visit.patient_id
    db_session.delete(visit)
    db_session.flush()
    recalculate_patient_last_visit(db_session, patient_id)
    db_session.commit()


def mark_visit_transform_pending(db_session: Session, visit: Visit) -> Visit:
    visit.transform_status = TransformStatus.pending
    db_session.add(visit)
    db_session.commit()
    db_session.refresh(visit)
    return visit


def mark_visit_transform_failed(db_session: Session, visit: Visit) -> Visit:
    visit.transform_status = TransformStatus.failed
    db_session.add(visit)
    db_session.commit()
    db_session.refresh(visit)
    return visit


def apply_transform_result(
    db_session: Session,
    visit: Visit,
    result: TransformPreviewResponse,
) -> Visit:
    visit.structured_data = result.structured_data
    visit.patient_summary = result.patient_summary
    visit.next_steps = result.next_steps
    visit.email_subject = result.email_subject
    visit.email_body = result.email_body
    visit.transform_status = result.transform_status
    visit.transformed_at = result.transformed_at
    visit.email_status = EmailStatus.draft
    visit.email_provider_message_id = None
    visit.email_sent_at = None
    db_session.add(visit)
    db_session.commit()
    db_session.refresh(visit)
    return visit


def mark_visit_email_sent(
    db_session: Session,
    visit: Visit,
    provider_message_id: str,
    sent_at: datetime,
) -> Visit:
    visit.email_status = EmailStatus.sent
    visit.email_provider_message_id = provider_message_id
    visit.email_sent_at = sent_at
    db_session.add(visit)
    db_session.commit()
    db_session.refresh(visit)
    return visit


def mark_visit_email_failed(db_session: Session, visit: Visit) -> Visit:
    visit.email_status = EmailStatus.failed
    visit.email_provider_message_id = None
    visit.email_sent_at = None
    db_session.add(visit)
    db_session.commit()
    db_session.refresh(visit)
    return visit

from datetime import date, datetime, time, timezone
from typing import Literal

from fastapi import HTTPException, status
from sqlalchemy import Select, and_, func, select
from sqlalchemy.orm import Session, selectinload

from app.models.patient import Patient
from app.models.tag import Tag
from app.schemas.patient import PatientCreate, PatientResponse, PatientUpdate
from app.services.tag import cleanup_unused_tags, normalize_tag_names, set_patient_tags


def visit_date_to_datetime(value: date) -> datetime:
    return datetime.combine(value, time.min, tzinfo=timezone.utc)


def get_patient_or_404(
    db_session: Session,
    clerk_user_id: str,
    patient_id: str,
) -> Patient:
    statement = (
        select(Patient)
        .options(selectinload(Patient.tags))
        .where(Patient.id == patient_id, Patient.clerk_user_id == clerk_user_id)
    )
    patient = db_session.scalar(statement)
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found",
        )
    return patient


def serialize_patient(patient: Patient) -> PatientResponse:
    return PatientResponse(
        id=patient.id,
        name=patient.name,
        email=patient.email,
        tag_names=sorted(tag.name for tag in patient.tags),
        last_visit_at=patient.last_visit_at,
        created_at=patient.created_at,
        updated_at=patient.updated_at,
    )


def normalize_search_query(value: str | None) -> str | None:
    if value is None:
        return None
    normalized = value.strip()
    return normalized or None


def build_patient_filters(
    clerk_user_id: str,
    q: str | None,
    date_from: date | None,
    date_to: date | None,
    tag_names: list[str],
) -> list:
    filters = [Patient.clerk_user_id == clerk_user_id]

    normalized_query = normalize_search_query(q)
    if normalized_query:
        filters.append(Patient.name.ilike(f"%{normalized_query}%"))

    if date_from:
        filters.append(Patient.last_visit_at >= visit_date_to_datetime(date_from))

    if date_to:
        filters.append(
            Patient.last_visit_at
            <= datetime.combine(date_to, time.max, tzinfo=timezone.utc)
        )

    for tag_name in tag_names:
        filters.append(
            Patient.tags.any(
                and_(Tag.clerk_user_id == clerk_user_id, Tag.name == tag_name)
            )
        )

    return filters


def build_patient_ordering(
    sort: Literal["last_visit_desc", "last_visit_asc", "name_asc", "name_desc"]
) -> tuple:
    if sort == "last_visit_asc":
        return (
            Patient.last_visit_at.is_(None),
            Patient.last_visit_at.asc(),
            Patient.name.asc(),
        )
    if sort == "name_asc":
        return (Patient.name.asc(), Patient.created_at.desc())
    if sort == "name_desc":
        return (Patient.name.desc(), Patient.created_at.desc())
    return (
        Patient.last_visit_at.is_(None),
        Patient.last_visit_at.desc(),
        Patient.name.asc(),
    )


def list_patients_for_user(
    db_session: Session,
    clerk_user_id: str,
    q: str | None,
    date_from: date | None,
    date_to: date | None,
    repeated_tags: list[str] | None,
    csv_tags: str | None,
    sort: Literal["last_visit_desc", "last_visit_asc", "name_asc", "name_desc"],
    page: int,
    page_size: int,
) -> tuple[list[Patient], int]:
    tag_names = normalize_tag_names(repeated_tags, csv_tags)
    filters = build_patient_filters(clerk_user_id, q, date_from, date_to, tag_names)

    total = db_session.scalar(select(func.count()).select_from(Patient).where(*filters)) or 0

    statement: Select[tuple[Patient]] = (
        select(Patient)
        .options(selectinload(Patient.tags))
        .where(*filters)
        .order_by(*build_patient_ordering(sort))
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    patients = list(db_session.scalars(statement).unique().all())
    return patients, total


def create_patient(
    db_session: Session,
    clerk_user_id: str,
    payload: PatientCreate,
) -> Patient:
    patient = Patient(
        clerk_user_id=clerk_user_id,
        name=payload.name,
        email=payload.email,
    )
    db_session.add(patient)
    db_session.flush()
    set_patient_tags(db_session, clerk_user_id, patient, payload.tag_names)
    db_session.commit()
    return get_patient_or_404(db_session, clerk_user_id, patient.id)


def validate_patient_patch(data: dict) -> None:
    if "name" in data and data["name"] is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Field 'name' cannot be null",
        )


def update_patient(
    db_session: Session,
    clerk_user_id: str,
    patient: Patient,
    payload: PatientUpdate,
) -> Patient:
    data = payload.model_dump(exclude_unset=True)
    validate_patient_patch(data)

    if "name" in data:
        patient.name = data["name"]

    if "email" in data:
        patient.email = data["email"]

    if "tag_names" in data:
        set_patient_tags(db_session, clerk_user_id, patient, data["tag_names"] or [])

    db_session.add(patient)
    db_session.commit()
    cleanup_unused_tags(db_session, clerk_user_id)
    db_session.commit()
    return get_patient_or_404(db_session, clerk_user_id, patient.id)


def delete_patient(
    db_session: Session,
    clerk_user_id: str,
    patient: Patient,
) -> None:
    db_session.delete(patient)
    db_session.flush()
    cleanup_unused_tags(db_session, clerk_user_id)
    db_session.commit()

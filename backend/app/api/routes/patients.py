from datetime import date
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Response, status

from app.api.deps import DBSession, SubscribedCurrentUser
from app.schemas.patient import (
    PatientCreate,
    PatientListResponse,
    PatientResponse,
    PatientUpdate,
)
from app.schemas.visit import VisitCreate, VisitListResponse, VisitResponse
from app.services.patient import (
    create_patient,
    delete_patient,
    get_patient_or_404,
    list_patients_for_user,
    serialize_patient,
    update_patient,
)
from app.services.visit import create_visit, list_patient_visits, serialize_visit


router = APIRouter(prefix="/patients", tags=["patients"])


@router.get("", response_model=PatientListResponse)
def list_patients(
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
    q: str | None = Query(default=None),
    date_from: date | None = Query(default=None, alias="from"),
    date_to: date | None = Query(default=None, alias="to"),
    tag: list[str] | None = Query(default=None),
    tags: str | None = Query(default=None),
    sort: Literal["last_visit_desc", "last_visit_asc", "name_asc", "name_desc"] = Query(
        default="last_visit_desc"
    ),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> PatientListResponse:
    if date_from and date_to and date_from > date_to:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="'from' must be on or before 'to'",
        )

    patients, total = list_patients_for_user(
        db_session=db_session,
        clerk_user_id=current_user.clerk_user_id,
        q=q,
        date_from=date_from,
        date_to=date_to,
        repeated_tags=tag,
        csv_tags=tags,
        sort=sort,
        page=page,
        page_size=page_size,
    )

    return PatientListResponse(
        items=[serialize_patient(patient) for patient in patients],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
def create_patient_record(
    payload: PatientCreate,
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
) -> PatientResponse:
    patient = create_patient(
        db_session=db_session,
        clerk_user_id=current_user.clerk_user_id,
        payload=payload,
    )
    return serialize_patient(patient)


@router.get("/{patient_id}", response_model=PatientResponse)
def read_patient(
    patient_id: str,
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
) -> PatientResponse:
    patient = get_patient_or_404(db_session, current_user.clerk_user_id, patient_id)
    return serialize_patient(patient)


@router.patch("/{patient_id}", response_model=PatientResponse)
def update_patient_record(
    patient_id: str,
    payload: PatientUpdate,
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
) -> PatientResponse:
    patient = get_patient_or_404(db_session, current_user.clerk_user_id, patient_id)
    patient = update_patient(db_session, current_user.clerk_user_id, patient, payload)
    return serialize_patient(patient)


@router.delete("/{patient_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_patient_record(
    patient_id: str,
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
) -> Response:
    patient = get_patient_or_404(db_session, current_user.clerk_user_id, patient_id)
    delete_patient(db_session, current_user.clerk_user_id, patient)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{patient_id}/visits", response_model=VisitListResponse)
def read_patient_visits(
    patient_id: str,
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
) -> VisitListResponse:
    patient = get_patient_or_404(db_session, current_user.clerk_user_id, patient_id)
    visits = list_patient_visits(db_session, patient.id)
    return VisitListResponse(items=[serialize_visit(visit) for visit in visits])


@router.post(
    "/{patient_id}/visits",
    response_model=VisitResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_patient_visit(
    patient_id: str,
    payload: VisitCreate,
    db_session: DBSession,
    current_user: SubscribedCurrentUser,
) -> VisitResponse:
    patient = get_patient_or_404(db_session, current_user.clerk_user_id, patient_id)
    visit = create_visit(db_session, patient, payload)
    return serialize_visit(visit)

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.patient import Patient
from app.models.tag import Tag


def normalize_tag_names(
    repeated_tags: list[str] | None,
    csv_tags: str | None = None,
) -> list[str]:
    values: list[str] = []
    if repeated_tags:
        values.extend(repeated_tags)
    if csv_tags:
        values.extend(csv_tags.split(","))

    normalized: list[str] = []
    seen: set[str] = set()
    for value in values:
        name = value.strip()
        key = name.casefold()
        if not name or key in seen:
            continue
        seen.add(key)
        normalized.append(name)
    return normalized


def set_patient_tags(
    db_session: Session,
    clerk_user_id: str,
    patient: Patient,
    tag_names: list[str],
) -> None:
    normalized_names = normalize_tag_names(tag_names)
    if not normalized_names:
        patient.tags = []
        db_session.flush()
        return

    existing_tags = list(
        db_session.scalars(
            select(Tag).where(
                Tag.clerk_user_id == clerk_user_id,
                Tag.name.in_(normalized_names),
            )
        ).all()
    )
    existing_by_name = {tag.name.casefold(): tag for tag in existing_tags}

    assigned_tags: list[Tag] = []
    for tag_name in normalized_names:
        tag = existing_by_name.get(tag_name.casefold())
        if tag is None:
            tag = Tag(clerk_user_id=clerk_user_id, name=tag_name)
            db_session.add(tag)
            db_session.flush()
            existing_by_name[tag_name.casefold()] = tag
        assigned_tags.append(tag)

    patient.tags = assigned_tags
    db_session.flush()


def cleanup_unused_tags(db_session: Session, clerk_user_id: str) -> None:
    orphaned_tags = list(
        db_session.scalars(
            select(Tag).where(
                Tag.clerk_user_id == clerk_user_id,
                ~Tag.patients.any(),
            )
        ).all()
    )
    for tag in orphaned_tags:
        db_session.delete(tag)
    db_session.flush()


def list_tags_for_user(db_session: Session, clerk_user_id: str) -> list[str]:
    return list(
        db_session.scalars(
            select(Tag.name)
            .where(Tag.clerk_user_id == clerk_user_id)
            .order_by(Tag.name.asc())
        ).all()
    )

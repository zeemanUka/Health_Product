from sqlalchemy import Column, ForeignKey, String, Table

from app.db.base_class import Base


patient_tags = Table(
    "patient_tags",
    Base.metadata,
    Column(
        "patient_id",
        String(36),
        ForeignKey("patients.id", ondelete="CASCADE"),
        primary_key=True,
    ),
    Column(
        "tag_id",
        String(36),
        ForeignKey("tags.id", ondelete="CASCADE"),
        primary_key=True,
    ),
)

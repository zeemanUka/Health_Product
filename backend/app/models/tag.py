from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base
from app.models.mixins import TimestampMixin, UUIDPrimaryKeyMixin
from app.models.patient_tag import patient_tags

if TYPE_CHECKING:
    from app.models.patient import Patient
    from app.models.user_account import UserAccount


class Tag(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "tags"
    __table_args__ = (UniqueConstraint("clerk_user_id", "name"),)

    clerk_user_id: Mapped[str] = mapped_column(
        ForeignKey("user_accounts.clerk_user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)

    user: Mapped[UserAccount] = relationship(back_populates="tags")
    patients: Mapped[list[Patient]] = relationship(
        secondary=patient_tags,
        back_populates="tags",
    )

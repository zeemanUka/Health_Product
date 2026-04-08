from datetime import datetime, timezone

from pydantic import ConfigDict, field_validator, model_validator

from app.models.enums import SubscriptionStatus
from app.schemas.common import AppBaseModel


class PlaceholderSubscriptionActivateRequest(AppBaseModel):
    model_config = ConfigDict(extra="forbid")

    cardholder_name: str
    card_number: str
    expiry_month: int
    expiry_year: int
    cvc: str
    agreed_to_placeholder_terms: bool

    @field_validator("cardholder_name")
    @classmethod
    def validate_cardholder_name(cls, value: str) -> str:
        normalized = value.strip()
        if len(normalized) < 2 or len(normalized) > 120:
            raise ValueError("Cardholder name must be between 2 and 120 characters")
        return normalized

    @field_validator("card_number")
    @classmethod
    def validate_card_number(cls, value: str) -> str:
        digits = "".join(char for char in value if char.isdigit())
        if len(digits) < 12 or len(digits) > 19:
            raise ValueError("Card number must contain between 12 and 19 digits")
        return digits

    @field_validator("expiry_month")
    @classmethod
    def validate_expiry_month(cls, value: int) -> int:
        if value < 1 or value > 12:
            raise ValueError("Expiry month must be between 1 and 12")
        return value

    @field_validator("expiry_year")
    @classmethod
    def validate_expiry_year(cls, value: int) -> int:
        if value < 2000 or value > 2100:
            raise ValueError("Expiry year must be a four-digit year")
        return value

    @field_validator("cvc")
    @classmethod
    def validate_cvc(cls, value: str) -> str:
        digits = "".join(char for char in value if char.isdigit())
        if len(digits) < 3 or len(digits) > 4:
            raise ValueError("CVC must contain 3 or 4 digits")
        return digits

    @field_validator("agreed_to_placeholder_terms")
    @classmethod
    def validate_terms_agreement(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Placeholder subscription terms must be accepted")
        return value

    @model_validator(mode="after")
    def validate_expiry_date(self) -> "PlaceholderSubscriptionActivateRequest":
        now = datetime.now(timezone.utc)
        if self.expiry_year < now.year:
            raise ValueError("Card expiry year cannot be in the past")
        if self.expiry_year == now.year and self.expiry_month < now.month:
            raise ValueError("Card expiry month cannot be in the past")
        return self


class SubscriptionResponse(AppBaseModel):
    status: SubscriptionStatus
    is_active: bool
    plan_name: str | None
    activated_at: datetime | None
    placeholder_mode: bool

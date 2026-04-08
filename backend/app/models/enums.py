from enum import StrEnum


class SubscriptionStatus(StrEnum):
    inactive = "inactive"
    active = "active"
    suspended = "suspended"


class TransformStatus(StrEnum):
    pending = "pending"
    completed = "completed"
    failed = "failed"


class EmailStatus(StrEnum):
    draft = "draft"
    sent = "sent"
    failed = "failed"

from dataclasses import dataclass
from functools import lru_cache

import httpx

from app.core.config import get_settings


class EmailDeliveryError(Exception):
    def __init__(self, detail: str, status_code: int = 502):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code


@dataclass(frozen=True)
class EmailSendRequest:
    from_name: str | None
    from_email: str
    to_email: str
    subject: str
    text: str
    idempotency_key: str


@dataclass(frozen=True)
class EmailSendResult:
    provider_message_id: str


class ResendEmailService:
    def __init__(
        self,
        api_key: str | None,
        api_url: str,
        timeout_seconds: float,
    ):
        self.api_key = api_key
        self.api_url = api_url
        self.timeout_seconds = timeout_seconds

    def send_email(self, payload: EmailSendRequest) -> EmailSendResult:
        if not self.api_key:
            raise EmailDeliveryError("Resend is not configured", status_code=503)

        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "Idempotency-Key": payload.idempotency_key,
        }
        body = {
            "from": build_sender_value(payload.from_name, payload.from_email),
            "to": [payload.to_email],
            "subject": payload.subject,
            "text": payload.text,
        }

        try:
            response = httpx.post(
                self.api_url,
                headers=headers,
                json=body,
                timeout=self.timeout_seconds,
            )
            response.raise_for_status()
        except httpx.TimeoutException as exc:
            raise EmailDeliveryError("Resend request timed out", status_code=504) from exc
        except httpx.HTTPStatusError as exc:
            raise EmailDeliveryError(
                extract_resend_error(exc.response),
                status_code=map_resend_status_code(exc.response.status_code),
            ) from exc
        except httpx.HTTPError as exc:
            raise EmailDeliveryError("Resend request failed", status_code=502) from exc

        try:
            payload_data = response.json()
        except ValueError as exc:
            raise EmailDeliveryError(
                "Resend returned a non-JSON response",
                status_code=502,
            ) from exc

        message_id = payload_data.get("id") if isinstance(payload_data, dict) else None
        if not isinstance(message_id, str) or not message_id.strip():
            raise EmailDeliveryError(
                "Resend response did not include an email ID",
                status_code=502,
            )

        return EmailSendResult(provider_message_id=message_id)


def build_sender_value(sender_name: str | None, sender_email: str) -> str:
    if sender_name:
        return f"{sender_name} <{sender_email}>"
    return sender_email


def build_visit_email_idempotency_key(
    visit_id: str,
    visit_updated_at_iso: str,
) -> str:
    return f"visit-email/{visit_id}/{visit_updated_at_iso}"


def extract_resend_error(response: httpx.Response) -> str:
    try:
        payload = response.json()
    except ValueError:
        return "Resend request failed"

    if isinstance(payload, dict):
        message = payload.get("message")
        if isinstance(message, str) and message.strip():
            return message.strip()

        name = payload.get("name")
        if isinstance(name, str) and name.strip():
            return name.strip()

    return "Resend request failed"


def map_resend_status_code(status_code: int) -> int:
    if status_code in {400, 409, 422}:
        return 409
    if status_code in {401, 403, 429, 500, 502, 503, 504}:
        return 503
    return 502


@lru_cache
def get_resend_email_service() -> ResendEmailService:
    settings = get_settings()
    return ResendEmailService(
        api_key=settings.resend_api_key,
        api_url=settings.resend_api_url,
        timeout_seconds=settings.resend_timeout_seconds,
    )

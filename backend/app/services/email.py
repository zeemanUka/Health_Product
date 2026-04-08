from dataclasses import dataclass
from email.message import EmailMessage
from email.utils import make_msgid
from functools import lru_cache
import smtplib
import socket
import ssl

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


class SMTPEmailService:
    def __init__(
        self,
        host: str | None,
        port: int,
        username: str | None,
        password: str | None,
        use_tls: bool,
        use_starttls: bool,
        timeout_seconds: float,
    ):
        self.host = host
        self.port = port
        self.username = username
        self.password = password
        self.use_tls = use_tls
        self.use_starttls = use_starttls
        self.timeout_seconds = timeout_seconds

    def send_email(self, payload: EmailSendRequest) -> EmailSendResult:
        if not self.host:
            raise EmailDeliveryError("SMTP is not configured", status_code=503)

        if self.use_tls and self.use_starttls:
            raise EmailDeliveryError(
                "SMTP TLS configuration is invalid",
                status_code=503,
            )

        message_id = make_msgid(domain=extract_message_domain(payload.from_email))
        message = EmailMessage()
        message["From"] = build_sender_value(payload.from_name, payload.from_email)
        message["To"] = payload.to_email
        message["Subject"] = payload.subject
        message["Message-ID"] = message_id
        message["X-Idempotency-Key"] = payload.idempotency_key
        message.set_content(payload.text)

        try:
            if self.use_tls:
                with smtplib.SMTP_SSL(
                    self.host,
                    self.port,
                    timeout=self.timeout_seconds,
                    context=ssl.create_default_context(),
                ) as server:
                    send_via_server(server, self, message)
            else:
                with smtplib.SMTP(
                    self.host,
                    self.port,
                    timeout=self.timeout_seconds,
                ) as server:
                    send_via_server(server, self, message)
        except (socket.timeout, TimeoutError) as exc:
            raise EmailDeliveryError("SMTP request timed out", status_code=504) from exc
        except smtplib.SMTPAuthenticationError as exc:
            raise EmailDeliveryError("SMTP authentication failed", status_code=503) from exc
        except (
            smtplib.SMTPRecipientsRefused,
            smtplib.SMTPSenderRefused,
            smtplib.SMTPDataError,
        ) as exc:
            raise EmailDeliveryError(extract_smtp_error(exc), status_code=409) from exc
        except (
            smtplib.SMTPConnectError,
            smtplib.SMTPServerDisconnected,
            smtplib.SMTPException,
            OSError,
        ) as exc:
            raise EmailDeliveryError("SMTP request failed", status_code=502) from exc

        return EmailSendResult(provider_message_id=message_id)


def send_via_server(
    server: smtplib.SMTP,
    service: SMTPEmailService,
    message: EmailMessage,
) -> None:
    server.ehlo()

    if service.use_starttls:
        server.starttls(context=ssl.create_default_context())
        server.ehlo()

    if service.username:
        server.login(service.username, service.password or "")

    server.send_message(message)


def build_sender_value(sender_name: str | None, sender_email: str) -> str:
    if sender_name:
        return f"{sender_name} <{sender_email}>"
    return sender_email


def extract_message_domain(sender_email: str) -> str:
    parts = sender_email.rsplit("@", 1)
    if len(parts) == 2 and parts[1].strip():
        return parts[1].strip()
    return "localhost"


def build_visit_email_idempotency_key(
    visit_id: str,
    visit_updated_at_iso: str,
) -> str:
    return f"visit-email/{visit_id}/{visit_updated_at_iso}"


def extract_smtp_error(exc: Exception) -> str:
    smtp_error = getattr(exc, "smtp_error", None)
    if isinstance(smtp_error, bytes):
        try:
            return smtp_error.decode().strip()
        except UnicodeDecodeError:
            return "SMTP request failed"

    if isinstance(smtp_error, str) and smtp_error.strip():
        return smtp_error.strip()

    recipients = getattr(exc, "recipients", None)
    if isinstance(recipients, dict) and recipients:
        return "SMTP recipient was refused"

    return "SMTP request failed"


@lru_cache
def get_email_service() -> SMTPEmailService:
    settings = get_settings()
    return SMTPEmailService(
        host=settings.smtp_host,
        port=settings.smtp_port,
        username=settings.smtp_username,
        password=settings.smtp_password,
        use_tls=settings.smtp_use_tls,
        use_starttls=settings.smtp_use_starttls,
        timeout_seconds=settings.smtp_timeout_seconds,
    )

from app.main import app
from app.core.config import get_settings
from app.services.email import (
    EmailDeliveryError,
    EmailSendResult,
    get_email_service,
)


def build_activation_payload():
    return {
        "cardholder_name": "Dr Ada Okafor",
        "card_number": "4242 4242 4242 4242",
        "expiry_month": 12,
        "expiry_year": 2030,
        "cvc": "123",
        "agreed_to_placeholder_terms": True,
    }


class FakeEmailService:
    def __init__(self, result=None, error=None):
        self.result = result
        self.error = error
        self.calls = []

    def send_email(self, payload):
        self.calls.append(payload)
        if self.error is not None:
            raise self.error
        return self.result


def activate_subscription(test_client):
    activation_response = test_client.post(
        "/api/subscription/activate",
        json=build_activation_payload(),
    )
    assert activation_response.status_code == 200


def update_sender_defaults(test_client):
    response = test_client.patch(
        "/api/settings/email",
        json={
            "sender_name": "Dr Ada Okafor",
            "sender_email": "care@clinic.example",
        },
    )
    assert response.status_code == 200


def create_patient_and_visit(test_client, patient_email="jordan@example.com"):
    patient_response = test_client.post(
        "/api/patients",
        json={
            "name": "Jordan Stone",
            "email": patient_email,
            "tag_names": [],
        },
    )
    assert patient_response.status_code == 201
    patient_id = patient_response.json()["id"]

    visit_response = test_client.post(
        f"/api/patients/{patient_id}/visits",
        json={
            "date_of_visit": "2026-04-08",
            "raw_notes": "Reviewed blood pressure readings and medication adherence.",
        },
    )
    assert visit_response.status_code == 201
    visit_id = visit_response.json()["id"]

    draft_response = test_client.patch(
        f"/api/visits/{visit_id}",
        json={
            "email_subject": "Your follow-up summary and next steps",
            "email_body": "Hello Jordan,\n\nWe reviewed your blood pressure readings today.",
        },
    )
    assert draft_response.status_code == 200

    return patient_id, visit_id


def test_email_settings_are_persisted_and_exposed(client, monkeypatch):
    test_client, _state = client
    monkeypatch.setenv("SMTP_HOST", "smtp.example.test")
    get_settings.cache_clear()

    try:
        initial_response = test_client.get("/api/settings/email")
        assert initial_response.status_code == 200
        assert initial_response.json()["sender_name"] is None
        assert initial_response.json()["sender_email"] is None
        assert initial_response.json()["effective_sender_name"]

        update_sender_defaults(test_client)

        settings_response = test_client.get("/api/settings/email")
        assert settings_response.status_code == 200
        assert settings_response.json()["sender_name"] == "Dr Ada Okafor"
        assert settings_response.json()["sender_email"] == "care@clinic.example"
        assert settings_response.json()["effective_sender_email"] == "care@clinic.example"
        assert settings_response.json()["can_send_email"] is True

        current_user_response = test_client.get("/api/auth/me")
        assert current_user_response.status_code == 200
        assert current_user_response.json()["email_sender_name"] == "Dr Ada Okafor"
        assert current_user_response.json()["email_sender_email"] == "care@clinic.example"
    finally:
        get_settings.cache_clear()


def test_send_visit_email_uses_sender_defaults_and_marks_sent(client):
    test_client, _state = client
    activate_subscription(test_client)
    update_sender_defaults(test_client)
    _patient_id, visit_id = create_patient_and_visit(test_client)

    fake_service = FakeEmailService(
        result=EmailSendResult(provider_message_id="<smtp-message-id@example.test>")
    )
    app.dependency_overrides[get_email_service] = lambda: fake_service

    try:
        send_response = test_client.post(f"/api/visits/{visit_id}/send-email")
    finally:
        app.dependency_overrides.pop(get_email_service, None)

    assert send_response.status_code == 200
    payload = send_response.json()
    assert payload["recipient_email"] == "jordan@example.com"
    assert payload["sender_name"] == "Dr Ada Okafor"
    assert payload["sender_email"] == "care@clinic.example"
    assert payload["provider_message_id"] == "<smtp-message-id@example.test>"
    assert payload["visit"]["email_status"] == "sent"
    assert payload["visit"]["email_provider_message_id"] == "<smtp-message-id@example.test>"
    assert fake_service.calls[0].from_name == "Dr Ada Okafor"
    assert fake_service.calls[0].from_email == "care@clinic.example"
    assert fake_service.calls[0].to_email == "jordan@example.com"
    assert fake_service.calls[0].idempotency_key.startswith(f"visit-email/{visit_id}/")

    visit_response = test_client.get(f"/api/visits/{visit_id}")
    assert visit_response.status_code == 200
    assert visit_response.json()["email_status"] == "sent"
    assert visit_response.json()["email_provider_message_id"] == "<smtp-message-id@example.test>"
    assert visit_response.json()["email_sent_at"] is not None


def test_updating_email_draft_resets_sent_state(client):
    test_client, _state = client
    activate_subscription(test_client)
    update_sender_defaults(test_client)
    _patient_id, visit_id = create_patient_and_visit(test_client)

    fake_service = FakeEmailService(
        result=EmailSendResult(provider_message_id="<smtp-message-id@example.test>")
    )
    app.dependency_overrides[get_email_service] = lambda: fake_service

    try:
        send_response = test_client.post(f"/api/visits/{visit_id}/send-email")
    finally:
        app.dependency_overrides.pop(get_email_service, None)

    assert send_response.status_code == 200

    update_response = test_client.patch(
        f"/api/visits/{visit_id}",
        json={
            "email_body": "Hello Jordan,\n\nYour next steps were updated after review.",
        },
    )
    assert update_response.status_code == 200
    assert update_response.json()["email_status"] == "draft"
    assert update_response.json()["email_provider_message_id"] is None
    assert update_response.json()["email_sent_at"] is None


def test_send_visit_email_marks_failed_on_provider_error(client):
    test_client, _state = client
    activate_subscription(test_client)
    update_sender_defaults(test_client)
    _patient_id, visit_id = create_patient_and_visit(test_client)

    fake_service = FakeEmailService(
        error=EmailDeliveryError("SMTP request failed", status_code=503)
    )
    app.dependency_overrides[get_email_service] = lambda: fake_service

    try:
        send_response = test_client.post(f"/api/visits/{visit_id}/send-email")
    finally:
        app.dependency_overrides.pop(get_email_service, None)

    assert send_response.status_code == 503
    assert send_response.json()["detail"] == "SMTP request failed"

    visit_response = test_client.get(f"/api/visits/{visit_id}")
    assert visit_response.status_code == 200
    assert visit_response.json()["email_status"] == "failed"
    assert visit_response.json()["email_provider_message_id"] is None
    assert visit_response.json()["email_sent_at"] is None


def test_send_visit_email_requires_patient_email(client):
    test_client, _state = client
    activate_subscription(test_client)
    update_sender_defaults(test_client)
    _patient_id, visit_id = create_patient_and_visit(test_client, patient_email=None)

    send_response = test_client.post(f"/api/visits/{visit_id}/send-email")

    assert send_response.status_code == 409
    assert send_response.json()["detail"] == "Patient email is required before sending"


def test_send_visit_email_respects_operational_toggle(client):
    test_client, _state = client
    activate_subscription(test_client)
    update_sender_defaults(test_client)
    _patient_id, visit_id = create_patient_and_visit(test_client)

    disable_response = test_client.patch(
        "/api/settings/operations",
        json={"patient_email_enabled": False},
    )
    assert disable_response.status_code == 200

    send_response = test_client.post(f"/api/visits/{visit_id}/send-email")

    assert send_response.status_code == 403
    assert (
        send_response.json()["detail"]
        == "Patient email delivery is disabled in settings"
    )

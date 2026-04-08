from app.main import app
from app.schemas.transform import TransformPreviewResponse
from app.services.transform import TransformServiceError, get_note_transform_service


def build_activation_payload():
    return {
        "cardholder_name": "Dr Ada Okafor",
        "card_number": "4242 4242 4242 4242",
        "expiry_month": 12,
        "expiry_year": 2030,
        "cvc": "123",
        "agreed_to_placeholder_terms": True,
    }


class FakeTransformService:
    def __init__(self, result=None, error=None):
        self.result = result
        self.error = error
        self.calls = []

    def transform_note(self, payload):
        self.calls.append(payload)
        if self.error is not None:
            raise self.error
        return self.result


def build_transform_result():
    return TransformPreviewResponse.model_validate({
        "structured_data": {
            "visit_overview": "The visit focused on blood pressure monitoring and medication adherence.",
            "clinical_findings": ["Blood pressure concerns were reviewed."],
            "diagnoses_or_impressions": ["Hypertension follow-up"],
            "medications_mentioned": ["Amlodipine"],
            "tests_or_measurements": ["Home blood pressure log"],
            "follow_up_needed": True,
            "follow_up_timeline": "In 2 weeks",
            "cautions": ["Seek urgent care for severe headache or chest pain."],
        },
        "patient_summary": "We reviewed your blood pressure readings and how you are taking your medication.",
        "next_steps": "- Keep a daily blood pressure log\n- Continue medication as prescribed",
        "next_step_items": [
            "Keep a daily blood pressure log",
            "Continue medication as prescribed",
        ],
        "email_subject": "Your follow-up summary and next steps",
        "email_body": "Hello Jordan,\n\nWe reviewed your blood pressure readings today.\n\nNext steps:\n- Keep a daily blood pressure log\n- Continue medication as prescribed",
        "transform_status": "completed",
        "transformed_at": "2026-04-08T12:00:00Z",
        "model": "openai/gpt-4o-mini",
    })


def activate_subscription(test_client):
    activation_response = test_client.post(
        "/api/subscription/activate",
        json=build_activation_payload(),
    )
    assert activation_response.status_code == 200


def test_visit_transform_persists_llm_outputs(client):
    test_client, _state = client
    activate_subscription(test_client)

    patient = test_client.post(
        "/api/patients",
        json={
            "name": "Jordan Stone",
            "email": "jordan@example.com",
            "tag_names": ["follow-up needed"],
        },
    )
    assert patient.status_code == 201
    patient_id = patient.json()["id"]

    visit = test_client.post(
        f"/api/patients/{patient_id}/visits",
        json={
            "date_of_visit": "2026-04-08",
            "raw_notes": "Reviewed blood pressure readings and medication adherence. Recommended a follow-up in two weeks.",
        },
    )
    assert visit.status_code == 201
    visit_id = visit.json()["id"]

    fake_service = FakeTransformService(result=build_transform_result())
    app.dependency_overrides[get_note_transform_service] = lambda: fake_service

    try:
        transform_response = test_client.post(f"/api/visits/{visit_id}/transform")
    finally:
        app.dependency_overrides.pop(get_note_transform_service, None)

    assert transform_response.status_code == 200
    payload = transform_response.json()
    assert payload["transform_status"] == "completed"
    assert payload["patient_summary"].startswith("We reviewed your blood pressure")
    assert payload["email_subject"] == "Your follow-up summary and next steps"
    assert payload["structured_data"]["follow_up_timeline"] == "In 2 weeks"
    assert fake_service.calls[0].patient_name == "Jordan Stone"
    assert fake_service.calls[0].patient_email == "jordan@example.com"


def test_transform_preview_returns_generated_content(client):
    test_client, _state = client
    activate_subscription(test_client)

    fake_service = FakeTransformService(result=build_transform_result())
    app.dependency_overrides[get_note_transform_service] = lambda: fake_service

    try:
        preview_response = test_client.post(
            "/api/transforms/preview",
            json={
                "patient_name": "Jordan Stone",
                "patient_email": "jordan@example.com",
                "date_of_visit": "2026-04-08",
                "raw_notes": "Reviewed blood pressure readings and medication adherence.",
            },
        )
    finally:
        app.dependency_overrides.pop(get_note_transform_service, None)

    assert preview_response.status_code == 200
    payload = preview_response.json()
    assert payload["transform_status"] == "completed"
    assert payload["next_step_items"] == [
        "Keep a daily blood pressure log",
        "Continue medication as prescribed",
    ]
    assert payload["structured_data"]["follow_up_needed"] is True


def test_transform_failure_marks_visit_as_failed(client):
    test_client, _state = client
    activate_subscription(test_client)

    patient = test_client.post(
        "/api/patients",
        json={
            "name": "Jordan Stone",
            "email": "jordan@example.com",
            "tag_names": [],
        },
    )
    assert patient.status_code == 201
    patient_id = patient.json()["id"]

    visit = test_client.post(
        f"/api/patients/{patient_id}/visits",
        json={
            "date_of_visit": "2026-04-08",
            "raw_notes": "Reviewed blood pressure readings and medication adherence.",
        },
    )
    assert visit.status_code == 201
    visit_id = visit.json()["id"]

    fake_service = FakeTransformService(
        error=TransformServiceError("OpenRouter request timed out", status_code=504)
    )
    app.dependency_overrides[get_note_transform_service] = lambda: fake_service

    try:
        transform_response = test_client.post(f"/api/visits/{visit_id}/transform")
    finally:
        app.dependency_overrides.pop(get_note_transform_service, None)

    assert transform_response.status_code == 504
    assert transform_response.json()["detail"] == "OpenRouter request timed out"

    visit_detail = test_client.get(f"/api/visits/{visit_id}")
    assert visit_detail.status_code == 200
    assert visit_detail.json()["transform_status"] == "failed"
    assert visit_detail.json()["structured_data"] is None
    assert visit_detail.json()["email_body"] is None


def test_transform_routes_respect_operational_toggle(client):
    test_client, _state = client
    activate_subscription(test_client)

    disable_response = test_client.patch(
        "/api/settings/operations",
        json={"transforms_enabled": False},
    )
    assert disable_response.status_code == 200

    preview_response = test_client.post(
        "/api/transforms/preview",
        json={
            "patient_name": "Jordan Stone",
            "patient_email": "jordan@example.com",
            "date_of_visit": "2026-04-08",
            "raw_notes": "Reviewed blood pressure readings and medication adherence.",
        },
    )

    assert preview_response.status_code == 403
    assert (
        preview_response.json()["detail"]
        == "Consultation transforms are disabled in settings"
    )

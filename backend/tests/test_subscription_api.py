def build_activation_payload():
    return {
        "cardholder_name": "Dr Ada Okafor",
        "card_number": "4242 4242 4242 4242",
        "expiry_month": 12,
        "expiry_year": 2030,
        "cvc": "123",
        "agreed_to_placeholder_terms": True,
    }


def test_subscription_gates_patient_routes_until_activated(client):
    test_client, _state = client

    blocked_response = test_client.get("/api/patients")
    assert blocked_response.status_code == 403
    assert blocked_response.json()["detail"] == "An active placeholder subscription is required"

    status_response = test_client.get("/api/subscription")
    assert status_response.status_code == 200
    assert status_response.json()["status"] == "inactive"
    assert status_response.json()["is_active"] is False

    activation_response = test_client.post(
        "/api/subscription/activate",
        json=build_activation_payload(),
    )
    assert activation_response.status_code == 200
    assert activation_response.json()["status"] == "active"
    assert activation_response.json()["is_active"] is True

    unlocked_response = test_client.get("/api/patients")
    assert unlocked_response.status_code == 200
    assert unlocked_response.json()["items"] == []


def test_subscription_can_be_cancelled_without_storing_card_data(client):
    test_client, _state = client

    activation_response = test_client.post(
        "/api/subscription/activate",
        json=build_activation_payload(),
    )
    assert activation_response.status_code == 200

    current_user = test_client.get("/api/auth/me")
    assert current_user.status_code == 200
    assert current_user.json()["subscription_active"] is True
    assert current_user.json()["subscription_plan_name"] == "CareScript Placeholder Access"

    cancelled_response = test_client.post("/api/subscription/cancel")
    assert cancelled_response.status_code == 200
    assert cancelled_response.json()["status"] == "inactive"
    assert cancelled_response.json()["plan_name"] is None

    blocked_response = test_client.get("/api/patients")
    assert blocked_response.status_code == 403

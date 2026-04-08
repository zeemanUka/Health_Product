def test_profile_settings_can_be_updated_and_exposed(client):
    test_client, _state = client

    initial_response = test_client.get("/api/settings/profile")
    assert initial_response.status_code == 200
    assert initial_response.json() == {
        "display_name": "Alpha Clinician",
        "clinician_title": None,
        "practice_name": None,
    }

    update_response = test_client.patch(
        "/api/settings/profile",
        json={
            "display_name": "Dr Alpha Clinician",
            "clinician_title": "Consultant Physician",
            "practice_name": "Lakeside Clinic",
        },
    )
    assert update_response.status_code == 200
    assert update_response.json() == {
        "display_name": "Dr Alpha Clinician",
        "clinician_title": "Consultant Physician",
        "practice_name": "Lakeside Clinic",
    }

    current_user_response = test_client.get("/api/auth/me")
    assert current_user_response.status_code == 200
    assert current_user_response.json()["display_name"] == "Dr Alpha Clinician"
    assert current_user_response.json()["clinician_title"] == "Consultant Physician"
    assert current_user_response.json()["practice_name"] == "Lakeside Clinic"


def test_operational_settings_can_disable_transforms_and_email(client):
    test_client, _state = client

    initial_response = test_client.get("/api/settings/operations")
    assert initial_response.status_code == 200
    assert initial_response.json() == {
        "transforms_enabled": True,
        "patient_email_enabled": True,
    }

    update_response = test_client.patch(
        "/api/settings/operations",
        json={
            "transforms_enabled": False,
            "patient_email_enabled": False,
        },
    )
    assert update_response.status_code == 200
    assert update_response.json() == {
        "transforms_enabled": False,
        "patient_email_enabled": False,
    }

    current_user_response = test_client.get("/api/auth/me")
    assert current_user_response.status_code == 200
    assert current_user_response.json()["transforms_enabled"] is False
    assert current_user_response.json()["patient_email_enabled"] is False

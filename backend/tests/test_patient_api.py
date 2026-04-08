def build_activation_payload():
    return {
        "cardholder_name": "Dr Ada Okafor",
        "card_number": "4242 4242 4242 4242",
        "expiry_month": 12,
        "expiry_year": 2030,
        "cvc": "123",
        "agreed_to_placeholder_terms": True,
    }


def test_patient_routes_are_scoped_to_current_user(client):
    test_client, state = client
    activation_response = test_client.post(
        "/api/subscription/activate",
        json=build_activation_payload(),
    )
    assert activation_response.status_code == 200

    patient_response = test_client.post(
        "/api/patients",
        json={
            "name": "Jordan Stone",
            "email": "jordan@example.com",
            "tag_names": ["follow-up needed", "diabetes"],
        },
    )
    assert patient_response.status_code == 201
    patient_id = patient_response.json()["id"]

    visit_response = test_client.post(
        f"/api/patients/{patient_id}/visits",
        json={
            "date_of_visit": "2026-04-08",
            "raw_notes": "Discussed blood pressure readings and medication adherence.",
        },
    )
    assert visit_response.status_code == 201
    visit_id = visit_response.json()["id"]

    patient_detail = test_client.get(f"/api/patients/{patient_id}")
    assert patient_detail.status_code == 200
    assert patient_detail.json()["last_visit_at"].startswith("2026-04-08")

    state["clerk_user_id"] = "user_beta"
    state["email"] = "beta@example.com"
    state["first_name"] = "Beta"
    state["last_name"] = "Clinician"
    state["display_name"] = "Beta Clinician"

    second_activation = test_client.post(
        "/api/subscription/activate",
        json=build_activation_payload(),
    )
    assert second_activation.status_code == 200

    assert test_client.get(f"/api/patients/{patient_id}").status_code == 404
    assert test_client.get(f"/api/visits/{visit_id}").status_code == 404
    assert test_client.patch(
        f"/api/patients/{patient_id}",
        json={"name": "Blocked Update"},
    ).status_code == 404
    assert test_client.get("/api/patients").json()["items"] == []


def test_patient_filters_tags_and_last_visit_tracking(client):
    test_client, _state = client
    activation_response = test_client.post(
        "/api/subscription/activate",
        json=build_activation_payload(),
    )
    assert activation_response.status_code == 200

    alice = test_client.post(
        "/api/patients",
        json={
            "name": "Alice Green",
            "email": "alice@example.com",
            "tag_names": ["follow-up needed"],
        },
    )
    assert alice.status_code == 201
    alice_id = alice.json()["id"]

    bob = test_client.post(
        "/api/patients",
        json={
            "name": "Bob Jones",
            "email": "bob@example.com",
            "tag_names": ["routine", "follow-up needed"],
        },
    )
    assert bob.status_code == 201
    bob_id = bob.json()["id"]

    alice_visit = test_client.post(
        f"/api/patients/{alice_id}/visits",
        json={
            "date_of_visit": "2026-04-01",
            "raw_notes": "Reviewed sleep quality and hydration habits.",
        },
    )
    assert alice_visit.status_code == 201

    bob_first_visit = test_client.post(
        f"/api/patients/{bob_id}/visits",
        json={
            "date_of_visit": "2026-03-01",
            "raw_notes": "Routine visit and symptom review.",
        },
    )
    assert bob_first_visit.status_code == 201

    bob_second_visit = test_client.post(
        f"/api/patients/{bob_id}/visits",
        json={
            "date_of_visit": "2026-04-04",
            "raw_notes": "Discussed treatment response and next steps.",
        },
    )
    assert bob_second_visit.status_code == 201
    bob_second_visit_id = bob_second_visit.json()["id"]

    patient_list = test_client.get("/api/patients")
    assert patient_list.status_code == 200
    patient_items = patient_list.json()["items"]
    assert [item["name"] for item in patient_items] == ["Bob Jones", "Alice Green"]

    name_filtered = test_client.get("/api/patients", params={"q": "Alice"})
    assert [item["name"] for item in name_filtered.json()["items"]] == ["Alice Green"]

    tag_filtered = test_client.get(
        "/api/patients",
        params=[("tag", "follow-up needed"), ("tag", "routine")],
    )
    assert [item["name"] for item in tag_filtered.json()["items"]] == ["Bob Jones"]

    date_filtered = test_client.get("/api/patients", params={"from": "2026-04-02"})
    assert [item["name"] for item in date_filtered.json()["items"]] == ["Bob Jones"]

    tags_response = test_client.get("/api/tags")
    assert tags_response.status_code == 200
    assert tags_response.json()["items"] == ["follow-up needed", "routine"]

    delete_visit = test_client.delete(f"/api/visits/{bob_second_visit_id}")
    assert delete_visit.status_code == 204

    updated_bob = test_client.get(f"/api/patients/{bob_id}")
    assert updated_bob.status_code == 200
    assert updated_bob.json()["last_visit_at"].startswith("2026-03-01")

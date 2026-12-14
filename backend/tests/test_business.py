from fastapi.testclient import TestClient


def _register_owner(client: TestClient, email: str = "owner@biz.com") -> tuple[str, int]:
    res = client.post(
        "/api/v1/auth/register-business",
        json={
            "email": email,
            "password": "OwnerPassword123",
            "full_name": "Alex Owner",
            "business_name": "Cedar Dental Studio",
            "category": "Healthcare",
        },
    )
    assert res.status_code == 201
    data = res.json()
    return data["access_token"], data["user"]["business_id"]


def test_business_services_counters_staff_and_isolation(client: TestClient) -> None:
    token1, biz1 = _register_owner(client, "owner1@biz.com")
    token2, biz2 = _register_owner(client, "owner2@biz.com")
    headers1 = {"Authorization": f"Bearer {token1}"}
    headers2 = {"Authorization": f"Bearer {token2}"}

    # Update business profile & settings
    upd = client.patch(
        f"/api/v1/businesses/{biz1}",
        json={"description": "Modern dental care", "address": "42 Cedar Ave"},
        headers=headers1,
    )
    assert upd.status_code == 200
    assert upd.json()["description"] == "Modern dental care"

    settings_upd = client.patch(
        f"/api/v1/businesses/{biz1}/settings",
        json={"max_queue_size": 120, "default_service_minutes": 12},
        headers=headers1,
    )
    assert settings_upd.status_code == 200
    assert settings_upd.json()["max_queue_size"] == 120

    # Create service & counter
    svc = client.post(
        f"/api/v1/businesses/{biz1}/services",
        json={"name": "General Checkup", "code_prefix": "GC", "estimated_minutes": 15},
        headers=headers1,
    )
    assert svc.status_code == 201
    assert svc.json()["code_prefix"] == "GC"

    ctr = client.post(
        f"/api/v1/businesses/{biz1}/counters",
        json={"name": "Desk 1", "counter_number": "C1"},
        headers=headers1,
    )
    assert ctr.status_code == 201
    counter_id = ctr.json()["id"]

    # Create staff member
    staff = client.post(
        f"/api/v1/businesses/{biz1}/staff",
        json={
            "email": "staff1@biz.com",
            "full_name": "Sam Staff",
            "password": "StaffPassword123",
            "counter_id": counter_id,
            "title": "Front Desk",
        },
        headers=headers1,
    )
    assert staff.status_code == 201
    assert staff.json()["counter_name"] == "Desk 1"

    # Cross-tenant isolation: owner2 cannot read or modify biz1
    forbidden = client.get(f"/api/v1/businesses/{biz1}", headers=headers2)
    assert forbidden.status_code == 403

    # Staff can login and read business, but cannot create services
    staff_login = client.post(
        "/api/v1/auth/login",
        json={"email": "staff1@biz.com", "password": "StaffPassword123"},
    )
    assert staff_login.status_code == 200
    staff_headers = {"Authorization": f"Bearer {staff_login.json()['access_token']}"}
    assert client.get(f"/api/v1/businesses/{biz1}", headers=staff_headers).status_code == 200
    assert (
        client.post(
            f"/api/v1/businesses/{biz1}/services",
            json={"name": "Blocked", "code_prefix": "BL"},
            headers=staff_headers,
        ).status_code
        == 403
    )
    assert biz2 != biz1

from fastapi.testclient import TestClient


def test_register_and_login_customer(client: TestClient) -> None:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "alice@example.com",
            "password": "StrongPassword123",
            "full_name": "Alice Customer",
            "phone": "+15550100",
        },
    )
    assert reg.status_code == 201
    data = reg.json()
    assert data["user"]["email"] == "alice@example.com"
    assert data["user"]["role"] == "customer"
    assert data["access_token"]

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {data['access_token']}"})
    assert me.status_code == 200
    assert me.json()["full_name"] == "Alice Customer"

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "alice@example.com", "password": "StrongPassword123"},
    )
    assert login.status_code == 200
    assert login.json()["access_token"]


def test_register_business_owner_creates_business(client: TestClient) -> None:
    res = client.post(
        "/api/v1/auth/register-business",
        json={
            "email": "owner@clinic.com",
            "password": "OwnerPassword123",
            "full_name": "Dr. Maya Lin",
            "business_name": "Oakwood Family Clinic",
            "category": "Healthcare",
            "address": "120 Oak Street",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["user"]["role"] == "business_owner"
    assert data["user"]["business_id"] is not None


def test_duplicate_email_and_bad_password_rejected(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "dup@example.com",
            "password": "Password123",
            "full_name": "Dup User",
        },
    )
    dup = client.post(
        "/api/v1/auth/register",
        json={
            "email": "dup@example.com",
            "password": "Password123",
            "full_name": "Dup User 2",
        },
    )
    assert dup.status_code == 409

    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "dup@example.com", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

from fastapi.testclient import TestClient

from tests.test_queue_engine import _setup_queue_context


def test_analytics_intelligence_and_websockets(client: TestClient) -> None:
    headers, biz_id, queue_id, public_code = _setup_queue_context(client)

    # Create and complete one token, leave one waiting
    j1 = client.post(
        f"/api/v1/public/queues/{public_code}/join",
        json={"customer_name": "Alice"},
    ).json()
    client.post(
        f"/api/v1/public/queues/{public_code}/join",
        json={"customer_name": "Bob"},
    )

    called = client.post(
        f"/api/v1/businesses/{biz_id}/queues/{queue_id}/call-next",
        headers=headers,
    ).json()
    client.post(
        f"/api/v1/businesses/{biz_id}/queues/{queue_id}/tokens/{called['id']}/serve",
        headers=headers,
    )
    client.post(
        f"/api/v1/businesses/{biz_id}/queues/{queue_id}/tokens/{called['id']}/complete",
        headers=headers,
    )

    analytics = client.get(f"/api/v1/businesses/{biz_id}/analytics?days=7", headers=headers)
    assert analytics.status_code == 200
    a_data = analytics.json()
    assert a_data["total_tokens_issued"] == 2
    assert a_data["total_customers_served"] == 1
    assert len(a_data["daily_trends"]) == 7

    intel = client.get(f"/api/v1/businesses/{biz_id}/intelligence", headers=headers)
    assert intel.status_code == 200
    i_data = intel.json()
    assert i_data["active_waiting_count"] == 1
    assert i_data["service_efficiency_percent"] == 100.0
    assert len(i_data["recommendations"]) >= 1

    # Public token tracking & WebSocket snapshot
    tracking = client.get(f"/api/v1/public/tokens/{j1['tracking_token']}")
    assert tracking.status_code == 200
    assert tracking.json()["status"] == "completed"

    with client.websocket_connect(f"/ws/queues/{public_code}") as ws:
        snap = ws.receive_json()
        assert snap["type"] == "queue_snapshot"
        assert snap["queue"]["public_code"] == public_code
        ws.send_text("ping")
        assert ws.receive_text() == "pong"

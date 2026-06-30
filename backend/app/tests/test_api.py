from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.services.ml_models import aiops_engine

client = TestClient(app)

def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "online"
    assert "Gateway" in response.json()["service"]

def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"
    assert response.json()["auth_service"] == "up"

def test_aiops_anomaly_classification():
    # Test Isolation Forest logs parsing capability
    normal_log = "INFO - GET /api/v1/health returned 200 OK in 4ms"
    response = client.post(f"/api/v1/aiops/analyze-log?message={normal_log}&service_name=auth-service")
    assert response.status_code == 200
    assert response.json()["is_anomaly"] is False
    assert response.json()["anomaly_score"] < 0.6

    anomalous_log = "CRITICAL - OutOfMemoryError: Java heap space in payment-service thread 42"
    response = client.post(f"/api/v1/aiops/analyze-log?message={anomalous_log}&service_name=payment-service")
    assert response.status_code == 200
    assert response.json()["is_anomaly"] is True
    assert response.json()["anomaly_score"] > 0.6
    assert response.json()["recommended_action"] is not None

def test_aiops_incident_remediation():
    # Test SRE incident root cause suggestion classifier
    incident_title = "Database connection pool exhausted due to heavy load"
    result = aiops_engine.recommend_remediation(incident_title)
    
    assert result["predicted_root_cause"] == "DB Connection Leak"
    assert "remediation_steps" in result
    assert result["confidence"] > 0.5

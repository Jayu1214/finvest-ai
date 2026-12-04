from fastapi.testclient import TestClient
from app.main import app, startup_event

startup_event()
client = TestClient(app)


def test_api_routes():
    for path in ["/api/health", "/api/overview", "/api/stocks", "/api/stocks/ICICIBANK", "/api/portfolio", "/api/news", "/api/ipos", "/api/mutual-funds", "/api/macro"]:
        res = client.get(path)
        assert res.status_code == 200

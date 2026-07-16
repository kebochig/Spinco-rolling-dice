from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_roll_valid_sides_returns_200_with_result_in_range():
    for sides in range(4, 13):
        response = client.post("/api/roll", json={"sides": sides})
        assert response.status_code == 200
        data = response.json()
        assert data["sides"] == sides
        assert 1 <= data["result"] <= sides


def test_roll_rejects_sides_below_minimum():
    response = client.post("/api/roll", json={"sides": 3})
    assert response.status_code == 422


def test_roll_rejects_sides_above_maximum():
    response = client.post("/api/roll", json={"sides": 13})
    assert response.status_code == 422


def test_roll_rejects_non_integer_sides():
    response = client.post("/api/roll", json={"sides": "six"})
    assert response.status_code == 422

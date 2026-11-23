"""API Uç Noktaları Entegrasyon Testleri."""

from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)


def test_health_check_endpoint():
    """GET /api/health testi."""
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "version" in data


def test_dataset_list_endpoint():
    """GET /api/datasets/humaneval testi."""
    response = client.get("/api/datasets/humaneval?page=1&page_size=10")
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 164
    assert len(data["items"]) == 10
    assert data["page"] == 1


def test_dataset_detail_endpoint():
    """GET /api/datasets/humaneval/{task_id} testi."""
    response = client.get("/api/datasets/humaneval/HumanEval/0")
    assert response.status_code == 200
    data = response.json()
    assert data["task_id"] == "HumanEval/0"
    assert "full_code" in data

    # 404 durumu
    res_404 = client.get("/api/datasets/humaneval/NonExistentTask")
    assert res_404.status_code == 404


def test_graph_generate_endpoint():
    """POST /api/graph/generate testi."""
    payload = {
        "code": "def is_even(n):\n    return n % 2 == 0\n",
        "graph_type": "cfg"
    }
    response = client.post("/api/graph/generate", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["graph_type"] == "cfg"
    assert data["total_nodes"] > 0
    assert data["cyclomatic_complexity"] >= 1


def test_graph_humaneval_endpoint():
    """GET /api/graph/humaneval/{task_id} testi."""
    response = client.get("/api/graph/humaneval/HumanEval/0?graph_type=cfg")
    assert response.status_code == 200
    data = response.json()
    assert data["graph_type"] == "cfg"
    assert data["total_nodes"] > 0


def test_metric_analyze_endpoint():
    """POST /api/metrics/analyze testi."""
    payload = {
        "code": "def add(a, b):\n    return a + b\n"
    }
    response = client.post("/api/metrics/analyze", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["cyclomatic_complexity"] >= 1
    assert "halstead" in data
    assert "maintainability_index" in data


def test_metric_humaneval_endpoint():
    """GET /api/metrics/humaneval/{task_id} testi."""
    response = client.get("/api/metrics/humaneval/HumanEval/0")
    assert response.status_code == 200
    data = response.json()
    assert data["cyclomatic_complexity"] == 5

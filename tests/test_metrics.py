"""
Kod Metrikleri Servisi ve API Birim Testleri (User Story-2).
En az 10 metrik üretimi, Radon, Halstead, Kiviyat ve Blok Histogram testleri.
"""
from fastapi.testclient import TestClient
from backend.services.metric_service import MetricService
from backend.main import app

client = TestClient(app)


def test_metric_service_analysis():
    """MetricService temel Radon ve Halstead analizi testi."""
    code = """
def factorial(n: int) -> int:
    # Faktoriyel hesaplama
    if n <= 1:
        return 1
    return n * factorial(n - 1)
"""
    result = MetricService.analyze_code(code)

    assert result.loc >= 5
    assert result.lloc >= 4
    assert result.comments >= 1
    assert result.cyclomatic_complexity == 2
    assert result.cyclomatic_complexity_rank == "A"
    assert result.maintainability_index > 0
    assert result.halstead.vocabulary > 0
    assert result.halstead.volume > 0
    assert result.cfg_complexity is not None
    assert result.cfg_complexity >= 2


def test_at_least_10_metrics_produced():
    """User Story-2 Kriteri: Koddan en az 10 adet metrik üretildiğini doğrular."""
    code = """
def bubble_sort(arr: list) -> list:
    '''Diziyi siralar'''
    n = len(arr)
    for i in range(n):
        for j in range(0, n - i - 1):
            if arr[j] > arr[j + 1]:
                arr[j], arr[j + 1] = arr[j + 1], arr[j]
    return arr
"""
    result = MetricService.analyze_code(code)

    # 16+ metrik kartı kontrolü
    assert len(result.metric_items) >= 10, f"En az 10 metrik bekleniyordu, bulunan: {len(result.metric_items)}"

    # Spesifik metriklerin varlığını doğrula
    metric_ids = {m.id for m in result.metric_items}
    expected_ids = {
        "loc", "sloc", "lloc", "comments", "comment_ratio",
        "cc", "cfg_cc", "decisions", "loops",
        "mi", "h_volume", "h_difficulty", "h_effort", "h_time", "h_bugs"
    }
    assert expected_ids.issubset(metric_ids), f"Eksik metrikler: {expected_ids - metric_ids}"


def test_kiviyat_and_histogram_data():
    """Kiviyat Radar Grafiği ve Blok Histogram verilerini test eder."""
    code = """
def complex_branching(a, b, c):
    if a > 0:
        if b > 0:
            return a + b
        else:
            return a - b
    elif c > 0:
        return c * 2
    return 0
"""
    result = MetricService.analyze_code(code)

    # Kiviyat eksen sayısı
    assert len(result.kiviyat_data) >= 4
    for k in result.kiviyat_data:
        assert 0.0 <= k.value <= 100.0, f"Kiviyat değeri 0-100 aralığında olmalı: {k.axis}={k.value}"

    # Histogram A-F harf notu varlığı
    assert "A" in result.complexity_histogram
    assert result.cyclomatic_complexity >= 3


def test_metric_api_endpoints():
    """FastAPI Metrik Uç Noktalarını (/api/metrics/*) test eder."""
    code = "def is_even(n):\n    return n % 2 == 0"

    # 1. POST /api/metrics/analyze
    res = client.post("/api/metrics/analyze", json={"code": code})
    assert res.status_code == 200
    data = res.json()
    assert len(data["metric_items"]) >= 10
    assert data["cyclomatic_complexity"] == 1
    assert data["maintainability_rank"] == "A"

    # 2. GET /api/metrics/humaneval/{task_id}
    res_h = client.get("/api/metrics/humaneval/HumanEval/0")
    assert res_h.status_code == 200
    h_data = res_h.json()
    assert h_data["loc"] > 0
    assert len(h_data["metric_items"]) >= 10

    # 3. GET /api/metrics/dataset/summary
    res_s = client.get("/api/metrics/dataset/summary")
    assert res_s.status_code == 200
    s_data = res_s.json()
    assert s_data["total_tasks"] == 164
    assert s_data["avg_loc"] > 0

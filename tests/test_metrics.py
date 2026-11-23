"""Kod Metrikleri Servisi Birim Testleri."""

from backend.services.metric_service import MetricService


def test_metric_service_analysis():
    """MetricService Radon ve Halstead analizi testi."""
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

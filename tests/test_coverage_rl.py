"""
User Story-3 & User Story-4 White-Box Birim ve Entegrasyon Testleri:
RL (Tabular Q-Learning) ile Cover Rate Hesabı ve Test Sayısı Gösterimi.
"""
from fastapi.testclient import TestClient

from backend.main import app
from backend.models.coverage import CoverageAnalyzeRequest
from backend.services.coverage_service import CoverageService
from backend.services.coverage_tracer import extract_executable_lines

client = TestClient(app)


SAMPLE_GRADE_CODE = """def get_student_score(score: int) -> str:
    if score > 100 or score < 0:
        return "Invalid score"
    elif score >= 90:
        return "AA"
    elif score >= 80:
        return "BA"
    elif score >= 70:
        return "BB"
    elif score >= 60:
        return "CB"
    elif score >= 50:
        return "CC"
    else:
        return "FF"
"""

PARTIAL_USER_TEST = """def test_passing_score():
    assert get_student_score(95) == "AA"
"""


def test_executable_line_extraction():
    exec_lines, funcs = extract_executable_lines(SAMPLE_GRADE_CODE)
    assert len(exec_lines) >= 10
    assert len(funcs) == 1
    assert funcs[0]["name"] == "get_student_score"


def test_user_test_only_partial_coverage():
    """Yalnızca kullanıcı test kodu koşulduğunda kısmi kapsama ve kapsanmayan satırlar doğru ölçülmeli."""
    req = CoverageAnalyzeRequest(
        source_code=SAMPLE_GRADE_CODE,
        test_code=PARTIAL_USER_TEST,
        use_rl=False,
    )
    res = CoverageService.analyze(req)

    assert res.entry_point == "get_student_score"
    assert res.user_test_count == 1
    assert res.rl_test_count == 0
    assert res.total_tests == 1
    assert res.passed_tests == 1
    assert 0.0 < res.cover_rate < 60.0
    assert res.uncovered_count > 0
    assert res.covered_count + res.uncovered_count == res.total_executable
    assert res.metadata.get("llm_used") is False


def test_rl_q_learning_improves_cover_rate():
    """Tabular Q-Learning RL ajanı (LLM kullanmadan) başlangıç kapsama oranını artırmalı."""
    req = CoverageAnalyzeRequest(
        source_code=SAMPLE_GRADE_CODE,
        test_code=PARTIAL_USER_TEST,
        use_rl=True,
        rl_episodes=30,
        seed=42,
    )
    res = CoverageService.analyze(req)

    assert res.rl_enabled is True
    assert "Q-Learning" in res.rl_algorithm
    assert res.rl_episodes_run == 30
    assert len(res.rl_history) == 30
    assert len(res.rl_strategies) == 8
    assert res.rl_test_count >= 1
    assert res.total_tests == res.user_test_count + res.rl_test_count
    assert res.cover_rate > res.baseline_cover_rate
    assert res.rl_gain > 0.0
    assert res.cover_rate >= 70.0
    assert "def test_rl_generated_get_student_score" in res.generated_test_code


def test_coverage_analyze_api_endpoint():
    """POST /api/coverage/analyze uç noktası Story-3 & Story-4 şemasını dönmeli."""
    payload = {
        "source_code": SAMPLE_GRADE_CODE,
        "test_code": PARTIAL_USER_TEST,
        "use_rl": True,
        "rl_episodes": 20,
    }
    response = client.post("/api/coverage/analyze", json=payload)
    assert response.status_code == 200
    data = response.json()

    assert data["entry_point"] == "get_student_score"
    assert data["cover_rate"] >= data["baseline_cover_rate"]
    assert data["total_tests"] >= 2
    assert data["covered_count"] > 0
    assert len(data["function_summaries"]) == 1
    assert len(data["line_details"]) == len(SAMPLE_GRADE_CODE.splitlines())
    assert data["metadata"]["llm_used"] is False


def test_humaneval_coverage_api_endpoint():
    """POST /api/coverage/humaneval/HumanEval/0 uç noktası gerçek HumanEval testlerini çalıştırmalı."""
    response = client.post("/api/coverage/humaneval/HumanEval/0?use_rl=true&rl_episodes=15")
    assert response.status_code == 200
    data = response.json()

    assert data["entry_point"] == "has_close_elements"
    assert data["user_test_count"] >= 5
    assert data["cover_rate"] >= 80.0
    assert data["total_tests"] >= data["user_test_count"]
    assert data["passed_tests"] >= 5


def test_coverage_handles_syntax_error_safely():
    """Hatalı kod gönderildiğinde servis çökmeden güvenli yanıt dönmeli."""
    response = client.post(
        "/api/coverage/analyze",
        json={"source_code": "def broken(:\n  pass", "test_code": "", "use_rl": True, "rl_episodes": 10},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["cover_rate"] == 0.0
    assert data["total_executable"] == 0

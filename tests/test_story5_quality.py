"""
User Story-5 White-Box Birim ve Entegrasyon Testleri:
Testlere ait Mutation Score, Test Execution Time ve Compilation Rate değerleri.
"""
from fastapi.testclient import TestClient

from backend.main import app
from backend.models.coverage import CoverageAnalyzeRequest
from backend.services.coverage_service import CoverageService
from backend.services.mutation_service import ASTMutantGenerator, MutationService
from backend.services.test_quality_service import TestQualityService

client = TestClient(app)


CALC_CODE = '''def hesapla(a: int, b: int, islem: str) -> float:
    """Basit hesap makinesi fonksiyonu."""
    if islem == "topla":
        return a + b
    elif islem == "cikar":
        return a - b
    elif islem == "carp" and b != 0:
        return a * b
    return 0
'''

WEAK_TEST = """def test_only_add():
    assert hesapla(2, 3, "topla") == 5
"""

STRONG_TEST = """def test_all_ops():
    assert hesapla(5, 3, "topla") == 8
    assert hesapla(5, 3, "cikar") == 2
    assert hesapla(4, 3, "carp") == 12
    assert hesapla(4, 0, "carp") == 0
    assert hesapla(1, 2, "bilinmeyen") == 0
"""

LOOP_CODE = """def sum_up_to(n: int) -> int:
    total = 0
    i = 0
    while i < n:
        total += i
        i += 1
    return total
"""

LOOP_TEST = """def test_sum():
    assert sum_up_to(5) == 10
    assert sum_up_to(0) == 0
"""


def test_ast_mutant_generator_produces_diverse_operators():
    """AST mutant üreticisi ROR, AOR, LCR, CNR, RVR gibi operatörlerden geçerli mutantlar üretmeli."""
    mutants = ASTMutantGenerator.generate(CALC_CODE, max_mutants=25)
    assert len(mutants) >= 6
    ops = {m.operator for m in mutants}
    assert "ROR" in ops
    assert "AOR" in ops
    assert "LCR" in ops
    # Tüm mutantlar derlenebilir geçerli Python olmalı ve docstring'i değiştirmemeli
    for m in mutants:
        compile(m.code, "<mutant>", "exec")
        assert "Basit hesap makinesi" in m.code


def test_mutation_score_higher_with_strong_tests():
    """Güçlü test paketi zayıf test paketine kıyasla daha yüksek Mutation Score elde etmeli."""
    weak_res = MutationService.run(
        source_code=CALC_CODE,
        test_code=WEAK_TEST,
        rl_test_code="",
        entry_point="hesapla",
        max_mutants=20,
    )
    strong_res = MutationService.run(
        source_code=CALC_CODE,
        test_code=STRONG_TEST,
        rl_test_code="",
        entry_point="hesapla",
        max_mutants=20,
    )

    assert weak_res.total_mutants == strong_res.total_mutants
    assert strong_res.total_mutants >= 6
    assert strong_res.mutation_score > weak_res.mutation_score
    assert strong_res.killed_mutants > weak_res.killed_mutants
    assert len(strong_res.operators) >= 3
    assert strong_res.execution_time_ms >= 0.0


def test_mutation_engine_handles_infinite_loop_timeout():
    """`i += 1` -> `i -= 1` gibi sonsuz döngü üreten mutantlar kilitlenmeden timeout olarak yakalanmalı."""
    res = MutationService.run(
        source_code=LOOP_CODE,
        test_code=LOOP_TEST,
        rl_test_code="",
        entry_point="sum_up_to",
        max_mutants=20,
    )
    assert res.total_mutants >= 3
    assert res.mutation_score > 0.0
    assert res.timeout_mutants >= 1 or res.killed_mutants >= 1


def test_compilation_rate_valid_partial_and_broken():
    """Compilation Rate geçerli, kısmen hatalı ve sözdizimi hatalı kodlarda doğru oran dönmeli."""
    # 1. Tam geçerli kod + testler -> %100
    full_ok = TestQualityService.evaluate_compilation(
        source_code=CALC_CODE,
        test_code=STRONG_TEST,
        rl_test_code='def test_rl():\n    assert hesapla(1, 1, "topla") == 2\n',
    )
    assert full_ok.source_compiled is True
    assert full_ok.compilation_rate == 100.0
    assert full_ok.failed_count == 0
    assert full_ok.compiled_count == full_ok.total_checked

    # 2. İki test fonksiyonundan biri sözdizimi hatalı -> %50
    partial_broken_test = (
        'def test_valid():\n    assert hesapla(1, 2, "topla") == 3\n\n'
        'def test_broken(:\n    assert hesapla(1, 2, "topla") == 3\n'
    )
    partial = TestQualityService.evaluate_compilation(
        source_code=CALC_CODE,
        test_code=partial_broken_test,
        rl_test_code="",
    )
    assert partial.source_compiled is True
    assert partial.total_checked == 2
    assert partial.compiled_count == 1
    assert partial.failed_count == 1
    assert partial.compilation_rate == 50.0
    assert partial.user_compilation_rate == 50.0

    # 3. Kaynak kod bozuk -> %0
    broken_src = TestQualityService.evaluate_compilation(
        source_code="def bozuk(:\n    return 1\n",
        test_code="",
        rl_test_code="",
    )
    assert broken_src.source_compiled is False
    assert broken_src.compilation_rate == 0.0
    assert broken_src.source_error is not None


def test_execution_time_and_story5_integrated_in_coverage_service():
    """CoverageService.analyze Story-5 metriklerini (Mutation Score, Execution Time, Compilation Rate) doldurmalı."""
    req = CoverageAnalyzeRequest(
        source_code=CALC_CODE,
        test_code=STRONG_TEST,
        use_rl=True,
        rl_episodes=15,
        include_story5=True,
        max_mutants=15,
    )
    res = CoverageService.analyze(req)

    assert res.test_quality is not None
    assert 0.0 <= res.mutation_score <= 100.0
    assert res.mutation_score == res.test_quality.mutation.mutation_score
    assert res.mutation_score >= 60.0
    assert res.compilation_rate == 100.0
    assert res.test_execution_time_ms >= 0.0
    et = res.test_quality.execution_time
    assert et.total_test_time_ms == res.test_execution_time_ms
    assert et.max_test_time_ms >= et.min_test_time_ms >= 0.0
    assert len(et.per_test_times) == res.total_tests


def test_quality_analyze_api_endpoint():
    """POST /api/quality/analyze Story-5 API uç noktası beklenen şemayı dönmeli."""
    response = client.post(
        "/api/quality/analyze",
        json={
            "source_code": CALC_CODE,
            "test_code": STRONG_TEST,
            "use_rl": True,
            "rl_episodes": 15,
            "max_mutants": 15,
        },
    )
    assert response.status_code == 200
    data = response.json()

    assert data["entry_point"] == "hesapla"
    assert data["mutation_score"] >= 60.0
    assert data["compilation_rate"] == 100.0
    assert data["test_execution_time_ms"] >= 0.0
    assert data["test_quality"]["mutation"]["total_mutants"] >= 5
    assert data["test_quality"]["compilation"]["source_compiled"] is True
    assert data["metadata"]["llm_used"] is False


def test_quality_humaneval_api_endpoint():
    """POST /api/quality/humaneval/HumanEval/0 gerçek HumanEval problemi üzerinde Story-5 ölçmeli."""
    response = client.post(
        "/api/quality/humaneval/HumanEval/0?use_rl=true&rl_episodes=15&max_mutants=15"
    )
    assert response.status_code == 200
    data = response.json()

    assert data["entry_point"] == "has_close_elements"
    assert data["mutation_score"] >= 50.0
    assert data["compilation_rate"] == 100.0
    assert data["test_execution_time_ms"] >= 0.0
    assert len(data["test_quality"]["mutation"]["mutants"]) >= 3

"""
User Story-5: Test Kalite Metrikleri Controller Katmanı.
Mutation Score, Test Execution Time ve Compilation Rate uç noktaları.
"""
from fastapi import APIRouter, HTTPException, Query

from backend.models.coverage import CoverageAnalyzeRequest
from backend.models.test_quality import (
    TestQualityAnalyzeRequest,
    TestQualityAnalyzeResponse,
    TestQualitySummary,
)
from backend.services.coverage_service import CoverageService
from backend.services.dataset_service import DatasetService

router = APIRouter(prefix="/quality", tags=["Test Quality Metrics (Story-5)"])


@router.post("/analyze", response_model=TestQualityAnalyzeResponse)
def analyze_test_quality(req: TestQualityAnalyzeRequest):
    """
    User Story-5: Verilen proje kodu ve test kodları üzerinde
    Mutation Score, Test Execution Time ve Compilation Rate metriklerini hesaplar.
    """
    try:
        cov_req = CoverageAnalyzeRequest(
            source_code=req.source_code,
            test_code=req.test_code,
            entry_point=req.entry_point,
            use_rl=req.use_rl,
            rl_episodes=req.rl_episodes,
            seed=req.seed,
            include_story5=True,
            max_mutants=req.max_mutants,
        )
        cov = CoverageService.analyze(cov_req)
        return TestQualityAnalyzeResponse(
            entry_point=cov.entry_point,
            cover_rate=cov.cover_rate,
            total_tests=cov.total_tests,
            mutation_score=cov.mutation_score,
            test_execution_time_ms=cov.test_execution_time_ms,
            compilation_rate=cov.compilation_rate,
            test_quality=cov.test_quality or TestQualitySummary(),
            warnings=cov.warnings,
            metadata={
                "llm_used": False,
                "story": "User Story-5: Mutation Score, Test Execution Time & Compilation Rate",
            },
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Test kalite analiz hatası: {exc}") from exc


@router.post("/humaneval/{task_id:path}", response_model=TestQualityAnalyzeResponse)
def analyze_humaneval_test_quality(
    task_id: str,
    use_rl: bool = Query(default=True, description="RL Q-Learning testlerini dahil et"),
    rl_episodes: int = Query(default=25, ge=5, le=80, description="RL bölüm sayısı"),
    max_mutants: int = Query(default=25, ge=5, le=60, description="En fazla mutant sayısı"),
):
    """
    Belirtilen HumanEval görevi üzerinde Story-5 metriklerini
    (Mutation Score, Test Execution Time, Compilation Rate) çalıştırır.
    """
    ds = DatasetService()
    task = ds.get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Görev bulunamadı: {task_id}")

    req = TestQualityAnalyzeRequest(
        source_code=task.full_code,
        test_code=task.test,
        entry_point=task.entry_point,
        use_rl=use_rl,
        rl_episodes=rl_episodes,
        max_mutants=max_mutants,
    )
    return analyze_test_quality(req)

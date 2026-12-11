"""
User Story-3 & Story-4: RL Cover Rate ve Test Sayısı Controller Katmanı.
"""
from fastapi import APIRouter, HTTPException, Query

from backend.models.coverage import CoverageAnalyzeRequest, CoverageAnalysisResponse
from backend.services.coverage_service import CoverageService
from backend.services.dataset_service import DatasetService

router = APIRouter(prefix="/coverage", tags=["RL Coverage (Story-3 & Story-4)"])


@router.post("/analyze", response_model=CoverageAnalysisResponse)
def analyze_coverage(req: CoverageAnalyzeRequest):
    """
    Kullanıcıdan alınan proje kodu ve test kodunu birlikte çalıştırarak
    Tabular Q-Learning RL ajanı ile Cover Rate ve Test Sayısını hesaplar.
    """
    try:
        return CoverageService.analyze(req)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Coverage analiz hatası: {exc}") from exc


@router.post("/humaneval/{task_id:path}", response_model=CoverageAnalysisResponse)
def analyze_humaneval_coverage(
    task_id: str,
    use_rl: bool = Query(default=True, description="RL Q-Learning ajanını etkinleştir"),
    rl_episodes: int = Query(default=25, ge=5, le=80, description="RL bölüm sayısı"),
):
    """
    Belirtilen HumanEval görevinin tam kodu ve test kodları üzerinde
    RL destekli Cover Rate ve Test Sayısı analizini çalıştırır.
    """
    ds = DatasetService()
    task = ds.get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Görev bulunamadı: {task_id}")

    req = CoverageAnalyzeRequest(
        source_code=task.full_code,
        test_code=task.test,
        entry_point=task.entry_point,
        use_rl=use_rl,
        rl_episodes=rl_episodes,
    )
    return CoverageService.analyze(req)

"""
Metrik Denetleyicisi (Metric Controller)
User Story-2 API Uç Noktaları
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from backend.models.metric import CodeMetricsResponse
from backend.services.metric_service import MetricService
from backend.services.dataset_service import DatasetService

router = APIRouter(prefix="/metrics", tags=["Metrics"])
dataset_service = DatasetService()


class AnalyzeRequest(BaseModel):
    code: str = Field(..., description="Analiz edilecek Python kodu")


@router.post("/analyze", response_model=CodeMetricsResponse)
def analyze_metrics(request: AnalyzeRequest):
    """
    Verilen kod için Radon (LOC, LLOC, SLOC, CC, MI) ve Halstead metriklerini hesaplar.
    """
    if not request.code or not request.code.strip():
        raise HTTPException(status_code=400, detail="Kaynak kod boş olamaz.")

    try:
        return MetricService.analyze_code(request.code)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Metrik analizi sırasında hata: {str(e)}")


@router.get("/humaneval/{task_id:path}", response_model=CodeMetricsResponse)
def analyze_humaneval_task_metrics(task_id: str):
    """
    Belirli bir HumanEval görevinin kodunu çekerek tüm metriklerini hesaplar.
    """
    task = dataset_service.get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"HumanEval görevi bulunamadı: {task_id}")

    try:
        return MetricService.analyze_code(task.full_code)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Metrik analizi sırasında hata: {str(e)}")


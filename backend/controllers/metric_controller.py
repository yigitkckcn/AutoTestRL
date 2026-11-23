"""
Metrik Denetleyicisi (Metric Controller)
User Story-2 API Uç Noktaları
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from backend.models.metric import CodeMetricsResponse
from backend.services.metric_service import MetricService

router = APIRouter(prefix="/metrics", tags=["Metrics"])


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

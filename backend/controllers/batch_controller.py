"""
User Story-6: Toplu Test Modülü & Veri Seti Bazlı Rapor Controller Katmanı.
Desteklenen veri setleri: TestGenEvalLite, TestGenEval, HumanEval, 67_Python_Code_Small_DataSet.
"""
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import PlainTextResponse

from backend.models.batch_test import (
    BatchDatasetListResponse,
    BatchTestReportResponse,
    BatchTestRequest,
)
from backend.repositories.benchmark_repository import BenchmarkDatasetRepository
from backend.services.batch_test_service import BatchTestService

router = APIRouter(prefix="/batch", tags=["Batch Testing & Datasets (Story-6)"])


@router.get("/datasets", response_model=BatchDatasetListResponse)
def list_benchmark_datasets():
    """
    Toplu test modülündeki 4 veri setini (TestGenEvalLite, TestGenEval, HumanEval,
    67_Python_Code_Small_DataSet), Dateleake önleme aşamalarını ve çakışma denetimini döner.
    """
    repo = BenchmarkDatasetRepository()
    return BatchDatasetListResponse(
        datasets=repo.list_datasets(),
        leakage_check=repo.check_data_leakage(),
    )


@router.get("/datasets/{dataset_id}/tasks")
def list_dataset_tasks(
    dataset_id: str,
    limit: int = Query(default=20, ge=1, le=200, description="Döndürülecek görev sayısı"),
):
    """Belirtilen veri setindeki görev özetlerini listeler."""
    repo = BenchmarkDatasetRepository()
    info = repo.get_dataset_info(dataset_id)
    if not info:
        raise HTTPException(status_code=404, detail=f"Veri seti bulunamadı: {dataset_id}")
    tasks = repo.get_tasks(info.id, limit=limit)
    return {
        "dataset": info.model_dump(),
        "total": info.total_tasks,
        "items": [
            {
                "task_id": t.task_id,
                "entry_point": t.entry_point,
                "loc": len(t.full_code.splitlines()),
            }
            for t in tasks
        ],
    }


@router.post("/run", response_model=BatchTestReportResponse)
def run_batch_tests(req: BatchTestRequest):
    """
    User Story-6: Seçilen veri setleri üzerinde 3 aşamalı Dateleake önleme protokolüyle
    toplu test yürütür ve veri seti bazlı Coverage, Mutation Score, Süre ve Compilation Rate
    raporu üretir.
    """
    try:
        return BatchTestService.run_batch(req)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Toplu test yürütme hatası: {exc}") from exc


@router.post("/export/csv")
def export_batch_csv(report: BatchTestReportResponse):
    """Mevcut toplu test raporunu UTF-8 CSV formatında indirilebilir olarak döner."""
    csv_text = BatchTestService.export_report_csv(report)
    return PlainTextResponse(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="autotest_rl_batch_{report.run_id}.csv"'
        },
    )

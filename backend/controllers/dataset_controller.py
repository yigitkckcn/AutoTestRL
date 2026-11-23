"""
Veri Seti Denetleyicisi (Dataset Controller)
"""
from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from backend.services.dataset_service import DatasetService
from backend.models.dataset import DatasetListResponse, HumanEvalTask

router = APIRouter(prefix="/datasets", tags=["Datasets"])
dataset_service = DatasetService()


@router.get("/humaneval", response_model=DatasetListResponse)
def get_humaneval_tasks(
    search: Optional[str] = Query(None, description="Arama terimi (ID, fonksiyon adı veya prompt)"),
    page: int = Query(1, ge=1, description="Sayfa no"),
    page_size: int = Query(20, ge=1, le=164, description="Sayfa boyutu")
):
    """
    HumanEval veri setindeki problemleri sayfalanmış olarak listeler.
    """
    items, total = dataset_service.get_tasks(search=search, page=page, page_size=page_size)
    total_pages = (total + page_size - 1) // page_size if page_size > 0 else 1
    return DatasetListResponse(
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        items=items
    )


@router.get("/humaneval/{task_id:path}", response_model=HumanEvalTask)
def get_humaneval_task(task_id: str):
    """
    Belirli bir HumanEval görevinin tüm detaylarını (prompt, çözüm, test) döner.
    """
    task = dataset_service.get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"Görev bulunamadı: {task_id}")
    return task

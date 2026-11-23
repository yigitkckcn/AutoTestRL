"""
HumanEval Veri Seti Modelleri (Entities / DTOs)
"""
from typing import List, Optional
from pydantic import BaseModel, Field, computed_field


class HumanEvalTask(BaseModel):
    """Tek bir HumanEval görevini temsil eden model"""
    task_id: str = Field(..., description="Örn: HumanEval/0")
    prompt: str = Field(..., description="Fonksiyon tanımı, docstring ve importlar")
    canonical_solution: str = Field(..., description="Referans çözüm kodu")
    test: str = Field(..., description="Birim test fonksiyonu (check)")
    entry_point: str = Field(..., description="Ana fonksiyon adı")

    @computed_field
    @property
    def full_code(self) -> str:
        """Çalıştırılabilir tam kaynak kod (prompt + canonical_solution)"""
        return f"{self.prompt}{self.canonical_solution}"


    @property
    def task_number(self) -> int:
        """Görev numarası (örn: 0)"""
        try:
            return int(self.task_id.split("/")[-1])
        except (ValueError, IndexError):
            return 0


class DatasetSummary(BaseModel):
    """Özet liste öğesi"""
    task_id: str
    entry_point: str
    docstring_preview: str
    solution_lines: int


class DatasetListResponse(BaseModel):
    """Sayfalanmış veri seti listesi yanıtı"""
    total: int
    page: int
    page_size: int
    total_pages: int
    items: List[DatasetSummary]

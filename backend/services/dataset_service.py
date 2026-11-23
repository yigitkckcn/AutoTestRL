"""
Veri Seti Servisi (Business Logic Layer)
"""
import ast
import math
from typing import List, Optional, Tuple
from backend.repositories.dataset_repository import HumanEvalRepository
from backend.models.dataset import HumanEvalTask, DatasetSummary, DatasetListResponse


class DatasetService:
    """HumanEval veri seti iş mantığı servisi"""

    def __init__(self, repository: Optional[HumanEvalRepository] = None):
        self.repository = repository or HumanEvalRepository()

    @staticmethod
    def _extract_docstring_preview(prompt: str, max_chars: int = 120) -> str:
        """Prompt içinden docstring özetini çıkarır"""
        try:
            tree = ast.parse(prompt)
            for node in ast.walk(tree):
                if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    doc = ast.get_docstring(node)
                    if doc:
                        clean = " ".join(doc.strip().split())
                        return clean[:max_chars] + ("..." if len(clean) > max_chars else "")
        except Exception:
            pass

        for line in prompt.splitlines():
            s = line.strip().strip("\"' ")
            if s and not s.startswith("def ") and not s.startswith("from ") and not s.startswith("import "):
                return s[:max_chars] + ("..." if len(s) > max_chars else "")
        return "Açıklama bulunamadı."

    def _to_summary(self, task: HumanEvalTask) -> DatasetSummary:
        """HumanEvalTask nesnesini DatasetSummary DTO'suna dönüştürür"""
        preview = self._extract_docstring_preview(task.prompt)
        sol_lines = len([l for l in task.canonical_solution.splitlines() if l.strip()])
        return DatasetSummary(
            task_id=task.task_id,
            entry_point=task.entry_point,
            docstring_preview=preview,
            solution_lines=sol_lines,
        )

    def get_tasks(
        self,
        search: Optional[str] = None,
        page: int = 1,
        page_size: int = 20
    ) -> Tuple[List[DatasetSummary], int]:
        """Sayfalanmış ve filtrelenmiş görev listesini döner"""
        tasks, total = self.repository.get_all(search=search, page=page, page_size=page_size)
        summaries = [self._to_summary(t) for t in tasks]
        return summaries, total

    def get_task_by_id(self, task_id: str) -> Optional[HumanEvalTask]:
        """Görev detayını döner"""
        return self.repository.get_by_id(task_id)

    def get_random_task(self) -> Optional[HumanEvalTask]:
        """Rastgele bir görev döner"""
        return self.repository.get_random()

    def get_full_code_for_task(self, task_id: str) -> Optional[str]:
        """Görevin tam kaynak kodunu (prompt + canonical_solution) döner"""
        task = self.get_task_by_id(task_id)
        if not task:
            return None
        return task.full_code

    def get_total_count(self) -> int:
        return self.repository.count()


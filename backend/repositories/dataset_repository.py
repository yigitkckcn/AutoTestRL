"""HumanEval Veri Seti Deposu (Repository Katmanı).

Tasarım Kalıbı: Singleton Pattern
Thread-safe biçimde data/humaneval.jsonl dosyasını bir defa belleğe yükler ve önbelleğe alır.
"""

import json
import logging
import random
import threading
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from backend.config import get_config
from backend.models.dataset import HumanEvalTask

logger = logging.getLogger(__name__)


class HumanEvalRepository:
    """HumanEval veri setine erişim sağlayan Singleton Repository sınıfı."""

    _instance: Optional["HumanEvalRepository"] = None
    _lock: threading.Lock = threading.Lock()

    def __new__(cls, dataset_path: Optional[Path] = None) -> "HumanEvalRepository":
        with cls._lock:
            if cls._instance is None:
                cls._instance = super().__new__(cls)
                cls._instance._initialized = False
        return cls._instance

    def __init__(self, dataset_path: Optional[Path] = None) -> None:
        if getattr(self, "_initialized", False):
            return

        self._config = get_config()
        self._dataset_path: Path = (
            dataset_path or getattr(self._config, "humaneval_file", None) or (self._config.data_dir / "humaneval.jsonl")
        )
        self._tasks: List[HumanEvalTask] = []
        self._tasks_by_id: Dict[str, HumanEvalTask] = {}
        self._data_lock: threading.RLock = threading.RLock()

        self._load_dataset()
        self._initialized = True

    def _load_dataset(self) -> None:
        """JSONL dosyasından HumanEval verilerini yükler ve belleğe indeksler."""
        if not self._dataset_path.exists():
            logger.warning("Dataset dosyası bulunamadı: %s", self._dataset_path)
            return

        with self._data_lock:
            tasks: List[HumanEvalTask] = []
            tasks_by_id: Dict[str, HumanEvalTask] = {}

            with open(self._dataset_path, "r", encoding="utf-8") as f:
                for line_idx, line in enumerate(f):
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        record = json.loads(line)
                        task = HumanEvalTask(
                            task_id=record["task_id"],
                            prompt=record["prompt"],
                            canonical_solution=record["canonical_solution"],
                            test=record["test"],
                            entry_point=record["entry_point"],
                        )
                        tasks.append(task)
                        tasks_by_id[task.task_id] = task
                        # Ayrıca kısaltılmış '0' formatında da indeksle
                        task_number = task.task_id.split("/")[-1]
                        tasks_by_id[task_number] = task
                    except Exception as e:
                        logger.error(
                            "Satır %d yüklenirken hata oluştu: %s", line_idx, str(e)
                        )

            self._tasks = tasks
            self._tasks_by_id = tasks_by_id
            logger.info("HumanEval veri setinden %d görev yüklendi.", len(self._tasks))

    def count(self) -> int:
        """Toplam görev sayısını döndürür."""
        with self._data_lock:
            return len(self._tasks)

    def get_all_raw_tasks(self) -> List[HumanEvalTask]:
        """Tüm ham görevleri liste olarak döndürür."""
        with self._data_lock:
            return list(self._tasks)


    def get_all(
        self,
        search: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Tuple[List[HumanEvalTask], int]:
        """Arama ve sayfalama kriterlerine göre görev listesini döndürür."""
        with self._data_lock:
            if search:
                query = search.strip().lower()
                filtered = [
                    t
                    for t in self._tasks
                    if query in t.task_id.lower()
                    or query in t.entry_point.lower()
                    or query in t.prompt.lower()
                ]
            else:
                filtered = list(self._tasks)

            total = len(filtered)
            if page < 1:
                page = 1
            if page_size < 1:
                page_size = 20

            start = (page - 1) * page_size
            end = start + page_size
            return filtered[start:end], total

    def get_by_id(self, task_id: str) -> Optional[HumanEvalTask]:
        """Task ID'ye göre görevi döndürür (örn: 'HumanEval/0' veya '0')."""
        with self._data_lock:
            clean_id = task_id.strip()
            # Doğrudan eşleşme
            if clean_id in self._tasks_by_id:
                return self._tasks_by_id[clean_id]

            # 'humaneval/0' -> 'HumanEval/0'
            normalized = f"HumanEval/{clean_id.split('/')[-1]}"
            if normalized in self._tasks_by_id:
                return self._tasks_by_id[normalized]

            # Büyük/küçük harf duyarsız arama
            for tid, task in self._tasks_by_id.items():
                if tid.lower() == clean_id.lower():
                    return task

            return None

    def get_random(self) -> Optional[HumanEvalTask]:
        """Rastgele bir görev döndürür."""
        with self._data_lock:
            if not self._tasks:
                return None
            return random.choice(self._tasks)

"""
User Story-6: Çoklu Veri Seti Deposu (Multi-Dataset Benchmark Repository).
Tasarım Kalıbı: Singleton + Registry Pattern.

4 veri setini Dateleake önleme protokolüne uygun rollerle yönetir:
  1. TestGenEvalLite            -> Aşama 1 (dev_tuning): Geliştirme & RL Ödül Fonksiyonu Ayarlama
  2. TestGenEval                -> Aşama 2 (main_experiment): Ana Deney (Coverage, Mutation, Süre)
  3. HumanEval                  -> Aşama 3 (external_test): Bağımsız Dış Test (Genellenebilirlik)
  4. 67_Python_Code_Small_DataSet -> Aşama 3 (external_test): Bağımsız Dış Test (Genellenebilirlik)
"""
import ast
import hashlib
import json
import logging
import threading
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from backend.config import get_config
from backend.models.batch_test import DataLeakageCheck, DatasetInfo, DatasetRole
from backend.models.dataset import HumanEvalTask
from backend.repositories.dataset_repository import HumanEvalRepository

logger = logging.getLogger(__name__)


DATASET_REGISTRY: List[Dict[str, object]] = [
    {
        "id": "TestGenEvalLite",
        "name": "TestGenEvalLite",
        "aliases": ["testgenevallite", "testgeneval_lite", "lite"],
        "role": "dev_tuning",
        "role_label": "Geliştirme & RL Ödül Ayarlama",
        "stage": 1,
        "stage_label": "Aşama 1 · Dev / Tuning",
        "description": (
            "RL ajanının ödül fonksiyonu ve hiperparametrelerini ayarlamak için "
            "kullanılan geliştirme veri seti (Dateleake koruması için ana deneyden ayrıdır)."
        ),
        "file_name": "testgenevallite.jsonl",
    },
    {
        "id": "TestGenEval",
        "name": "TestGenEval",
        "aliases": ["testgeneval", "testgenevall", "main"],
        "role": "main_experiment",
        "role_label": "Ana Deney & Değerlendirme",
        "stage": 2,
        "stage_label": "Aşama 2 · Ana Deney",
        "description": (
            "Dondurulmuş RL politikası üzerinde Cover Rate, Mutation Score, Test Execution Time "
            "ve Compilation Rate ana deney ölçümlerini yapan temel benchmark veri seti."
        ),
        "file_name": "testgeneval.jsonl",
    },
    {
        "id": "HumanEval",
        "name": "HumanEval",
        "aliases": ["humaneval", "human_eval"],
        "role": "external_test",
        "role_label": "Bağımsız Dış Test (Genellenebilirlik)",
        "stage": 3,
        "stage_label": "Aşama 3 · Bağımsız Dış Test",
        "description": (
            "OpenAI HumanEval (164 problem) — Dondurulmuş RL mekanizmasının farklı bir problem "
            "kümesindeki genellenebilirliğini değerlendiren bağımsız dış test seti."
        ),
        "file_name": "humaneval.jsonl",
    },
    {
        "id": "67_Python_Code_Small_DataSet",
        "name": "67_Python_Code_Small_DataSet",
        "aliases": ["67_python_code_small_dataset", "67_python_code_small", "small67", "67"],
        "role": "external_test",
        "role_label": "Bağımsız Dış Test (Genellenebilirlik)",
        "stage": 3,
        "stage_label": "Aşama 3 · Bağımsız Dış Test",
        "description": (
            "67 adet küçük ölçekli bağımsız Python probleminden oluşan dış test kümesi — "
            "RL ajanının genellenebilirlik performansını bağımsız doğrulamak için kullanılır."
        ),
        "file_name": "67_python_code_small.jsonl",
    },
]


class BenchmarkDatasetRepository:
    """User Story-6 için 4 veri setini yöneten thread-safe Singleton Repository."""

    _instance: Optional["BenchmarkDatasetRepository"] = None
    _lock: threading.Lock = threading.Lock()

    def __new__(cls) -> "BenchmarkDatasetRepository":
        with cls._lock:
            if cls._instance is None:
                cls._instance = super().__new__(cls)
                cls._instance._initialized = False
        return cls._instance

    def __init__(self) -> None:
        if getattr(self, "_initialized", False):
            return

        self._config = get_config()
        self._data_lock = threading.RLock()
        self._tasks_by_dataset: Dict[str, List[HumanEvalTask]] = {}
        self._alias_map: Dict[str, str] = {}

        for meta in DATASET_REGISTRY:
            ds_id = str(meta["id"])
            self._alias_map[ds_id.lower()] = ds_id
            for alias in meta["aliases"]:  # type: ignore[union-attr]
                self._alias_map[str(alias).lower()] = ds_id

        self._load_all()
        self._initialized = True

    def _load_jsonl(self, path: Path) -> List[HumanEvalTask]:
        if not path.exists():
            logger.warning("Veri seti dosyası bulunamadı: %s", path)
            return []
        tasks: List[HumanEvalTask] = []
        with open(path, "r", encoding="utf-8") as f:
            for idx, line in enumerate(f):
                line = line.strip()
                if not line:
                    continue
                try:
                    rec = json.loads(line)
                    tasks.append(
                        HumanEvalTask(
                            task_id=rec["task_id"],
                            prompt=rec["prompt"],
                            canonical_solution=rec["canonical_solution"],
                            test=rec.get("test", ""),
                            entry_point=rec["entry_point"],
                        )
                    )
                except Exception as exc:
                    logger.error("%s satır %d okunamadı: %s", path.name, idx, exc)
        return tasks

    def _load_all(self) -> None:
        with self._data_lock:
            he_repo = HumanEvalRepository()
            for meta in DATASET_REGISTRY:
                ds_id = str(meta["id"])
                file_name = str(meta["file_name"])
                if ds_id == "HumanEval":
                    self._tasks_by_dataset[ds_id] = he_repo.get_all_raw_tasks()
                else:
                    self._tasks_by_dataset[ds_id] = self._load_jsonl(self._config.data_dir / file_name)

    def resolve_dataset_id(self, raw_id: str) -> Optional[str]:
        """Veri seti adını (veya TestGenEvall / 67_Python_Code_Small gibi varyantları) çözümler."""
        key = raw_id.strip().lower()
        return self._alias_map.get(key)

    def list_datasets(self) -> List[DatasetInfo]:
        with self._data_lock:
            infos: List[DatasetInfo] = []
            for meta in DATASET_REGISTRY:
                ds_id = str(meta["id"])
                tasks = self._tasks_by_dataset.get(ds_id, [])
                infos.append(
                    DatasetInfo(
                        id=ds_id,
                        name=str(meta["name"]),
                        role=meta["role"],  # type: ignore[arg-type]
                        role_label=str(meta["role_label"]),
                        stage=int(meta["stage"]),  # type: ignore[arg-type]
                        stage_label=str(meta["stage_label"]),
                        description=str(meta["description"]),
                        total_tasks=len(tasks),
                        file_name=str(meta["file_name"]),
                        available=len(tasks) > 0,
                    )
                )
            return infos

    def get_dataset_info(self, dataset_id: str) -> Optional[DatasetInfo]:
        canonical = self.resolve_dataset_id(dataset_id)
        if not canonical:
            return None
        for info in self.list_datasets():
            if info.id == canonical:
                return info
        return None

    def get_tasks(self, dataset_id: str, limit: Optional[int] = None) -> List[HumanEvalTask]:
        canonical = self.resolve_dataset_id(dataset_id)
        if not canonical:
            return []
        with self._data_lock:
            tasks = list(self._tasks_by_dataset.get(canonical, []))
            if limit is not None and limit > 0:
                return tasks[:limit]
            return tasks

    def check_data_leakage(self) -> DataLeakageCheck:
        """
        4 veri seti arasında yapısal AST kod imzası (SHA-256) ve fonksiyon adı (entry_point)
        çakışması olup olmadığını denetler.
        """
        with self._data_lock:
            seen_hashes: Dict[str, Tuple[str, str]] = {}
            seen_entries: Dict[str, Tuple[str, str]] = {}
            exact_overlaps = 0
            entry_overlaps = 0
            overlap_details: List[str] = []
            checked: List[str] = []
            total_tasks = 0

            for meta in DATASET_REGISTRY:
                ds_id = str(meta["id"])
                checked.append(ds_id)
                for task in self._tasks_by_dataset.get(ds_id, []):
                    total_tasks += 1
                    full_code = task.full_code
                    try:
                        ast_repr = ast.dump(ast.parse(full_code))
                    except SyntaxError:
                        ast_repr = full_code.strip()
                    code_hash = hashlib.sha256(ast_repr.encode("utf-8")).hexdigest()

                    if code_hash in seen_hashes and seen_hashes[code_hash][0] != ds_id:
                        exact_overlaps += 1
                        other_ds, other_tid = seen_hashes[code_hash]
                        if len(overlap_details) < 10:
                            overlap_details.append(
                                f"Kod çakışması: {ds_id}:{task.task_id} == {other_ds}:{other_tid}"
                            )
                    else:
                        seen_hashes[code_hash] = (ds_id, task.task_id)

                    ep_key = task.entry_point.strip().lower()
                    if ep_key in seen_entries and seen_entries[ep_key][0] != ds_id:
                        entry_overlaps += 1
                        other_ds, other_tid = seen_entries[ep_key]
                        if len(overlap_details) < 10:
                            overlap_details.append(
                                f"Fonksiyon adı çakışması: {task.entry_point} ({ds_id} & {other_ds})"
                            )
                    else:
                        seen_entries[ep_key] = (ds_id, task.task_id)

            leakage_free = exact_overlaps == 0 and entry_overlaps == 0
            protocol_summary = (
                "Aşama 1 (TestGenEvalLite: Geliştirme & RL Ödül Ayarı) -> "
                "Aşama 2 (TestGenEval: Ana Deney) -> "
                "Aşama 3 (HumanEval & 67_Python_Code_Small_DataSet: Bağımsız Dış Test). "
                + (
                    "Veri setleri arasında kod veya fonksiyon çakışması tespit edilmedi (Dateleake Yok)."
                    if leakage_free
                    else f"{exact_overlaps} kod, {entry_overlaps} fonksiyon çakışması tespit edildi."
                )
            )
            return DataLeakageCheck(
                leakage_free=leakage_free,
                checked_datasets=checked,
                total_unique_tasks=total_tasks,
                exact_code_overlaps=exact_overlaps,
                entry_point_overlaps=entry_overlaps,
                overlap_details=overlap_details,
                protocol_summary=protocol_summary,
            )

"""HumanEval Repository ve Dataset Service Birim Testleri."""

import pytest
from backend.models.dataset import HumanEvalTask, DatasetSummary, DatasetListResponse
from backend.repositories.dataset_repository import HumanEvalRepository
from backend.services.dataset_service import DatasetService


def test_repository_singleton():
    """HumanEvalRepository Singleton kalıbının doğrulanması."""
    repo1 = HumanEvalRepository()
    repo2 = HumanEvalRepository()
    assert repo1 is repo2
    assert repo1.count() == 164


def test_repository_get_by_id():
    """ID ile görev getirme fonksiyonunun doğrulanması."""
    repo = HumanEvalRepository()
    task = repo.get_by_id("HumanEval/0")
    assert task is not None
    assert task.task_id == "HumanEval/0"
    assert task.entry_point == "has_close_elements"
    assert task.task_number == 0

    # Kısaltılmış ID ile sorgulama
    task_short = repo.get_by_id("0")
    assert task_short is not None
    assert task_short.task_id == "HumanEval/0"

    # Olmayan ID
    task_none = repo.get_by_id("HumanEval/999")
    assert task_none is None


def test_repository_pagination_and_search():
    """Sayfalama ve arama filtreleme testleri."""
    repo = HumanEvalRepository()
    tasks_p1, total = repo.get_all(page=1, page_size=10)
    assert len(tasks_p1) == 10
    assert total == 164

    tasks_search, total_search = repo.get_all(search="separate_paren_groups")
    assert total_search >= 1
    assert any(t.entry_point == "separate_paren_groups" for t in tasks_search)


def test_dataset_service():
    """DatasetService iş mantığının doğrulanması."""
    service = DatasetService()
    summaries, total = service.get_tasks(page=1, page_size=5)
    assert len(summaries) == 5
    assert total == 164
    assert isinstance(summaries[0], DatasetSummary)

    full_code = service.get_full_code_for_task("HumanEval/0")
    assert full_code is not None
    assert "has_close_elements" in full_code

    random_task = service.get_random_task()
    assert random_task is not None
    assert isinstance(random_task, HumanEvalTask)

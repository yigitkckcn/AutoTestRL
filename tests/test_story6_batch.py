"""
User Story-6 White-Box Birim ve Entegrasyon Testleri:
Toplu Test Modülü (TestGenEvalLite, TestGenEval, HumanEval, 67_Python_Code_Small_DataSet),
Dateleake Önleme 3 Aşamalı Protokolü ve Veri Seti Bazlı Raporlama.
"""
from fastapi.testclient import TestClient

from backend.main import app
from backend.models.batch_test import BatchTestRequest
from backend.repositories.benchmark_repository import BenchmarkDatasetRepository
from backend.services.batch_test_service import BatchTestService

client = TestClient(app)


def test_benchmark_repository_loads_all_4_datasets():
    """Repository 4 veri setini doğru görev sayıları ve Dateleake rolleriyle yüklemeli."""
    repo = BenchmarkDatasetRepository()
    datasets = repo.list_datasets()
    by_id = {d.id: d for d in datasets}

    assert len(datasets) == 4
    assert by_id["TestGenEvalLite"].total_tasks == 16
    assert by_id["TestGenEvalLite"].stage == 1
    assert by_id["TestGenEvalLite"].role == "dev_tuning"

    assert by_id["TestGenEval"].total_tasks == 24
    assert by_id["TestGenEval"].stage == 2
    assert by_id["TestGenEval"].role == "main_experiment"

    assert by_id["HumanEval"].total_tasks == 164
    assert by_id["HumanEval"].stage == 3
    assert by_id["HumanEval"].role == "external_test"

    assert by_id["67_Python_Code_Small_DataSet"].total_tasks == 67
    assert by_id["67_Python_Code_Small_DataSet"].stage == 3
    assert by_id["67_Python_Code_Small_DataSet"].role == "external_test"

    # Dokümandaki alternatif yazımlar çözümlenebilmeli
    assert repo.resolve_dataset_id("TestGenEvall") == "TestGenEval"
    assert repo.resolve_dataset_id("67_Python_Code_Small") == "67_Python_Code_Small_DataSet"


def test_zero_data_leakage_across_all_4_datasets():
    """4 veri seti arasında AST kod imzası veya fonksiyon adı çakışması (Dateleake) olmamalı."""
    repo = BenchmarkDatasetRepository()
    leakage = repo.check_data_leakage()

    assert leakage.leakage_free is True
    assert leakage.exact_code_overlaps == 0
    assert leakage.entry_point_overlaps == 0
    assert leakage.total_unique_tasks == 16 + 24 + 164 + 67
    assert len(leakage.checked_datasets) == 4


def test_batch_datasets_api_endpoints():
    """GET /api/batch/datasets ve görev önizleme uç noktası çalışmalı."""
    res = client.get("/api/batch/datasets")
    assert res.status_code == 200
    data = res.json()
    assert len(data["datasets"]) == 4
    assert data["leakage_check"]["leakage_free"] is True

    tasks_res = client.get("/api/batch/datasets/67_Python_Code_Small_DataSet/tasks?limit=10")
    assert tasks_res.status_code == 200
    tasks_data = tasks_res.json()
    assert tasks_data["total"] == 67
    assert len(tasks_data["items"]) == 10

    res_404 = client.get("/api/batch/datasets/UnknownDataset/tasks")
    assert res_404.status_code == 404


def test_batch_run_3_stage_anti_leakage_protocol():
    """3 aşamalı Dateleake önleme protokolü tüm 4 veri setini sırayla değerlendirmeli."""
    req = BatchTestRequest(
        dataset_ids=[
            "67_Python_Code_Small_DataSet",
            "HumanEval",
            "TestGenEval",
            "TestGenEvalLite",
        ],
        sample_size=2,
        use_rl=True,
        rl_episodes=10,
        include_mutation=True,
        max_mutants=8,
        auto_tune_on_lite=True,
        enforce_protocol_order=True,
        seed=42,
    )
    report = BatchTestService.run_batch(req)

    # Aşama sırası garanti edilmeli: Aşama 1 -> Aşama 2 -> Aşama 3
    stages = [ds.stage for ds in report.dataset_reports]
    assert stages == [1, 2, 3, 3]
    assert report.dataset_reports[0].dataset_id == "TestGenEvalLite"
    assert report.dataset_reports[1].dataset_id == "TestGenEval"

    # Aşama 1'de yalnızca TestGenEvalLite üzerinde RL ödül profili seçilip dondurulmuş olmalı
    assert len(report.tuning_candidates) == 3
    selected = [c for c in report.tuning_candidates if c.selected]
    assert len(selected) == 1
    assert report.frozen_rl_config.profile_name == selected[0].profile_name

    # Veri seti bazlı metrikler dolu ve geçerli olmalı
    assert report.leakage_check.leakage_free is True
    assert report.overall_summary.datasets_evaluated == 4
    assert report.overall_summary.total_tasks_evaluated == 8
    assert report.overall_summary.total_tasks_succeeded == 8
    assert report.overall_summary.avg_cover_rate > 0.0
    assert report.overall_summary.avg_compilation_rate == 100.0
    for ds_rep in report.dataset_reports:
        assert ds_rep.tasks_evaluated == 2
        assert ds_rep.tasks_succeeded == 2
        assert 0.0 <= ds_rep.avg_cover_rate <= 100.0
        assert 0.0 <= ds_rep.avg_mutation_score <= 100.0
        assert ds_rep.avg_compilation_rate == 100.0
        assert ds_rep.avg_test_execution_time_ms >= 0.0


def test_batch_run_and_csv_export_api():
    """POST /api/batch/run ve POST /api/batch/export/csv uç noktaları çalışmalı."""
    run_res = client.post(
        "/api/batch/run",
        json={
            "dataset_ids": ["TestGenEvalLite", "TestGenEval"],
            "sample_size": 2,
            "use_rl": True,
            "rl_episodes": 10,
            "include_mutation": True,
            "max_mutants": 8,
            "auto_tune_on_lite": False,
        },
    )
    assert run_res.status_code == 200
    report_json = run_res.json()
    assert len(report_json["dataset_reports"]) == 2
    assert report_json["metadata"]["llm_used"] is False

    csv_res = client.post("/api/batch/export/csv", json=report_json)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "VERI_SETI_OZET" in csv_res.text
    assert "TestGenEvalLite" in csv_res.text
    assert "TestGenEval" in csv_res.text

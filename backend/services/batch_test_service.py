"""
User Story-6: Toplu Test Modülü ve Veri Seti Bazlı Raporlama Servisi.

Dateleake Önleme 3 Aşamalı Protokolü:
  - Aşama 1 (Dev / RL Ödül Ayarlama): Yalnızca `TestGenEvalLite` üzerinde RL ödül
    profilleri değerlendirilir ve en iyi yapılandırma seçilip DONDURULUR.
  - Aşama 2 (Ana Deney): Dondurulmuş RL yapılandırmasıyla `TestGenEval` üzerinde
    Cover Rate, Mutation Score, Test Execution Time ve Compilation Rate ölçülür.
  - Aşama 3 (Bağımsız Dış Test): Genellenebilirliği değerlendirmek için aynı
    dondurulmuş RL yapılandırması `HumanEval` ve `67_Python_Code_Small_DataSet`
    üzerinde hiçbir ayar değişikliği yapmadan çalıştırılır.
"""
import csv
import io
import time
import uuid
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

from backend.models.batch_test import (
    BatchTaskResult,
    BatchTestReportResponse,
    BatchTestRequest,
    DatasetBatchReport,
    OverallBatchSummary,
    RLRewardConfig,
    TuningCandidateResult,
)
from backend.models.coverage import CoverageAnalyzeRequest
from backend.repositories.benchmark_repository import BenchmarkDatasetRepository
from backend.services.coverage_service import CoverageService


# Aşama 1'de (yalnızca TestGenEvalLite üzerinde) test edilecek RL ödül profilleri
RL_TUNING_PROFILES: List[RLRewardConfig] = [
    RLRewardConfig(
        profile_name="Dengeli Q-Learning",
        alpha=0.25,
        gamma=0.85,
        epsilon_start=0.65,
        epsilon_end=0.12,
        reward_new_line=15.0,
        reward_full_cov=25.0,
    ),
    RLRewardConfig(
        profile_name="Keşif Odaklı (Yüksek ε)",
        alpha=0.30,
        gamma=0.88,
        epsilon_start=0.80,
        epsilon_end=0.18,
        reward_new_line=18.0,
        reward_full_cov=30.0,
    ),
    RLRewardConfig(
        profile_name="Hızlı Yakınsama (Yüksek Ödül)",
        alpha=0.35,
        gamma=0.80,
        epsilon_start=0.55,
        epsilon_end=0.10,
        reward_new_line=22.0,
        reward_full_cov=35.0,
    ),
]


class BatchTestService:
    """User Story-6: Çoklu veri seti toplu test ve veri seti bazlı rapor servisi."""

    @classmethod
    def _config_to_dict(cls, cfg: RLRewardConfig) -> Dict[str, float]:
        return {
            "alpha": cfg.alpha,
            "gamma": cfg.gamma,
            "epsilon_start": cfg.epsilon_start,
            "epsilon_end": cfg.epsilon_end,
            "reward_new_line": cfg.reward_new_line,
            "reward_full_cov": cfg.reward_full_cov,
        }

    @classmethod
    def _tune_rl_on_testgenevallite(
        cls,
        repo: BenchmarkDatasetRepository,
        rl_episodes: int,
        seed: Optional[int],
    ) -> Tuple[RLRewardConfig, List[TuningCandidateResult]]:
        """
        Dateleake olmaması için RL ödül/hiperparametre seçimini YALNIZCA
        TestGenEvalLite veri setinin küçük bir geliştirme dilimi üzerinde yapar.
        """
        lite_tasks = repo.get_tasks("TestGenEvalLite", limit=4)
        if not lite_tasks:
            default_cfg = RL_TUNING_PROFILES[0]
            return default_cfg, []

        candidates: List[TuningCandidateResult] = []
        best_idx = 0
        best_score = -1.0

        for idx, profile in enumerate(RL_TUNING_PROFILES):
            cov_rates: List[float] = []
            rl_gains: List[float] = []
            mut_scores: List[float] = []

            for t_i, task in enumerate(lite_tasks):
                req = CoverageAnalyzeRequest(
                    source_code=task.full_code,
                    test_code=task.test,
                    entry_point=task.entry_point,
                    use_rl=True,
                    rl_episodes=min(rl_episodes, 15),
                    include_story5=True,
                    max_mutants=8,
                    seed=(seed + t_i) if seed is not None else None,
                )
                res = CoverageService.analyze(req, rl_config=cls._config_to_dict(profile))
                cov_rates.append(res.cover_rate)
                rl_gains.append(res.rl_gain)
                mut_scores.append(res.mutation_score)

            avg_cov = round(sum(cov_rates) / len(cov_rates), 2)
            avg_gain = round(sum(rl_gains) / len(rl_gains), 2)
            avg_mut = round(sum(mut_scores) / len(mut_scores), 2)
            # Bileşik geliştirme skoru: %55 Cover Rate + %35 Mutation Score + %10 RL Gain
            comp = round(avg_cov * 0.55 + avg_mut * 0.35 + avg_gain * 0.10, 2)

            candidates.append(
                TuningCandidateResult(
                    profile_name=profile.profile_name,
                    config=profile,
                    tasks_evaluated=len(lite_tasks),
                    avg_cover_rate=avg_cov,
                    avg_rl_gain=avg_gain,
                    avg_mutation_score=avg_mut,
                    composite_score=comp,
                    selected=False,
                )
            )
            if comp > best_score:
                best_score = comp
                best_idx = idx

        candidates[best_idx].selected = True
        return candidates[best_idx].config, candidates

    @classmethod
    def _evaluate_dataset(
        cls,
        repo: BenchmarkDatasetRepository,
        dataset_id: str,
        req: BatchTestRequest,
        frozen_cfg: RLRewardConfig,
    ) -> Optional[DatasetBatchReport]:
        info = repo.get_dataset_info(dataset_id)
        if not info:
            return None

        tasks = repo.get_tasks(info.id, limit=req.sample_size)
        ds_t0 = time.perf_counter()
        task_results: List[BatchTaskResult] = []
        cfg_dict = cls._config_to_dict(frozen_cfg)

        for idx, task in enumerate(tasks):
            t0 = time.perf_counter()
            try:
                cov_req = CoverageAnalyzeRequest(
                    source_code=task.full_code,
                    test_code=task.test,
                    entry_point=task.entry_point,
                    use_rl=req.use_rl,
                    rl_episodes=req.rl_episodes,
                    include_story5=req.include_mutation,
                    max_mutants=req.max_mutants,
                    seed=(req.seed + idx) if req.seed is not None else None,
                )
                res = CoverageService.analyze(cov_req, rl_config=cfg_dict)
                killed = (
                    res.test_quality.mutation.killed_mutants
                    + res.test_quality.mutation.timeout_mutants
                    if res.test_quality
                    else 0
                )
                total_mut = res.test_quality.mutation.total_mutants if res.test_quality else 0
                task_results.append(
                    BatchTaskResult(
                        dataset_id=info.id,
                        task_id=task.task_id,
                        entry_point=res.entry_point,
                        cover_rate=res.cover_rate,
                        baseline_cover_rate=res.baseline_cover_rate,
                        rl_gain=res.rl_gain,
                        total_tests=res.total_tests,
                        user_test_count=res.user_test_count,
                        rl_test_count=res.rl_test_count,
                        passed_tests=res.passed_tests,
                        mutation_score=res.mutation_score,
                        killed_mutants=killed,
                        total_mutants=total_mut,
                        test_execution_time_ms=res.test_execution_time_ms,
                        compilation_rate=res.compilation_rate,
                        analysis_elapsed_ms=round((time.perf_counter() - t0) * 1000, 2),
                        status="completed",
                    )
                )
            except Exception as exc:
                task_results.append(
                    BatchTaskResult(
                        dataset_id=info.id,
                        task_id=task.task_id,
                        entry_point=task.entry_point,
                        analysis_elapsed_ms=round((time.perf_counter() - t0) * 1000, 2),
                        status="error",
                        error_message=str(exc),
                    )
                )

        ok_tasks = [t for t in task_results if t.status == "completed"]
        n_ok = len(ok_tasks)
        elapsed_ms = round((time.perf_counter() - ds_t0) * 1000, 2)

        return DatasetBatchReport(
            dataset_id=info.id,
            dataset_name=info.name,
            role=info.role,
            role_label=info.role_label,
            stage=info.stage,
            stage_label=info.stage_label,
            total_available=info.total_tasks,
            tasks_evaluated=len(task_results),
            tasks_succeeded=n_ok,
            tasks_failed=len(task_results) - n_ok,
            avg_cover_rate=round(sum(t.cover_rate for t in ok_tasks) / n_ok, 2) if n_ok else 0.0,
            avg_baseline_cover_rate=round(sum(t.baseline_cover_rate for t in ok_tasks) / n_ok, 2) if n_ok else 0.0,
            avg_rl_gain=round(sum(t.rl_gain for t in ok_tasks) / n_ok, 2) if n_ok else 0.0,
            avg_mutation_score=round(sum(t.mutation_score for t in ok_tasks) / n_ok, 2) if n_ok else 0.0,
            avg_compilation_rate=round(sum(t.compilation_rate for t in ok_tasks) / n_ok, 2) if n_ok else 0.0,
            avg_test_execution_time_ms=round(sum(t.test_execution_time_ms for t in ok_tasks) / n_ok, 3) if n_ok else 0.0,
            total_test_execution_time_ms=round(sum(t.test_execution_time_ms for t in ok_tasks), 3),
            total_tests_generated=sum(t.total_tests for t in ok_tasks),
            total_user_tests=sum(t.user_test_count for t in ok_tasks),
            total_rl_tests=sum(t.rl_test_count for t in ok_tasks),
            total_mutants_killed=sum(t.killed_mutants for t in ok_tasks),
            total_mutants_evaluated=sum(t.total_mutants for t in ok_tasks),
            elapsed_ms=elapsed_ms,
            task_results=task_results,
        )

    @classmethod
    def run_batch(cls, req: BatchTestRequest) -> BatchTestReportResponse:
        """
        Seçilen veri setleri üzerinde (isteğe bağlı olarak Aşama 1->2->3 Dateleake
        önleme protokolüyle) toplu testi yürütür ve veri seti bazlı rapor üretir.
        """
        t0 = time.perf_counter()
        repo = BenchmarkDatasetRepository()
        leakage = repo.check_data_leakage()

        # İstenen veri setlerini çözümle ve tekilleştir
        resolved_ids: List[str] = []
        for raw_id in req.dataset_ids:
            canonical = repo.resolve_dataset_id(raw_id)
            if canonical and canonical not in resolved_ids:
                resolved_ids.append(canonical)

        if not resolved_ids:
            resolved_ids = [d.id for d in repo.list_datasets()]

        # Dateleake protokol sırasını uygula: Aşama 1 -> Aşama 2 -> Aşama 3
        if req.enforce_protocol_order:
            stage_map = {d.id: d.stage for d in repo.list_datasets()}
            resolved_ids.sort(key=lambda ds_id: (stage_map.get(ds_id, 9), ds_id))

        # Aşama 1: RL ödül ayarlaması (YALNIZCA TestGenEvalLite üzerinde)
        tuning_candidates: List[TuningCandidateResult] = []
        frozen_cfg = RL_TUNING_PROFILES[0]
        if req.use_rl and req.auto_tune_on_lite and "TestGenEvalLite" in resolved_ids:
            frozen_cfg, tuning_candidates = cls._tune_rl_on_testgenevallite(
                repo=repo,
                rl_episodes=req.rl_episodes,
                seed=req.seed,
            )

        # Seçilen tüm veri setlerini dondurulmuş RL yapılandırmasıyla değerlendir
        dataset_reports: List[DatasetBatchReport] = []
        for ds_id in resolved_ids:
            report = cls._evaluate_dataset(repo, ds_id, req, frozen_cfg)
            if report is not None:
                dataset_reports.append(report)

        # Genel özet hesaplama
        all_ok: List[BatchTaskResult] = [
            tr
            for dr in dataset_reports
            for tr in dr.task_results
            if tr.status == "completed"
        ]
        n_all = len(all_ok)
        overall = OverallBatchSummary(
            datasets_evaluated=len(dataset_reports),
            total_tasks_evaluated=sum(dr.tasks_evaluated for dr in dataset_reports),
            total_tasks_succeeded=n_all,
            avg_cover_rate=round(sum(t.cover_rate for t in all_ok) / n_all, 2) if n_all else 0.0,
            avg_baseline_cover_rate=round(sum(t.baseline_cover_rate for t in all_ok) / n_all, 2) if n_all else 0.0,
            avg_rl_gain=round(sum(t.rl_gain for t in all_ok) / n_all, 2) if n_all else 0.0,
            avg_mutation_score=round(sum(t.mutation_score for t in all_ok) / n_all, 2) if n_all else 0.0,
            avg_compilation_rate=round(sum(t.compilation_rate for t in all_ok) / n_all, 2) if n_all else 0.0,
            avg_test_execution_time_ms=round(sum(t.test_execution_time_ms for t in all_ok) / n_all, 3) if n_all else 0.0,
            total_test_execution_time_ms=round(sum(t.test_execution_time_ms for t in all_ok), 3),
            total_tests=sum(t.total_tests for t in all_ok),
            total_rl_tests=sum(t.rl_test_count for t in all_ok),
        )

        protocol_mode = (
            "3-Aşamalı Dateleake Korumalı Protokol (TestGenEvalLite Ayar -> TestGenEval Ana Deney -> HumanEval & 67_Python_Code_Small Dış Test)"
            if req.auto_tune_on_lite and req.enforce_protocol_order
            else "Özel Seçimli Toplu Değerlendirme"
        )

        return BatchTestReportResponse(
            run_id=f"batch_{uuid.uuid4().hex[:8]}",
            generated_at=datetime.now(timezone.utc).isoformat(),
            protocol_mode=protocol_mode,
            frozen_rl_config=frozen_cfg,
            tuning_candidates=tuning_candidates,
            leakage_check=leakage,
            dataset_reports=dataset_reports,
            overall_summary=overall,
            total_elapsed_ms=round((time.perf_counter() - t0) * 1000, 2),
            metadata={
                "story": "User Story-6: Multi-Dataset Batch Testing & Anti-Leakage Reporting",
                "llm_used": False,
                "sample_size": req.sample_size,
                "rl_episodes": req.rl_episodes,
                "max_mutants": req.max_mutants,
            },
        )

    @classmethod
    def export_report_csv(cls, report: BatchTestReportResponse) -> str:
        """Veri seti bazlı özet ve görev detaylarını tek bir UTF-8 CSV raporuna dönüştürür."""
        buf = io.StringIO()
        writer = csv.writer(buf)

        writer.writerow([
            "Bolum",
            "Veri Seti",
            "Asama",
            "Rol",
            "Gorev / Ozet",
            "Cover Rate (%)",
            "Baseline Cover (%)",
            "RL Artisi (%)",
            "Mutation Score (%)",
            "Compilation Rate (%)",
            "Test Execution Time (ms)",
            "Toplam Test",
            "RL Test",
        ])

        for ds in report.dataset_reports:
            writer.writerow([
                "VERI_SETI_OZET",
                ds.dataset_name,
                ds.stage_label,
                ds.role_label,
                f"{ds.tasks_evaluated}/{ds.total_available} gorev",
                ds.avg_cover_rate,
                ds.avg_baseline_cover_rate,
                ds.avg_rl_gain,
                ds.avg_mutation_score,
                ds.avg_compilation_rate,
                ds.avg_test_execution_time_ms,
                ds.total_tests_generated,
                ds.total_rl_tests,
            ])

        for ds in report.dataset_reports:
            for tr in ds.task_results:
                writer.writerow([
                    "GOREV_DETAY",
                    ds.dataset_name,
                    ds.stage_label,
                    ds.role_label,
                    f"{tr.task_id} ({tr.entry_point})",
                    tr.cover_rate,
                    tr.baseline_cover_rate,
                    tr.rl_gain,
                    tr.mutation_score,
                    tr.compilation_rate,
                    tr.test_execution_time_ms,
                    tr.total_tests,
                    tr.rl_test_count,
                ])

        return buf.getvalue()

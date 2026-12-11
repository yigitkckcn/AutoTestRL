"""
User Story-3 & Story-4: RL Tabanlı Cover Rate ve Test Sayısı Servisi.
Kullanıcı proje kodu + test kodunu birlikte çalıştırır, ardından Q-Learning RL
ajanı ile kapsama oranını optimize eder ve kapsamlı rapor üretir.
"""
import time
from typing import Dict, List, Optional, Set

from backend.models.coverage import (
    CoverageAnalyzeRequest,
    CoverageAnalysisResponse,
    FunctionCoverageSummary,
    LineCoverageItem,
    RLEpisodeMetric,
    RLStrategyStat,
    TestCaseResult,
)
from backend.services.coverage_tracer import (
    detect_entry_point,
    extract_executable_lines,
    run_traced_subprocess,
)
from backend.services.rl_agent import RLTestCoverageAgent
from backend.services.test_quality_service import TestQualityService


class CoverageService:
    """Kullanıcı test kodu + Tabular Q-Learning RL ajanı ile Cover Rate servisi."""

    @classmethod
    def _build_generated_test_code(
        cls, entry_point: str, rl_tests: List[Dict[str, object]]
    ) -> str:
        if not rl_tests:
            return f"# {entry_point} için ek RL testi gerekmedi veya üretilmedi.\n"

        lines = [
            f"# AutoTest-RL (Tabular Q-Learning) tarafından otomatik üretilen testler",
            f"def test_rl_generated_{entry_point}():",
        ]
        for idx, t in enumerate(rl_tests, start=1):
            call_str = str(t.get("inputs_repr", ""))
            output_str = str(t.get("output_repr", ""))
            raised = bool(t.get("raised", False))
            strategy = str(t.get("strategy", "RL"))
            if raised:
                lines.append(f"    # RL Test #{idx} ({strategy}) — istisna dalı")
                lines.append(f"    try:")
                lines.append(f"        {call_str}")
                lines.append(f"    except Exception:")
                lines.append(f"        pass")
            else:
                lines.append(f"    # RL Test #{idx} ({strategy})")
                lines.append(f"    assert {call_str} == {output_str}")
        return "\n".join(lines) + "\n"

    @classmethod
    def analyze(
        cls,
        req: CoverageAnalyzeRequest,
        rl_config: Optional[Dict[str, float]] = None,
    ) -> CoverageAnalysisResponse:
        t0 = time.perf_counter()

        source_code = req.source_code
        test_code = req.test_code or ""
        entry_point = detect_entry_point(source_code, req.entry_point)
        executable_lines, functions = extract_executable_lines(source_code)
        exec_set: Set[int] = set(executable_lines)

        warnings: List[str] = []
        user_line_hits: Dict[int, int] = {}
        user_test_results: List[TestCaseResult] = []

        # 1. Kullanıcı proje kodu + test kodu birlikte çalıştırma (Baseline Cover Rate)
        if test_code.strip():
            user_run = run_traced_subprocess(
                source_code=source_code,
                test_code=test_code,
                entry_point=entry_point,
                timeout_sec=3.0,
            )
            if user_run.get("error"):
                warnings.append(str(user_run["error"]))
            warnings.extend(user_run.get("warnings", []))

            user_line_hits = {
                ln: cnt
                for ln, cnt in user_run.get("line_hits", {}).items()
                if ln in exec_set
            }
            for item in user_run.get("user_tests", []):
                cov = [ln for ln in item.get("covered_lines", []) if ln in exec_set]
                user_test_results.append(
                    TestCaseResult(
                        id=str(item.get("id", "user_test")),
                        name=str(item.get("name", "Kullanıcı Testi")),
                        source="user",
                        strategy="Kullanıcı Test Kodu",
                        inputs_repr=str(item.get("inputs_repr", "")),
                        output_repr=str(item.get("output_repr", "")),
                        status=item.get("status", "passed"),
                        covered_lines=cov,
                        new_lines_covered=len(cov),
                        reward=0.0,
                        duration_ms=float(item.get("duration_ms", 0.0)),
                        error_message=item.get("error_message"),
                    )
                )

        user_covered_set: Set[int] = set(user_line_hits.keys())
        total_exec = len(executable_lines)
        baseline_cover_rate = (
            round((len(user_covered_set) / total_exec) * 100.0, 2)
            if total_exec > 0
            else 0.0
        )

        # 2. Tabular Q-Learning RL Ajanı (User Story-3)
        rl_covered_set: Set[int] = set()
        rl_line_hits: Dict[int, int] = {}
        rl_test_results: List[TestCaseResult] = []
        rl_raw_tests: List[Dict[str, object]] = []
        rl_history: List[RLEpisodeMetric] = []
        rl_strategies: List[RLStrategyStat] = []
        rl_total_reward = 0.0

        if req.use_rl and total_exec > 0:
            cfg = rl_config or {}
            agent = RLTestCoverageAgent(
                source_code=source_code,
                entry_point=entry_point,
                executable_lines=executable_lines,
                baseline_covered=user_covered_set,
                episodes=req.rl_episodes,
                alpha=float(cfg.get("alpha", 0.25)),
                gamma=float(cfg.get("gamma", 0.85)),
                epsilon_start=float(cfg.get("epsilon_start", 0.65)),
                epsilon_end=float(cfg.get("epsilon_end", 0.12)),
                reward_new_line=float(cfg.get("reward_new_line", 15.0)),
                reward_full_cov=float(cfg.get("reward_full_cov", 25.0)),
                seed=req.seed,
            )
            rl_out = agent.run()
            rl_covered_set = set(rl_out.get("rl_covered_lines", set())) & exec_set
            rl_line_hits = rl_out.get("rl_line_hits", {})
            rl_raw_tests = rl_out.get("rl_tests", [])
            rl_total_reward = float(rl_out.get("total_reward", 0.0))

            for item in rl_raw_tests:
                rl_test_results.append(
                    TestCaseResult(
                        id=str(item["id"]),
                        name=str(item["name"]),
                        source="rl",
                        strategy=str(item.get("strategy", "Q-Learning")),
                        inputs_repr=str(item.get("inputs_repr", "")),
                        output_repr=str(item.get("output_repr", "")),
                        status=item.get("status", "passed"),
                        covered_lines=list(item.get("covered_lines", [])),
                        new_lines_covered=int(item.get("new_lines_covered", 0)),
                        reward=float(item.get("reward", 0.0)),
                        duration_ms=float(item.get("duration_ms", 0.0)),
                        error_message=item.get("error_message"),
                    )
                )

            rl_history = [RLEpisodeMetric(**h) for h in rl_out.get("history", [])]
            rl_strategies = [RLStrategyStat(**s) for s in rl_out.get("strategies", [])]

        # 3. Birleşik (Kullanıcı + RL) Kapsama Sonuçları
        combined_covered_set = user_covered_set | rl_covered_set
        uncovered_set = exec_set - combined_covered_set

        cover_rate = (
            round((len(combined_covered_set) / total_exec) * 100.0, 2)
            if total_exec > 0
            else 0.0
        )
        rl_only_rate = (
            round((len(rl_covered_set) / total_exec) * 100.0, 2)
            if total_exec > 0
            else 0.0
        )
        rl_gain = round(max(0.0, cover_rate - baseline_cover_rate), 2)

        # 4. Satır bazlı detaylar (Emma / ReSharper / auto_test_tool görünümü)
        raw_lines = source_code.splitlines()
        line_details: List[LineCoverageItem] = []
        for idx, line_text in enumerate(raw_lines, start=1):
            is_exec = idx in exec_set
            in_user = idx in user_covered_set
            in_rl = idx in rl_covered_set
            is_cov = in_user or in_rl
            hits = user_line_hits.get(idx, 0) + rl_line_hits.get(idx, 0)

            if in_user and in_rl:
                cov_by = "both"
            elif in_user:
                cov_by = "user"
            elif in_rl:
                cov_by = "rl"
            else:
                cov_by = "none"

            line_details.append(
                LineCoverageItem(
                    line=idx,
                    code=line_text,
                    executable=is_exec,
                    covered=is_cov,
                    hits=hits,
                    covered_by=cov_by,
                )
            )

        # 5. Fonksiyon bazlı kapsama özeti (Resim-1 Emma / Resim-2 ReSharper tablosu)
        function_summaries: List[FunctionCoverageSummary] = []
        for fn in functions:
            fn_exec = [
                ln for ln in executable_lines if fn["line_start"] < ln <= fn["line_end"]
            ]
            fn_cov = [ln for ln in fn_exec if ln in combined_covered_set]
            fn_total = len(fn_exec)
            fn_missed = fn_total - len(fn_cov)
            fn_rate = round((len(fn_cov) / fn_total) * 100.0, 2) if fn_total > 0 else 100.0
            function_summaries.append(
                FunctionCoverageSummary(
                    name=fn["name"],
                    line_start=fn["line_start"],
                    line_end=fn["line_end"],
                    covered_statements=len(fn_cov),
                    missed_statements=fn_missed,
                    total_statements=fn_total,
                    cover_rate=fn_rate,
                )
            )

        if not function_summaries and total_exec > 0:
            function_summaries.append(
                FunctionCoverageSummary(
                    name=entry_point,
                    line_start=1,
                    line_end=len(raw_lines) or 1,
                    covered_statements=len(combined_covered_set),
                    missed_statements=len(uncovered_set),
                    total_statements=total_exec,
                    cover_rate=cover_rate,
                )
            )

        all_tests = user_test_results + rl_test_results
        passed_tests = sum(1 for t in all_tests if t.status == "passed")
        failed_tests = len(all_tests) - passed_tests

        generated_code = cls._build_generated_test_code(entry_point, rl_raw_tests)
        pre_quality_ms = round((time.perf_counter() - t0) * 1000, 2)

        # 6. User Story-5: Mutation Score, Test Execution Time & Compilation Rate
        test_quality = None
        mutation_score = 0.0
        test_exec_time_ms = round(sum(t.duration_ms for t in all_tests), 3)
        compilation_rate = 100.0

        if req.include_story5:
            test_quality = TestQualityService.evaluate(
                source_code=source_code,
                test_code=test_code,
                rl_test_code=generated_code,
                entry_point=entry_point,
                test_cases=all_tests,
                max_mutants=req.max_mutants,
                total_analysis_time_ms=pre_quality_ms,
            )
            mutation_score = test_quality.mutation.mutation_score
            test_exec_time_ms = test_quality.execution_time.total_test_time_ms
            compilation_rate = test_quality.compilation.compilation_rate

        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
        if test_quality is not None:
            test_quality.execution_time.total_analysis_time_ms = elapsed_ms

        return CoverageAnalysisResponse(
            entry_point=entry_point,
            cover_rate=cover_rate,
            baseline_cover_rate=baseline_cover_rate,
            rl_cover_rate=rl_only_rate,
            rl_gain=rl_gain,
            total_tests=len(all_tests),
            user_test_count=len(user_test_results),
            rl_test_count=len(rl_test_results),
            passed_tests=passed_tests,
            failed_tests=failed_tests,
            covered_count=len(combined_covered_set),
            uncovered_count=len(uncovered_set),
            total_executable=total_exec,
            covered_lines=sorted(combined_covered_set),
            uncovered_lines=sorted(uncovered_set),
            user_covered_lines=sorted(user_covered_set),
            rl_covered_lines=sorted(rl_covered_set),
            line_details=line_details,
            function_summaries=function_summaries,
            test_cases=all_tests,
            rl_enabled=req.use_rl,
            rl_algorithm="Tabular Q-Learning (ε-greedy)",
            rl_episodes_run=len(rl_history),
            rl_total_reward=rl_total_reward,
            rl_history=rl_history,
            rl_strategies=rl_strategies,
            generated_test_code=generated_code,
            execution_time_ms=elapsed_ms,
            mutation_score=mutation_score,
            test_execution_time_ms=test_exec_time_ms,
            compilation_rate=compilation_rate,
            test_quality=test_quality,
            warnings=warnings,
            metadata={
                "llm_used": False,
                "story": "User Story-3, Story-4 & Story-5",
            },
        )

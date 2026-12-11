"""
User Story-5: Test Kalite Metrikleri Servisi.
Testlere ait Compilation Rate, Test Execution Time ve Mutation Score
değerlerini hesaplar ve birleşik TestQualitySummary raporu üretir.
"""
import ast
from typing import List, Tuple

from backend.models.coverage import TestCaseResult
from backend.models.test_quality import (
    CompilationSummary,
    CompilationUnitResult,
    ExecutionTimeSummary,
    PerTestTiming,
    TestQualitySummary,
)
from backend.services.mutation_service import MutationService


def _split_top_level_blocks(code_text: str) -> List[Tuple[str, int, str]]:
    """
    Sözdizimi hatası içeren test kodlarını üst düzey bloklara (def / üst düzey satırlar)
    bölerek her bloğun ayrı ayrı derlenebilirliğini ölçmeye olanak tanır.
    Dönüş: [(blok_adı, başlangıç_satırı, blok_kodu), ...]
    """
    lines = code_text.splitlines()
    blocks: List[Tuple[str, int, List[str]]] = []
    current_lines: List[str] = []
    current_start = 1
    current_name = "Blok #1"

    def flush() -> None:
        if current_lines and any(l.strip() and not l.strip().startswith("#") for l in current_lines):
            blocks.append((current_name, current_start, list(current_lines)))

    for idx, line in enumerate(lines, start=1):
        stripped = line.strip()
        is_top_level = len(line) > 0 and not line[0].isspace()
        if is_top_level and stripped and not stripped.startswith("#"):
            if current_lines and (
                stripped.startswith("def ")
                or stripped.startswith("async def ")
                or stripped.startswith("class ")
                or not current_lines[0].lstrip().startswith(("def ", "async def ", "class ", "if ", "for ", "while ", "try:", "with "))
            ):
                flush()
                current_lines = []
            if not current_lines:
                current_start = idx
                if stripped.startswith("def "):
                    fn_part = stripped[4:].split("(")[0].strip() or f"Blok #{len(blocks) + 1}"
                    current_name = fn_part
                else:
                    current_name = f"İfade (L{idx})"
        if current_lines or (stripped and not stripped.startswith("#")):
            current_lines.append(line)

    flush()
    return [(name, start_ln, "\n".join(blk)) for name, start_ln, blk in blocks]


class TestQualityService:
    """User Story-5: Compilation Rate, Test Execution Time ve Mutation Score orkestratörü."""

    @classmethod
    def evaluate_compilation(
        cls,
        source_code: str,
        test_code: str = "",
        rl_test_code: str = "",
    ) -> CompilationSummary:
        """
        Kaynak kod, kullanıcı test birimleri ve RL tarafından üretilen test birimlerinin
        Python bytecode'a derlenme oranını (Compilation Rate %) hesaplar.
        """
        details: List[CompilationUnitResult] = []
        source_compiled = True
        source_error = None

        # 1. Kaynak kod derleme kontrolü
        try:
            src_tree = ast.parse(source_code, filename="<source_code>")
            compile(src_tree, "<source_code>", "exec")
            details.append(
                CompilationUnitResult(
                    id="compile_source",
                    name="Proje Kaynak Kodu",
                    source="source",
                    compiled=True,
                )
            )
        except SyntaxError as exc:
            source_compiled = False
            source_error = f"Satır {exc.lineno or 1}: {exc.msg}"
            details.append(
                CompilationUnitResult(
                    id="compile_source",
                    name="Proje Kaynak Kodu",
                    source="source",
                    compiled=False,
                    error_line=exc.lineno,
                    error_message=exc.msg,
                )
            )

        # 2. Kullanıcı test kodu derleme kontrolü
        user_compiled = 0
        user_total = 0
        if test_code and test_code.strip():
            try:
                t_tree = ast.parse(test_code, filename="<user_test>")
                compile(t_tree, "<user_test>", "exec")

                has_check = any(
                    isinstance(n, ast.FunctionDef) and n.name == "check" for n in t_tree.body
                )
                test_fns = [
                    n for n in t_tree.body
                    if isinstance(n, ast.FunctionDef) and n.name.startswith("test")
                ]

                if has_check:
                    check_fn = next(
                        n for n in t_tree.body
                        if isinstance(n, ast.FunctionDef) and n.name == "check"
                    )
                    asserts = [s for s in check_fn.body if isinstance(s, ast.Assert)]
                    units = asserts if asserts else [check_fn]
                    for idx, stmt in enumerate(units, start=1):
                        user_total += 1
                        try:
                            mod = ast.Module(body=[stmt], type_ignores=[])
                            compile(mod, f"<user_check_{idx}>", "exec")
                            user_compiled += 1
                            details.append(
                                CompilationUnitResult(
                                    id=f"compile_user_{idx}",
                                    name=f"Kullanıcı Test #{idx}",
                                    source="user",
                                    compiled=True,
                                )
                            )
                        except SyntaxError as exc:
                            details.append(
                                CompilationUnitResult(
                                    id=f"compile_user_{idx}",
                                    name=f"Kullanıcı Test #{idx}",
                                    source="user",
                                    compiled=False,
                                    error_line=exc.lineno,
                                    error_message=exc.msg,
                                )
                            )
                elif test_fns:
                    for idx, fn in enumerate(test_fns, start=1):
                        user_total += 1
                        try:
                            mod = ast.Module(body=[fn], type_ignores=[])
                            compile(mod, f"<user_fn_{fn.name}>", "exec")
                            user_compiled += 1
                            details.append(
                                CompilationUnitResult(
                                    id=f"compile_user_{idx}",
                                    name=fn.name,
                                    source="user",
                                    compiled=True,
                                )
                            )
                        except SyntaxError as exc:
                            details.append(
                                CompilationUnitResult(
                                    id=f"compile_user_{idx}",
                                    name=fn.name,
                                    source="user",
                                    compiled=False,
                                    error_line=exc.lineno,
                                    error_message=exc.msg,
                                )
                            )
                else:
                    stmts = [
                        s for s in t_tree.body
                        if not (
                            isinstance(s, ast.Expr)
                            and isinstance(s.value, ast.Constant)
                            and isinstance(s.value.value, str)
                        )
                    ]
                    for idx, stmt in enumerate(stmts, start=1):
                        user_total += 1
                        try:
                            mod = ast.Module(body=[stmt], type_ignores=[])
                            compile(mod, f"<user_stmt_{idx}>", "exec")
                            user_compiled += 1
                            details.append(
                                CompilationUnitResult(
                                    id=f"compile_user_{idx}",
                                    name=f"Kullanıcı İfade #{idx}",
                                    source="user",
                                    compiled=True,
                                )
                            )
                        except SyntaxError as exc:
                            details.append(
                                CompilationUnitResult(
                                    id=f"compile_user_{idx}",
                                    name=f"Kullanıcı İfade #{idx}",
                                    source="user",
                                    compiled=False,
                                    error_line=exc.lineno,
                                    error_message=exc.msg,
                                )
                            )
            except SyntaxError as top_exc:
                # Blok bazlı derleme denemesi: kısmen geçerli test kodunu doğru oranla ölç
                blocks = _split_top_level_blocks(test_code)
                if blocks:
                    for idx, (blk_name, start_ln, blk_code) in enumerate(blocks, start=1):
                        user_total += 1
                        try:
                            compile(ast.parse(blk_code), f"<user_blk_{idx}>", "exec")
                            user_compiled += 1
                            details.append(
                                CompilationUnitResult(
                                    id=f"compile_user_blk_{idx}",
                                    name=blk_name,
                                    source="user",
                                    compiled=True,
                                )
                            )
                        except SyntaxError as blk_exc:
                            err_ln = start_ln + (blk_exc.lineno or 1) - 1
                            details.append(
                                CompilationUnitResult(
                                    id=f"compile_user_blk_{idx}",
                                    name=blk_name,
                                    source="user",
                                    compiled=False,
                                    error_line=err_ln,
                                    error_message=blk_exc.msg,
                                )
                            )
                else:
                    user_total = 1
                    details.append(
                        CompilationUnitResult(
                            id="compile_user_1",
                            name="Kullanıcı Test Kodu",
                            source="user",
                            compiled=False,
                            error_line=top_exc.lineno,
                            error_message=top_exc.msg,
                        )
                    )

        # 3. RL tarafından üretilen test kodunun derleme kontrolü
        rl_compiled = 0
        rl_total = 0
        if rl_test_code and rl_test_code.strip():
            meaningful_rl_lines = [
                l for l in rl_test_code.splitlines()
                if l.strip() and not l.strip().startswith("#")
            ]
            if meaningful_rl_lines:
                try:
                    rl_tree = ast.parse(rl_test_code, filename="<rl_test>")
                    compile(rl_tree, "<rl_test>", "exec")
                    rl_fns = [n for n in rl_tree.body if isinstance(n, ast.FunctionDef)]
                    if rl_fns:
                        stmts = [
                            s for s in rl_fns[0].body
                            if isinstance(s, (ast.Assert, ast.Try))
                        ]
                        units = stmts if stmts else rl_fns
                    else:
                        units = rl_tree.body
                    for idx, stmt in enumerate(units, start=1):
                        rl_total += 1
                        try:
                            mod = ast.Module(body=[stmt], type_ignores=[])
                            compile(mod, f"<rl_unit_{idx}>", "exec")
                            rl_compiled += 1
                            details.append(
                                CompilationUnitResult(
                                    id=f"compile_rl_{idx}",
                                    name=f"RL Test #{idx}",
                                    source="rl",
                                    compiled=True,
                                )
                            )
                        except SyntaxError as exc:
                            details.append(
                                CompilationUnitResult(
                                    id=f"compile_rl_{idx}",
                                    name=f"RL Test #{idx}",
                                    source="rl",
                                    compiled=False,
                                    error_line=exc.lineno,
                                    error_message=exc.msg,
                                )
                            )
                except SyntaxError as exc:
                    rl_total = 1
                    details.append(
                        CompilationUnitResult(
                            id="compile_rl_1",
                            name="RL Üretilen Test Kodu",
                            source="rl",
                            compiled=False,
                            error_line=exc.lineno,
                            error_message=exc.msg,
                        )
                    )

        test_total = user_total + rl_total
        test_compiled = user_compiled + rl_compiled

        if not source_compiled:
            # Kaynak kod derlenemiyorsa test paketi çalışabilir değildir
            total_checked = test_total + 1
            compiled_count = test_compiled
            failed_count = total_checked - compiled_count
            overall_rate = 0.0 if test_total == 0 else round((compiled_count / total_checked) * 100.0, 2)
        elif test_total > 0:
            total_checked = test_total
            compiled_count = test_compiled
            failed_count = test_total - test_compiled
            overall_rate = round((compiled_count / total_checked) * 100.0, 2)
        else:
            # Test kodu yok ama kaynak kod derleniyor
            total_checked = 1
            compiled_count = 1
            failed_count = 0
            overall_rate = 100.0

        user_rate = round((user_compiled / user_total) * 100.0, 2) if user_total > 0 else 100.0
        rl_rate = round((rl_compiled / rl_total) * 100.0, 2) if rl_total > 0 else 100.0

        return CompilationSummary(
            compilation_rate=overall_rate,
            source_compiled=source_compiled,
            source_error=source_error,
            user_compilation_rate=user_rate,
            rl_compilation_rate=rl_rate,
            compiled_count=compiled_count,
            failed_count=failed_count,
            total_checked=total_checked,
            details=details,
        )

    @classmethod
    def evaluate_execution_time(
        cls,
        test_cases: List[TestCaseResult],
        mutation_time_ms: float = 0.0,
        total_analysis_time_ms: float = 0.0,
    ) -> ExecutionTimeSummary:
        """
        Tüm test vakalarının (kullanıcı + RL) yürütme sürelerini istatistiksel olarak özetler.
        """
        per_test: List[PerTestTiming] = [
            PerTestTiming(
                id=tc.id,
                name=tc.name,
                source=tc.source,
                status=tc.status,
                duration_ms=round(float(tc.duration_ms), 3),
            )
            for tc in test_cases
        ]

        durations = [p.duration_ms for p in per_test]
        user_time = round(sum(p.duration_ms for p in per_test if p.source == "user"), 3)
        rl_time = round(sum(p.duration_ms for p in per_test if p.source == "rl"), 3)
        total_test_time = round(sum(durations), 3)
        avg_time = round(total_test_time / len(durations), 3) if durations else 0.0
        min_time = round(min(durations), 3) if durations else 0.0
        max_time = round(max(durations), 3) if durations else 0.0

        return ExecutionTimeSummary(
            total_test_time_ms=total_test_time,
            avg_test_time_ms=avg_time,
            min_test_time_ms=min_time,
            max_test_time_ms=max_time,
            user_tests_time_ms=user_time,
            rl_tests_time_ms=rl_time,
            mutation_time_ms=round(mutation_time_ms, 2),
            total_analysis_time_ms=round(total_analysis_time_ms, 2),
            per_test_times=per_test,
        )

    @classmethod
    def evaluate(
        cls,
        source_code: str,
        test_code: str,
        rl_test_code: str,
        entry_point: str,
        test_cases: List[TestCaseResult],
        max_mutants: int = 25,
        total_analysis_time_ms: float = 0.0,
    ) -> TestQualitySummary:
        """
        Story-5 metriklerinin tamamını hesaplar:
          1. Compilation Rate
          2. Mutation Score
          3. Test Execution Time
        """
        compilation = cls.evaluate_compilation(
            source_code=source_code,
            test_code=test_code,
            rl_test_code=rl_test_code,
        )

        if compilation.source_compiled:
            mutation = MutationService.run(
                source_code=source_code,
                test_code=test_code,
                rl_test_code=rl_test_code,
                entry_point=entry_point,
                max_mutants=max_mutants,
            )
        else:
            mutation = MutationService.run(
                source_code="",
                test_code="",
                rl_test_code="",
                entry_point=entry_point,
                max_mutants=0,
            )

        execution_time = cls.evaluate_execution_time(
            test_cases=test_cases,
            mutation_time_ms=mutation.execution_time_ms,
            total_analysis_time_ms=total_analysis_time_ms + mutation.execution_time_ms,
        )

        return TestQualitySummary(
            mutation=mutation,
            execution_time=execution_time,
            compilation=compilation,
        )

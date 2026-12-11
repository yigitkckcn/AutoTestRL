"""
User Story-5: Test Kalite Metrikleri Modelleri.
Testlere ait Mutation Score, Test Execution Time ve Compilation Rate veri şemaları.
"""
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class MutantDetail(BaseModel):
    """Tek bir AST mutantının yürütme ve öldürülme sonucu."""
    id: str
    operator: str
    operator_label: str
    line: int
    original: str
    mutated: str
    status: Literal["killed", "survived", "timeout", "compile_error"]
    killed_by: Optional[str] = None
    duration_ms: float = 0.0


class OperatorMutationStat(BaseModel):
    """Mutasyon operatörü bazında özet istatistik."""
    operator: str
    label: str
    total: int
    killed: int
    survived: int
    timeout: int
    score: float


class MutationSummary(BaseModel):
    """User Story-5: Mutation Score özeti ve mutant listesi."""
    mutation_score: float = Field(
        default=0.0,
        description="Mutasyon skoru (%) — (Öldürülen + Zaman Aşımı) / Geçerli Mutant * 100",
    )
    total_mutants: int = 0
    killed_mutants: int = 0
    survived_mutants: int = 0
    timeout_mutants: int = 0
    compile_error_mutants: int = 0
    execution_time_ms: float = 0.0
    operators: List[OperatorMutationStat] = Field(default_factory=list)
    mutants: List[MutantDetail] = Field(default_factory=list)


class PerTestTiming(BaseModel):
    """Tek bir test senaryosunun yürütme süresi detayı."""
    id: str
    name: str
    source: Literal["user", "rl"]
    status: Literal["passed", "failed", "error"]
    duration_ms: float = 0.0


class ExecutionTimeSummary(BaseModel):
    """User Story-5: Test Execution Time özet metrikleri."""
    total_test_time_ms: float = 0.0
    avg_test_time_ms: float = 0.0
    min_test_time_ms: float = 0.0
    max_test_time_ms: float = 0.0
    user_tests_time_ms: float = 0.0
    rl_tests_time_ms: float = 0.0
    mutation_time_ms: float = 0.0
    total_analysis_time_ms: float = 0.0
    per_test_times: List[PerTestTiming] = Field(default_factory=list)


class CompilationUnitResult(BaseModel):
    """Tek bir kod/test biriminin derleme (compile) doğrulama sonucu."""
    id: str
    name: str
    source: Literal["source", "user", "rl"]
    compiled: bool
    error_line: Optional[int] = None
    error_message: Optional[str] = None


class CompilationSummary(BaseModel):
    """User Story-5: Compilation Rate özet metrikleri."""
    compilation_rate: float = Field(
        default=100.0,
        description="Derlenebilen test birimi oranı (%)",
    )
    source_compiled: bool = True
    source_error: Optional[str] = None
    user_compilation_rate: float = 100.0
    rl_compilation_rate: float = 100.0
    compiled_count: int = 0
    failed_count: int = 0
    total_checked: int = 0
    details: List[CompilationUnitResult] = Field(default_factory=list)


class TestQualitySummary(BaseModel):
    """User Story-5 bileşik test kalite raporu."""
    mutation: MutationSummary = Field(default_factory=MutationSummary)
    execution_time: ExecutionTimeSummary = Field(default_factory=ExecutionTimeSummary)
    compilation: CompilationSummary = Field(default_factory=CompilationSummary)


class TestQualityAnalyzeRequest(BaseModel):
    """Bağımsız Story-5 (Mutation Score, Execution Time, Compilation Rate) analiz isteği."""
    source_code: str = Field(..., min_length=1, description="Analiz edilecek Python kaynak kodu")
    test_code: str = Field(default="", description="Kullanıcı test kodu (opsiyonel)")
    entry_point: Optional[str] = Field(default=None, description="Hedef fonksiyon adı")
    use_rl: bool = Field(default=True, description="RL Q-Learning ajanının ürettiği testleri dahil et")
    rl_episodes: int = Field(default=25, ge=5, le=80, description="RL bölüm sayısı")
    max_mutants: int = Field(default=25, ge=5, le=60, description="Üretilecek en fazla mutant sayısı")
    seed: Optional[int] = Field(default=42, description="Tekrarlanabilirlik tohumu")


class TestQualityAnalyzeResponse(BaseModel):
    """Bağımsız Story-5 analiz yanıtı."""
    entry_point: str
    cover_rate: float
    total_tests: int
    mutation_score: float
    test_execution_time_ms: float
    compilation_rate: float
    test_quality: TestQualitySummary
    warnings: List[str] = Field(default_factory=list)
    metadata: Dict[str, object] = Field(default_factory=dict)

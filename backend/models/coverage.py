"""
User Story-3 & Story-4: RL ile Cover Rate Hesabı ve Test Sayısı Modelleri.
"""
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

from backend.models.test_quality import TestQualitySummary


class CoverageAnalyzeRequest(BaseModel):
    """Kullanıcıdan alınan proje kodu ve test kodu için analiz isteği."""
    source_code: str = Field(..., min_length=1, description="Analiz edilecek Python proje/uygulama kaynak kodu")
    test_code: str = Field(default="", description="Projeye ait kullanıcı test kodu (opsiyonel)")
    entry_point: Optional[str] = Field(default=None, description="Hedef fonksiyon adı (opsiyonel, otomatik tespit edilir)")
    use_rl: bool = Field(default=True, description="Q-Learning RL ajanını çalıştır")
    rl_episodes: int = Field(default=25, ge=5, le=80, description="RL ajanının çalıştıracağı bölüm (episode) sayısı")
    seed: Optional[int] = Field(default=42, description="Tekrarlanabilirlik için opsiyonel rastgele tohum")
    include_story5: bool = Field(default=True, description="User Story-5 (Mutation Score, Execution Time, Compilation Rate) hesapla")
    max_mutants: int = Field(default=25, ge=5, le=60, description="Story-5 mutasyon analizi için en fazla mutant sayısı")


class LineCoverageItem(BaseModel):
    """Satır bazlı kapsama (coverage) detayı."""
    line: int
    code: str
    executable: bool
    covered: bool
    hits: int = 0
    covered_by: Literal["none", "user", "rl", "both"] = "none"


class FunctionCoverageSummary(BaseModel):
    """Emma / ReSharper tarzı fonksiyon bazlı kapsama özeti."""
    name: str
    line_start: int
    line_end: int
    covered_statements: int
    missed_statements: int
    total_statements: int
    cover_rate: float


class TestCaseResult(BaseModel):
    """Tek bir kullanıcı veya RL test senaryosunun yürütme sonucu."""
    id: str
    name: str
    source: Literal["user", "rl"]
    strategy: str = ""
    inputs_repr: str = ""
    output_repr: str = ""
    status: Literal["passed", "failed", "error"]
    covered_lines: List[int] = Field(default_factory=list)
    new_lines_covered: int = 0
    reward: float = 0.0
    duration_ms: float = 0.0
    error_message: Optional[str] = None


class RLEpisodeMetric(BaseModel):
    """RL Q-Learning ajanının bölüm bazlı öğrenme izi."""
    episode: int
    action: str
    action_label: str
    reward: float
    cumulative_coverage: float
    epsilon: float
    new_lines: int


class RLStrategyStat(BaseModel):
    """Q-Table aksiyon strateji özeti."""
    action: str
    label: str
    selections: int
    avg_reward: float
    q_value: float
    lines_discovered: int


class CoverageAnalysisResponse(BaseModel):
    """User Story-3 & Story-4 birleşik kapsama ve test sayısı raporu."""
    entry_point: str
    # Story-3 & Story-4 temel KPI değerleri
    cover_rate: float = Field(..., description="Toplam satır kapsama oranı (%)")
    baseline_cover_rate: float = Field(..., description="Yalnızca kullanıcı test kodu ile elde edilen başlangıç kapsama oranı (%)")
    rl_cover_rate: float = Field(..., description="Yalnızca RL ajanının tek başına ulaştığı kapsama oranı (%)")
    rl_gain: float = Field(..., description="RL ajanının başlangıç oranına eklediği kapsama artışı (%)")

    total_tests: int = Field(..., description="Toplam test sayısı (Kullanıcı + RL)")
    user_test_count: int = Field(..., description="Kullanıcı test kodu içindeki test/assert sayısı")
    rl_test_count: int = Field(..., description="RL ajanı tarafından üretilen etkili test sayısı")
    passed_tests: int = 0
    failed_tests: int = 0

    covered_count: int = Field(..., description="Kapsanan yürütülebilir satır sayısı")
    uncovered_count: int = Field(..., description="Kapsanmayan yürütülebilir satır sayısı")
    total_executable: int = Field(..., description="Toplam yürütülebilir satır sayısı")

    covered_lines: List[int] = Field(default_factory=list)
    uncovered_lines: List[int] = Field(default_factory=list)
    user_covered_lines: List[int] = Field(default_factory=list)
    rl_covered_lines: List[int] = Field(default_factory=list)

    line_details: List[LineCoverageItem] = Field(default_factory=list)
    function_summaries: List[FunctionCoverageSummary] = Field(default_factory=list)
    test_cases: List[TestCaseResult] = Field(default_factory=list)

    # RL şeffaflık ve öğrenme metrikleri
    rl_enabled: bool = True
    rl_algorithm: str = "Tabular Q-Learning (ε-greedy)"
    rl_episodes_run: int = 0
    rl_total_reward: float = 0.0
    rl_history: List[RLEpisodeMetric] = Field(default_factory=list)
    rl_strategies: List[RLStrategyStat] = Field(default_factory=list)

    generated_test_code: str = ""
    execution_time_ms: float = 0.0
    # User Story-5: Mutation Score, Test Execution Time ve Compilation Rate
    mutation_score: float = Field(default=0.0, description="Story-5: Mutasyon skoru (%)")
    test_execution_time_ms: float = Field(default=0.0, description="Story-5: Toplam test yürütme süresi (ms)")
    compilation_rate: float = Field(default=100.0, description="Story-5: Test derleme başarı oranı (%)")
    test_quality: Optional[TestQualitySummary] = Field(
        default=None,
        description="Story-5: Detaylı mutasyon, yürütme süresi ve derleme oranı raporu",
    )
    warnings: List[str] = Field(default_factory=list)
    metadata: Dict[str, object] = Field(default_factory=dict)

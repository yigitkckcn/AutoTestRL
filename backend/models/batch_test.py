"""
User Story-6: Toplu Test Modülü ve Veri Seti Bazlı Raporlama Modelleri.
Desteklenen veri setleri ve Dateleake önleme rolleri:
  - TestGenEvalLite (Aşama 1: Geliştirme & RL Ödül Fonksiyonu Ayarlama)
  - TestGenEval (Aşama 2: Ana Deney — Coverage, Mutation Score, Süre, Compilation Rate)
  - HumanEval (Aşama 3: Bağımsız Dış Test — Genellenebilirlik)
  - 67_Python_Code_Small_DataSet (Aşama 3: Bağımsız Dış Test — Genellenebilirlik)
"""
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


DatasetRole = Literal["dev_tuning", "main_experiment", "external_test"]


class DatasetInfo(BaseModel):
    """Toplu test için kayıtlı bir veri setinin meta bilgileri ve Dateleake rolü."""
    id: str
    name: str
    role: DatasetRole
    role_label: str
    stage: int = Field(..., ge=1, le=3, description="Anti-Dateleake protokol aşaması (1-3)")
    stage_label: str
    description: str
    total_tasks: int
    file_name: str
    available: bool = True


class DataLeakageCheck(BaseModel):
    """4 veri seti arasındaki veri sızıntısı (Data Leakage) doğrulama raporu."""
    leakage_free: bool = True
    checked_datasets: List[str] = Field(default_factory=list)
    total_unique_tasks: int = 0
    exact_code_overlaps: int = 0
    entry_point_overlaps: int = 0
    overlap_details: List[str] = Field(default_factory=list)
    protocol_summary: str = ""


class RLRewardConfig(BaseModel):
    """Tabular Q-Learning RL ajanının ödül fonksiyonu ve hiperparametre yapılandırması."""
    profile_name: str = "Dengeli (Varsayılan)"
    alpha: float = 0.25
    gamma: float = 0.85
    epsilon_start: float = 0.65
    epsilon_end: float = 0.12
    reward_new_line: float = 15.0
    reward_full_cov: float = 25.0


class TuningCandidateResult(BaseModel):
    """Aşama 1'de yalnızca TestGenEvalLite üzerinde denenen RL ödül profili sonucu."""
    profile_name: str
    config: RLRewardConfig
    tasks_evaluated: int
    avg_cover_rate: float
    avg_rl_gain: float
    avg_mutation_score: float
    composite_score: float
    selected: bool = False


class BatchTaskResult(BaseModel):
    """Toplu testte tek bir görevin Cover Rate, Mutation Score, Süre ve Compilation Rate sonucu."""
    dataset_id: str
    task_id: str
    entry_point: str
    cover_rate: float = 0.0
    baseline_cover_rate: float = 0.0
    rl_gain: float = 0.0
    total_tests: int = 0
    user_test_count: int = 0
    rl_test_count: int = 0
    passed_tests: int = 0
    mutation_score: float = 0.0
    killed_mutants: int = 0
    total_mutants: int = 0
    test_execution_time_ms: float = 0.0
    compilation_rate: float = 100.0
    analysis_elapsed_ms: float = 0.0
    status: Literal["completed", "error"] = "completed"
    error_message: Optional[str] = None


class DatasetBatchReport(BaseModel):
    """Tek bir veri seti için toplu test özet raporu (User Story-6 veri seti bazlı rapor)."""
    dataset_id: str
    dataset_name: str
    role: DatasetRole
    role_label: str
    stage: int
    stage_label: str
    total_available: int
    tasks_evaluated: int
    tasks_succeeded: int
    tasks_failed: int
    avg_cover_rate: float = 0.0
    avg_baseline_cover_rate: float = 0.0
    avg_rl_gain: float = 0.0
    avg_mutation_score: float = 0.0
    avg_compilation_rate: float = 100.0
    avg_test_execution_time_ms: float = 0.0
    total_test_execution_time_ms: float = 0.0
    total_tests_generated: int = 0
    total_user_tests: int = 0
    total_rl_tests: int = 0
    total_mutants_killed: int = 0
    total_mutants_evaluated: int = 0
    elapsed_ms: float = 0.0
    task_results: List[BatchTaskResult] = Field(default_factory=list)


class OverallBatchSummary(BaseModel):
    """Tüm seçili veri setleri genelinde toplu özet."""
    datasets_evaluated: int = 0
    total_tasks_evaluated: int = 0
    total_tasks_succeeded: int = 0
    avg_cover_rate: float = 0.0
    avg_baseline_cover_rate: float = 0.0
    avg_rl_gain: float = 0.0
    avg_mutation_score: float = 0.0
    avg_compilation_rate: float = 100.0
    avg_test_execution_time_ms: float = 0.0
    total_test_execution_time_ms: float = 0.0
    total_tests: int = 0
    total_rl_tests: int = 0


class BatchTestRequest(BaseModel):
    """User Story-6 toplu test çalıştırma isteği."""
    dataset_ids: List[str] = Field(
        default_factory=lambda: [
            "TestGenEvalLite",
            "TestGenEval",
            "HumanEval",
            "67_Python_Code_Small_DataSet",
        ],
        description="Toplu test edilecek veri seti kimlikleri",
    )
    sample_size: Optional[int] = Field(
        default=5,
        ge=1,
        le=200,
        description="Her veri setinden test edilecek görev sayısı (None ise tamamı)",
    )
    use_rl: bool = Field(default=True, description="Tabular Q-Learning RL ajanını çalıştır")
    rl_episodes: int = Field(default=15, ge=5, le=60, description="Görev başına RL bölüm sayısı")
    include_mutation: bool = Field(default=True, description="Story-5 mutasyon analizini dahil et")
    max_mutants: int = Field(default=12, ge=5, le=40, description="Görev başına en fazla mutant")
    auto_tune_on_lite: bool = Field(
        default=True,
        description="Dateleake protokolü: Aşama 1'de RL ödül profilini yalnızca TestGenEvalLite üzerinde seçip dondur",
    )
    enforce_protocol_order: bool = Field(
        default=True,
        description="Veri setlerini Aşama 1 -> Aşama 2 -> Aşama 3 sırasında değerlendir",
    )
    seed: Optional[int] = Field(default=42, description="Tekrarlanabilirlik tohumu")


class BatchTestReportResponse(BaseModel):
    """User Story-6 tam toplu test raporu."""
    run_id: str
    generated_at: str
    protocol_mode: str
    frozen_rl_config: RLRewardConfig
    tuning_candidates: List[TuningCandidateResult] = Field(default_factory=list)
    leakage_check: DataLeakageCheck
    dataset_reports: List[DatasetBatchReport] = Field(default_factory=list)
    overall_summary: OverallBatchSummary = Field(default_factory=OverallBatchSummary)
    total_elapsed_ms: float = 0.0
    metadata: Dict[str, object] = Field(default_factory=dict)


class BatchDatasetListResponse(BaseModel):
    """GET /api/batch/datasets yanıtı."""
    datasets: List[DatasetInfo]
    leakage_check: DataLeakageCheck

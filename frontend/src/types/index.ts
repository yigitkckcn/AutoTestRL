export interface Task {
  task_id: string;
  entry_point: string;
  prompt: string;
  canonical_solution: string;
  test: string;
  full_code: string;
  docstring: string;
  complexity: number;
  difficulty: 'Kolay' | 'Orta' | 'Zor';
  loc: number;
}

export type GraphMode = 'cfg' | 'ast';
export type LayoutDirection = 'TB' | 'LR';

export type NodeType =
  | 'entry'
  | 'decision'
  | 'statement'
  | 'loop'
  | 'return'
  | 'exit'
  | 'ast';

export type BranchType = 'true' | 'false' | 'normal' | 'loop';

export interface GraphNodeData {
  label: string;
  nodeType: NodeType;
  code: string;
  lineStart: number;
  lineEnd: number;
  statements?: string[];
  condition?: string;
  astType?: string;
  astValue?: string;
  astDepth?: number;
  isExit?: boolean;
  docstring?: string;
  [key: string]: unknown;
}

export interface GraphEdgeData {
  branchType: BranchType;
  label?: string;
  condition?: string;
  [key: string]: unknown;
}

export interface GraphMetrics {
  cyclomaticComplexity: number;
  nodesCount: number;
  edgesCount: number;
  loc: number;
  sloc: number;
  decisionCount: number;
  loopCount: number;
  functionCount: number;
}

export interface GraphData {
  nodes: Array<{
    id: string;
    type: string;
    data: GraphNodeData;
    position: { x: number; y: number };
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    type?: string;
    label?: string;
    data?: GraphEdgeData;
    animated?: boolean;
    style?: Record<string, unknown>;
  }>;
  metrics: GraphMetrics;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

// User Story-2: Metrik Tipleri
export interface MetricItem {
  id: string;
  name: string;
  value: string | number;
  unit: string;
  description: string;
  category: 'lines' | 'complexity' | 'maintainability' | 'halstead';
  status: 'good' | 'warning' | 'danger' | 'normal';
}

export interface KiviyatMetric {
  axis: string;
  value: number;
  raw_value: string;
  ideal: number;
}

export interface HalsteadData {
  h1: number;
  h2: number;
  N1: number;
  N2: number;
  vocabulary: number;
  length: number;
  calculated_length: number;
  volume: number;
  difficulty: number;
  effort: number;
  time: number;
  bugs: number;
}

export interface CodeMetricsResponse {
  loc: number;
  lloc: number;
  sloc: number;
  comments: number;
  blank: number;
  comment_ratio: number;
  cyclomatic_complexity: number;
  cyclomatic_complexity_rank: string;
  cfg_complexity?: number;
  decision_count: number;
  loop_count: number;
  function_count: number;
  maintainability_index: number;
  maintainability_rank: string;
  halstead: HalsteadData;
  kiviyat_data: KiviyatMetric[];
  complexity_histogram: Record<string, number>;
  metric_items: MetricItem[];
  metadata: Record<string, unknown>;
}

// User Story-3 & Story-4: RL Cover Rate & Test Sayısı Tipleri
export interface LineCoverageItem {
  line: number;
  code: string;
  executable: boolean;
  covered: boolean;
  hits: number;
  covered_by: 'none' | 'user' | 'rl' | 'both';
}

export interface FunctionCoverageSummary {
  name: string;
  line_start: number;
  line_end: number;
  covered_statements: number;
  missed_statements: number;
  total_statements: number;
  cover_rate: number;
}

export interface TestCaseResult {
  id: string;
  name: string;
  source: 'user' | 'rl';
  strategy: string;
  inputs_repr: string;
  output_repr: string;
  status: 'passed' | 'failed' | 'error';
  covered_lines: number[];
  new_lines_covered: number;
  reward: number;
  duration_ms: number;
  error_message?: string | null;
}

export interface RLEpisodeMetric {
  episode: number;
  action: string;
  action_label: string;
  reward: number;
  cumulative_coverage: number;
  epsilon: number;
  new_lines: number;
}

export interface RLStrategyStat {
  action: string;
  label: string;
  selections: number;
  avg_reward: number;
  q_value: number;
  lines_discovered: number;
}

export interface CoverageAnalysisResponse {
  entry_point: string;
  cover_rate: number;
  baseline_cover_rate: number;
  rl_cover_rate: number;
  rl_gain: number;
  total_tests: number;
  user_test_count: number;
  rl_test_count: number;
  passed_tests: number;
  failed_tests: number;
  covered_count: number;
  uncovered_count: number;
  total_executable: number;
  covered_lines: number[];
  uncovered_lines: number[];
  user_covered_lines: number[];
  rl_covered_lines: number[];
  line_details: LineCoverageItem[];
  function_summaries: FunctionCoverageSummary[];
  test_cases: TestCaseResult[];
  rl_enabled: boolean;
  rl_algorithm: string;
  rl_episodes_run: number;
  rl_total_reward: number;
  rl_history: RLEpisodeMetric[];
  rl_strategies: RLStrategyStat[];
  generated_test_code: string;
  execution_time_ms: number;
  // User Story-5: Mutation Score, Test Execution Time ve Compilation Rate
  mutation_score?: number;
  test_execution_time_ms?: number;
  compilation_rate?: number;
  test_quality?: TestQualitySummary | null;
  warnings: string[];
  metadata: Record<string, unknown>;
}

// User Story-5: Mutation Score, Test Execution Time & Compilation Rate Tipleri
export interface MutantDetail {
  id: string;
  operator: string;
  operator_label: string;
  line: number;
  original: string;
  mutated: string;
  status: 'killed' | 'survived' | 'timeout' | 'compile_error';
  killed_by?: string | null;
  duration_ms: number;
}

export interface OperatorMutationStat {
  operator: string;
  label: string;
  total: number;
  killed: number;
  survived: number;
  timeout: number;
  score: number;
}

export interface MutationSummary {
  mutation_score: number;
  total_mutants: number;
  killed_mutants: number;
  survived_mutants: number;
  timeout_mutants: number;
  compile_error_mutants: number;
  execution_time_ms: number;
  operators: OperatorMutationStat[];
  mutants: MutantDetail[];
}

export interface PerTestTiming {
  id: string;
  name: string;
  source: 'user' | 'rl';
  status: 'passed' | 'failed' | 'error';
  duration_ms: number;
}

export interface ExecutionTimeSummary {
  total_test_time_ms: number;
  avg_test_time_ms: number;
  min_test_time_ms: number;
  max_test_time_ms: number;
  user_tests_time_ms: number;
  rl_tests_time_ms: number;
  mutation_time_ms: number;
  total_analysis_time_ms: number;
  per_test_times: PerTestTiming[];
}

export interface CompilationUnitResult {
  id: string;
  name: string;
  source: 'source' | 'user' | 'rl';
  compiled: boolean;
  error_line?: number | null;
  error_message?: string | null;
}

export interface CompilationSummary {
  compilation_rate: number;
  source_compiled: boolean;
  source_error?: string | null;
  user_compilation_rate: number;
  rl_compilation_rate: number;
  compiled_count: number;
  failed_count: number;
  total_checked: number;
  details: CompilationUnitResult[];
}

export interface TestQualitySummary {
  mutation: MutationSummary;
  execution_time: ExecutionTimeSummary;
  compilation: CompilationSummary;
}

// User Story-6: Toplu Test Modülü & Veri Seti Bazlı Rapor Tipleri
export type DatasetRole = 'dev_tuning' | 'main_experiment' | 'external_test';

export interface DatasetInfo {
  id: string;
  name: string;
  role: DatasetRole;
  role_label: string;
  stage: number;
  stage_label: string;
  description: string;
  total_tasks: number;
  file_name: string;
  available: boolean;
}

export interface DataLeakageCheck {
  leakage_free: boolean;
  checked_datasets: string[];
  total_unique_tasks: number;
  exact_code_overlaps: number;
  entry_point_overlaps: number;
  overlap_details: string[];
  protocol_summary: string;
}

export interface RLRewardConfig {
  profile_name: string;
  alpha: number;
  gamma: number;
  epsilon_start: number;
  epsilon_end: number;
  reward_new_line: number;
  reward_full_cov: number;
}

export interface TuningCandidateResult {
  profile_name: string;
  config: RLRewardConfig;
  tasks_evaluated: number;
  avg_cover_rate: number;
  avg_rl_gain: number;
  avg_mutation_score: number;
  composite_score: number;
  selected: boolean;
}

export interface BatchTaskResult {
  dataset_id: string;
  task_id: string;
  entry_point: string;
  cover_rate: number;
  baseline_cover_rate: number;
  rl_gain: number;
  total_tests: number;
  user_test_count: number;
  rl_test_count: number;
  passed_tests: number;
  mutation_score: number;
  killed_mutants: number;
  total_mutants: number;
  test_execution_time_ms: number;
  compilation_rate: number;
  analysis_elapsed_ms: number;
  status: 'completed' | 'error';
  error_message?: string | null;
}

export interface DatasetBatchReport {
  dataset_id: string;
  dataset_name: string;
  role: DatasetRole;
  role_label: string;
  stage: number;
  stage_label: string;
  total_available: number;
  tasks_evaluated: number;
  tasks_succeeded: number;
  tasks_failed: number;
  avg_cover_rate: number;
  avg_baseline_cover_rate: number;
  avg_rl_gain: number;
  avg_mutation_score: number;
  avg_compilation_rate: number;
  avg_test_execution_time_ms: number;
  total_test_execution_time_ms: number;
  total_tests_generated: number;
  total_user_tests: number;
  total_rl_tests: number;
  total_mutants_killed: number;
  total_mutants_evaluated: number;
  elapsed_ms: number;
  task_results: BatchTaskResult[];
}

export interface OverallBatchSummary {
  datasets_evaluated: number;
  total_tasks_evaluated: number;
  total_tasks_succeeded: number;
  avg_cover_rate: number;
  avg_baseline_cover_rate: number;
  avg_rl_gain: number;
  avg_mutation_score: number;
  avg_compilation_rate: number;
  avg_test_execution_time_ms: number;
  total_test_execution_time_ms: number;
  total_tests: number;
  total_rl_tests: number;
}

export interface BatchTestReportResponse {
  run_id: string;
  generated_at: string;
  protocol_mode: string;
  frozen_rl_config: RLRewardConfig;
  tuning_candidates: TuningCandidateResult[];
  leakage_check: DataLeakageCheck;
  dataset_reports: DatasetBatchReport[];
  overall_summary: OverallBatchSummary;
  total_elapsed_ms: number;
  metadata: Record<string, unknown>;
}

export interface BatchDatasetListResponse {
  datasets: DatasetInfo[];
  leakage_check: DataLeakageCheck;
}

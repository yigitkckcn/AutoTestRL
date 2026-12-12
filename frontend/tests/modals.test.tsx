import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockFetchBatchDatasets = vi.hoisted(() => vi.fn());
const mockRunBatchTests = vi.hoisted(() => vi.fn());
const mockExportBatchReportCsv = vi.hoisted(() => vi.fn());

vi.mock('../src/services/api', () => ({
  fetchBatchDatasets: mockFetchBatchDatasets,
  runBatchTests: mockRunBatchTests,
  exportBatchReportCsv: mockExportBatchReportCsv,
}));

import { MetricsModal } from '../src/components/MetricsModal';
import { CoverageModal, type CoverageModalTab } from '../src/components/CoverageModal';
import { Story5QualityTab } from '../src/components/Story5QualityTab';
import { BatchTestModal } from '../src/components/BatchTestModal';
import type {
  CodeMetricsResponse,
  CoverageAnalysisResponse,
  TestQualitySummary,
  BatchDatasetListResponse,
  BatchTestReportResponse,
} from '../src/types';

const SAMPLE_METRICS: CodeMetricsResponse = {
  loc: 20,
  lloc: 14,
  sloc: 12,
  comments: 3,
  blank: 5,
  comment_ratio: 20,
  cyclomatic_complexity: 4,
  cyclomatic_complexity_rank: 'A',
  cfg_complexity: 4,
  decision_count: 2,
  loop_count: 1,
  function_count: 1,
  maintainability_index: 78.4,
  maintainability_rank: 'A',
  halstead: {
    h1: 6,
    h2: 10,
    N1: 14,
    N2: 20,
    vocabulary: 16,
    length: 34,
    calculated_length: 32.5,
    volume: 136,
    difficulty: 6.0,
    effort: 816,
    time: 45.3,
    bugs: 0.045,
  },
  kiviyat_data: [
    { axis: 'Bakım İndeksi', value: 78.4, raw_value: '78.4 (A)', ideal: 85 },
    { axis: 'Basitlik', value: 80, raw_value: 'V(G)=4', ideal: 80 },
    { axis: 'Yorum', value: 45, raw_value: '%20', ideal: 70 },
    { axis: 'Anlaşılabilirlik', value: 75, raw_value: 'D=6.0', ideal: 75 },
    { axis: 'Kontrol Akışı', value: 72, raw_value: '2 Karar', ideal: 80 },
  ],
  complexity_histogram: { A: 2, B: 1, C: 0, D: 0, E: 0, F: 0 },
  metric_items: [
    { id: 'loc', name: 'LOC', value: 20, unit: 'satır', description: 'Toplam satır', category: 'lines', status: 'normal' },
    { id: 'cc', name: 'Cyclomatic', value: 4, unit: '(A)', description: 'Karmaşıklık', category: 'complexity', status: 'good' },
    { id: 'mi', name: 'MI', value: 78.4, unit: '/100', description: 'Bakım', category: 'maintainability', status: 'warning' },
    { id: 'bugs', name: 'Halstead Bugs', value: 0.045, unit: 'hata', description: 'Tahmini hata', category: 'halstead', status: 'danger' },
  ],
  metadata: {},
};

const SAMPLE_QUALITY: TestQualitySummary = {
  mutation: {
    mutation_score: 80,
    total_mutants: 5,
    killed_mutants: 3,
    survived_mutants: 1,
    timeout_mutants: 1,
    compile_error_mutants: 0,
    execution_time_ms: 42.5,
    operators: [
      { operator: 'ROR', label: 'İlişkisel Operatör (> -> >=)', total: 3, killed: 2, survived: 1, timeout: 0, score: 66.7 },
      { operator: 'AOR', label: 'Aritmetik Operatör (+ -> -)', total: 2, killed: 1, survived: 0, timeout: 1, score: 100 },
    ],
    mutants: [
      { id: 'M1', operator: 'ROR', operator_label: 'İlişkisel', line: 2, original: 'x > 0', mutated: 'x >= 0', status: 'killed', killed_by: 'test_1', duration_ms: 10.2 },
      { id: 'M2', operator: 'ROR', operator_label: 'İlişkisel', line: 4, original: 'x == 1', mutated: 'x != 1', status: 'survived', killed_by: null, duration_ms: 8.1 },
      { id: 'M3', operator: 'AOR', operator_label: 'Aritmetik', line: 5, original: 'x + 1', mutated: 'x - 1', status: 'timeout', killed_by: 'rl_1', duration_ms: 15.0 },
      { id: 'M4', operator: 'AOR', operator_label: 'Aritmetik', line: 6, original: 'x * 2', mutated: 'x / 2', status: 'compile_error', killed_by: null, duration_ms: 1.0 },
    ],
  },
  execution_time: {
    total_test_time_ms: 12.4,
    avg_test_time_ms: 6.2,
    min_test_time_ms: 4.1,
    max_test_time_ms: 8.3,
    user_tests_time_ms: 4.1,
    rl_tests_time_ms: 8.3,
    mutation_time_ms: 42.5,
    total_analysis_time_ms: 65.0,
    per_test_times: [
      { id: 'u1', name: 'test_user_1', source: 'user', status: 'passed', duration_ms: 4.1 },
      { id: 'r1', name: 'RL Test #1', source: 'rl', status: 'passed', duration_ms: 8.3 },
    ],
  },
  compilation: {
    compilation_rate: 75,
    source_compiled: true,
    source_error: null,
    user_compilation_rate: 100,
    rl_compilation_rate: 50,
    compiled_count: 3,
    failed_count: 1,
    total_checked: 4,
    details: [
      { id: 'src', name: 'Kaynak Kod', source: 'source', compiled: true },
      { id: 'u1', name: 'test_user_1', source: 'user', compiled: true },
      { id: 'r1', name: 'RL Test #1', source: 'rl', compiled: false, error_line: 3, error_message: 'SyntaxError' },
    ],
  },
};

const SAMPLE_COVERAGE: CoverageAnalysisResponse = {
  entry_point: 'get_student_score',
  cover_rate: 84.6,
  baseline_cover_rate: 30.8,
  rl_cover_rate: 84.6,
  rl_gain: 53.8,
  total_tests: 3,
  user_test_count: 1,
  rl_test_count: 2,
  passed_tests: 2,
  failed_tests: 1,
  covered_count: 11,
  uncovered_count: 2,
  total_executable: 13,
  covered_lines: [2, 3, 4],
  uncovered_lines: [7, 9],
  user_covered_lines: [2, 3],
  rl_covered_lines: [4],
  line_details: [
    { line: 1, code: 'def get_student_score(score: int):', executable: false, covered: false, hits: 0, covered_by: 'none' },
    { line: 2, code: '    if score >= 90:', executable: true, covered: true, hits: 3, covered_by: 'both' },
    { line: 3, code: '        return "AA"', executable: true, covered: true, hits: 1, covered_by: 'user' },
    { line: 4, code: '    return "FF"', executable: true, covered: true, hits: 2, covered_by: 'rl' },
    { line: 7, code: '    return "BA"', executable: true, covered: false, hits: 0, covered_by: 'none' },
  ],
  function_summaries: [
    { name: 'get_student_score', line_start: 1, line_end: 7, covered_statements: 3, missed_statements: 1, total_statements: 4, cover_rate: 75 },
  ],
  test_cases: [
    { id: 'u1', name: 'Kullanıcı Test #1', source: 'user', strategy: 'Kullanıcı', inputs_repr: 'get_student_score(95)', output_repr: 'AA', status: 'passed', covered_lines: [2, 3], new_lines_covered: 2, reward: 0, duration_ms: 1.2 },
    { id: 'r1', name: 'RL Test #1', source: 'rl', strategy: 'Sıfır / Boş', inputs_repr: 'get_student_score(0)', output_repr: 'FF', status: 'passed', covered_lines: [4], new_lines_covered: 1, reward: 15, duration_ms: 0.8 },
    { id: 'r2', name: 'RL Test #2', source: 'rl', strategy: 'Negatif', inputs_repr: 'get_student_score(-1)', output_repr: 'Err', status: 'failed', covered_lines: [], new_lines_covered: 0, reward: -2, duration_ms: 0.5, error_message: 'AssertionError' },
  ],
  rl_enabled: true,
  rl_algorithm: 'Tabular Q-Learning',
  rl_episodes_run: 2,
  rl_total_reward: 13,
  rl_history: [
    { episode: 1, action: 'boundary_zero_empty', action_label: 'Sıfır', reward: 15, cumulative_coverage: 60, epsilon: 0.65, new_lines: 1 },
    { episode: 2, action: 'boundary_negative', action_label: 'Negatif', reward: -2, cumulative_coverage: 84.6, epsilon: 0.12, new_lines: 0 },
  ],
  rl_strategies: [
    { action: 'boundary_zero_empty', label: 'Sıfır / Boş Sınır Değer', selections: 1, avg_reward: 15, q_value: 3.75, lines_discovered: 1 },
    { action: 'boundary_negative', label: 'Negatif / Alt Sınır', selections: 1, avg_reward: -2, q_value: -0.5, lines_discovered: 0 },
  ],
  generated_test_code: 'def test_rl():\n    assert get_student_score(0) == "FF"\n',
  execution_time_ms: 15.2,
  mutation_score: 80,
  test_execution_time_ms: 12.4,
  compilation_rate: 75,
  test_quality: SAMPLE_QUALITY,
  warnings: [],
  metadata: {},
};

describe('MetricsModal', () => {
  it('renders loading state when metrics is null and switches all tabs when populated', () => {
    const onClose = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const { rerender } = render(
      <MetricsModal isOpen onClose={onClose} metrics={null} taskTitle="demo" />
    );
    expect(screen.getByText('Kod metrikleri hesaplanıyor')).toBeInTheDocument();

    rerender(
      <MetricsModal isOpen onClose={onClose} metrics={SAMPLE_METRICS} taskTitle="demo (HumanEval/0)" />
    );

    // Filter metric cards
    fireEvent.click(screen.getByRole('button', { name: 'Karmaşıklık' }));
    expect(screen.getByText('Cyclomatic')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tümü' }));

    // Kiviyat tab & hover axis
    fireEvent.click(screen.getByText('Kiviyat (Radar)'));
    const radarAxis = screen.getByText('Source Monitor / Kiviyat');
    expect(radarAxis).toBeInTheDocument();
    const axisLabels = screen.getAllByText('Bakım İndeksi');
    fireEvent.mouseEnter(axisLabels[axisLabels.length - 1]);
    fireEvent.mouseLeave(axisLabels[axisLabels.length - 1]);

    // Histogram tab
    fireEvent.click(screen.getByText('Blok Histogramı'));
    expect(screen.getByText('Radon Blok Karmaşıklık Histogramı')).toBeInTheDocument();

    // Halstead tab
    fireEvent.click(screen.getByText('Halstead'));
    expect(screen.getByText('Halstead Yazılım Bilimi Hesaplamaları')).toBeInTheDocument();

    // JSON export & Escape close
    fireEvent.click(screen.getByText('JSON İndir'));
    expect(URL.createObjectURL).toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

describe('CoverageModal & Story5QualityTab', () => {
  it('renders CoverageModal across all tabs, runs presets, and copies/downloads generated tests', async () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const onRunAnalysis = vi.fn();
    const onNotify = vi.fn();
    const onClose = vi.fn();

    const Wrapper: React.FC = () => {
      const [tab, setTab] = React.useState<CoverageModalTab>('coverage');
      return (
        <CoverageModal
          isOpen
          activeTab={tab}
          onTabChange={setTab}
          onClose={onClose}
          defaultSourceCode="def f(x): return x"
          defaultTestCode="assert f(1) == 1"
          defaultEntryPoint="f"
          taskTitle="f"
          result={SAMPLE_COVERAGE}
          isLoading={false}
          error="Örnek uyarı"
          onRunAnalysis={onRunAnalysis}
          onNotify={onNotify}
        />
      );
    };

    render(<Wrapper />);

    expect(screen.getByText('Satır Bazlı Kapsama Haritası')).toBeInTheDocument();
    expect(screen.getByText('Örnek uyarı')).toBeInTheDocument();

    // Switch to Tests tab & filter & copy & download
    fireEvent.click(screen.getByText('Test Senaryoları'));
    fireEvent.click(screen.getByText(/RL Üretimi \(2\)/));
    fireEvent.click(screen.getByText('RL Testlerini Kopyala'));
    await waitFor(() => expect(onNotify).toHaveBeenCalled());
    fireEvent.click(screen.getByText('.py İndir'));

    // Switch to RL Learning & Q-Table tab
    fireEvent.click(screen.getByText('RL Öğrenme & Q-Tablo'));
    expect(screen.getByText('Q-Learning Kapsama İlerleme Eğrisi')).toBeInTheDocument();
    expect(screen.getByText('Q-Table Aksiyon Stratejileri')).toBeInTheDocument();

    // Switch to Story-5 Quality tab & filter mutants
    fireEvent.click(screen.getByText('Mutasyon & Süre'));
    expect(screen.getByText('Mutasyon Operatörü Dağılımı')).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Yaşayan \(1\)/));
    expect(screen.getByText('M2')).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Tümü \(4\)/));

    // Switch to Editor tab & run
    fireEvent.click(screen.getByText('Proje & Test Girişi'));
    fireEvent.click(screen.getByText('Proje + Test Kodunu RL ile Analiz Et'));
    expect(onRunAnalysis).toHaveBeenCalled();

    // Preset click & JSON download & Escape close
    fireEvent.click(screen.getByText('Not Hesaplama'));
    expect(onRunAnalysis).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByTitle('Kapsama raporunu JSON indir'));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('renders Story5QualityTab standalone with empty operators/timings', () => {
    render(
      <Story5QualityTab
        quality={{
          ...SAMPLE_QUALITY,
          mutation: { ...SAMPLE_QUALITY.mutation, mutation_score: 40, operators: [], mutants: [] },
          execution_time: { ...SAMPLE_QUALITY.execution_time, per_test_times: [] },
          compilation: { ...SAMPLE_QUALITY.compilation, compilation_rate: 45, source_compiled: false },
        }}
      />
    );
    expect(screen.getByText('Bu kod için üretilebilir AST mutantı bulunamadı.')).toBeInTheDocument();
    expect(screen.getByText('Ölçülecek test yürütmesi bulunamadı.')).toBeInTheDocument();
    expect(screen.getByText('Seçili filtreye uygun mutant bulunamadı.')).toBeInTheDocument();
  });
});

describe('BatchTestModal', () => {
  const MOCK_DATASETS: BatchDatasetListResponse = {
    datasets: [
      { id: 'TestGenEvalLite', name: 'TestGenEvalLite', role: 'dev_tuning', role_label: 'Geliştirme', stage: 1, stage_label: 'Aşama 1', description: 'Dev', total_tasks: 20, file_name: 'lite.jsonl', available: true },
      { id: 'TestGenEval', name: 'TestGenEval', role: 'main_experiment', role_label: 'Ana Deney', stage: 2, stage_label: 'Aşama 2', description: 'Main', total_tasks: 50, file_name: 'main.jsonl', available: true },
      { id: 'HumanEval', name: 'HumanEval', role: 'external_test', role_label: 'Dış Test', stage: 3, stage_label: 'Aşama 3', description: 'Ext', total_tasks: 164, file_name: 'he.jsonl', available: true },
    ],
    leakage_check: {
      leakage_free: true,
      checked_datasets: ['TestGenEvalLite', 'TestGenEval', 'HumanEval'],
      total_unique_tasks: 234,
      exact_code_overlaps: 0,
      entry_point_overlaps: 0,
      overlap_details: [],
      protocol_summary: 'Sıfır veri sızıntısı doğrulandı.',
    },
  };

  const MOCK_REPORT: BatchTestReportResponse = {
    run_id: 'run_123',
    generated_at: '2026-12-12T00:00:00Z',
    protocol_mode: '3-stage-no-leakage',
    frozen_rl_config: {
      profile_name: 'Balanced',
      alpha: 0.25,
      gamma: 0.85,
      epsilon_start: 0.65,
      epsilon_end: 0.12,
      reward_new_line: 15,
      reward_full_cov: 25,
    },
    tuning_candidates: [
      {
        profile_name: 'Balanced',
        config: { profile_name: 'Balanced', alpha: 0.25, gamma: 0.85, epsilon_start: 0.65, epsilon_end: 0.12, reward_new_line: 15, reward_full_cov: 25 },
        tasks_evaluated: 5,
        avg_cover_rate: 88,
        avg_rl_gain: 35,
        avg_mutation_score: 78,
        composite_score: 84,
        selected: true,
      },
    ],
    leakage_check: MOCK_DATASETS.leakage_check,
    dataset_reports: [
      {
        dataset_id: 'HumanEval',
        dataset_name: 'HumanEval',
        role: 'external_test',
        role_label: 'Dış Test',
        stage: 3,
        stage_label: 'Aşama 3',
        total_available: 164,
        tasks_evaluated: 1,
        tasks_succeeded: 1,
        tasks_failed: 0,
        avg_cover_rate: 92,
        avg_baseline_cover_rate: 60,
        avg_rl_gain: 32,
        avg_mutation_score: 80,
        avg_compilation_rate: 100,
        avg_test_execution_time_ms: 4.5,
        total_test_execution_time_ms: 4.5,
        total_tests_generated: 6,
        total_user_tests: 2,
        total_rl_tests: 4,
        total_mutants_killed: 4,
        total_mutants_evaluated: 5,
        elapsed_ms: 120,
        task_results: [
          {
            dataset_id: 'HumanEval',
            task_id: 'HumanEval/0',
            entry_point: 'has_close_elements',
            cover_rate: 92,
            baseline_cover_rate: 60,
            rl_gain: 32,
            total_tests: 6,
            user_test_count: 2,
            rl_test_count: 4,
            passed_tests: 6,
            mutation_score: 80,
            killed_mutants: 4,
            total_mutants: 5,
            test_execution_time_ms: 4.5,
            compilation_rate: 100,
            analysis_elapsed_ms: 120,
            status: 'completed',
          },
        ],
      },
    ],
    overall_summary: {
      datasets_evaluated: 1,
      total_tasks_evaluated: 1,
      total_tasks_succeeded: 1,
      avg_cover_rate: 92,
      avg_baseline_cover_rate: 60,
      avg_rl_gain: 32,
      avg_mutation_score: 80,
      avg_compilation_rate: 100,
      avg_test_execution_time_ms: 4.5,
      total_test_execution_time_ms: 4.5,
      total_tests: 6,
      total_rl_tests: 4,
    },
    total_elapsed_ms: 120,
    metadata: {},
  };

  beforeEach(() => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    mockFetchBatchDatasets.mockResolvedValue(MOCK_DATASETS);
    mockRunBatchTests.mockResolvedValue(MOCK_REPORT);
    mockExportBatchReportCsv.mockResolvedValue('dataset,cover\nHumanEval,92');
  });

  it('fetches datasets, runs batch tests, switches report tabs, and exports CSV/JSON', async () => {
    const onNotify = vi.fn();
    const onClose = vi.fn();

    render(<BatchTestModal isOpen onClose={onClose} onNotify={onNotify} />);

    await waitFor(() => {
      expect(screen.getAllByText('TestGenEvalLite').length).toBeGreaterThanOrEqual(1);
    });

    // Toggle dataset selection and restore via 4-dataset protocol button
    fireEvent.click(screen.getAllByText('TestGenEvalLite')[0]);
    fireEvent.click(screen.getByText('4 Veri Seti Tam Protokol'));

    // Run batch
    fireEvent.click(screen.getByRole('button', { name: /Toplu Testi Çalıştır/ }));
    await waitFor(() => {
      expect(screen.getByText('Veri Seti Bazlı Toplu Test Raporu')).toBeInTheDocument();
    });

    // Switch to Görev Detayları & filter
    fireEvent.click(screen.getByText('Görev Detayları'));
    expect(screen.getByText('has_close_elements')).toBeInTheDocument();
    fireEvent.click(screen.getByText('HumanEval (1)'));

    // Switch to Dateleake & RL Ayar
    fireEvent.click(screen.getByText('Dateleake & RL Ayar'));
    expect(screen.getByText('Veri Sızıntısı (Data Leakage) Denetimi')).toBeInTheDocument();

    // Download CSV & JSON
    fireEvent.click(screen.getByText('CSV'));
    await waitFor(() => expect(mockExportBatchReportCsv).toHaveBeenCalled());
    fireEvent.click(screen.getByText('JSON'));

    // Close on Escape
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

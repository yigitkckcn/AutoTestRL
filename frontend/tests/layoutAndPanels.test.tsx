import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockCheckBackendHealth = vi.hoisted(() => vi.fn());
const mockGetTasks = vi.hoisted(() => vi.fn());
const mockAnalyzeCode = vi.hoisted(() => vi.fn());
const mockFetchCodeMetrics = vi.hoisted(() => vi.fn());
const mockAnalyzeCoverageRL = vi.hoisted(() => vi.fn());
const mockFetchBatchDatasets = vi.hoisted(() => vi.fn());

vi.mock('../src/services/api', () => ({
  checkBackendHealth: mockCheckBackendHealth,
  getTasks: mockGetTasks,
  analyzeCode: mockAnalyzeCode,
  fetchCodeMetrics: mockFetchCodeMetrics,
  analyzeCoverageRL: mockAnalyzeCoverageRL,
  fetchBatchDatasets: mockFetchBatchDatasets,
  runBatchTests: vi.fn(),
  exportBatchReportCsv: vi.fn(),
}));

vi.mock('../src/utils/exportUtils', () => ({
  exportAsJson: vi.fn(),
  exportAsPng: vi.fn().mockResolvedValue(true),
  exportAsSvg: vi.fn().mockResolvedValue(true),
}));

vi.mock('@xyflow/react', () => {
  const ReactLib = require('react');
  const mockFitView = vi.fn();
  const mockSetViewport = vi.fn();
  const reactFlowHelpers = { fitView: mockFitView, setViewport: mockSetViewport };
  return {
    Position: { Top: 'top', Bottom: 'bottom', Left: 'left', Right: 'right' },
    MarkerType: { ArrowClosed: 'arrowclosed' },
    BackgroundVariant: { Dots: 'dots' },
    Handle: () => null,
    BaseEdge: () => null,
    EdgeLabelRenderer: ({ children }: { children: React.ReactNode }) => ReactLib.createElement('div', null, children),
    getSmoothStepPath: () => ['M0,0', 0, 0],
    useReactFlow: () => reactFlowHelpers,
    useNodesState: (init: unknown[]) => {
      const [nodes, setNodes] = ReactLib.useState(init);
      const onNodesChange = ReactLib.useCallback(() => {}, []);
      return [nodes, setNodes, onNodesChange];
    },
    useEdgesState: (init: unknown[]) => {
      const [edges, setEdges] = ReactLib.useState(init);
      const onEdgesChange = ReactLib.useCallback(() => {}, []);
      return [edges, setEdges, onEdgesChange];
    },
    ReactFlowProvider: ({ children }: { children: React.ReactNode }) => ReactLib.createElement('div', null, children),
    Background: () => null,
    Controls: () => null,
    MiniMap: () => null,
    ReactFlow: ({ children }: { children?: React.ReactNode }) => ReactLib.createElement('div', { 'data-testid': 'rf-canvas' }, children),
  };
});

import { Header } from '../src/components/Header';
import { Sidebar } from '../src/components/Sidebar';
import { CodePanel } from '../src/components/CodePanel';
import { App } from '../src/App';
import type { Task } from '../src/types';

const SAMPLE_TASKS: Task[] = [
  {
    task_id: 'HumanEval/0',
    entry_point: 'has_close_elements',
    prompt: 'def has_close_elements(numbers, threshold):\n    """Check close elements"""\n',
    canonical_solution: '    return False\n',
    test: 'def check(candidate):\n    assert candidate([1.0, 2.0], 0.5) is False\n',
    full_code: 'def has_close_elements(numbers, threshold):\n    """Check close elements"""\n    return False\n',
    docstring: 'Check close elements',
    complexity: 2,
    difficulty: 'Kolay',
    loc: 3,
  },
  {
    task_id: 'HumanEval/45',
    entry_point: 'triangle_area',
    prompt: 'def triangle_area(a, h):\n    """Area"""\n',
    canonical_solution: '    return a * h / 2.0\n',
    test: 'def check(candidate):\n    assert candidate(5, 3) == 7.5\n',
    full_code: 'def triangle_area(a, h):\n    """Area"""\n    return a * h / 2.0\n',
    docstring: 'Area of triangle',
    complexity: 1,
    difficulty: 'Orta',
    loc: 3,
  },
  {
    task_id: 'HumanEval/110',
    entry_point: 'exchange',
    prompt: 'def exchange(lst1, lst2):\n    """Exchange"""\n',
    canonical_solution: '    return "YES"\n',
    test: 'def check(candidate):\n    assert candidate([1, 2], [2, 4]) == "YES"\n',
    full_code: 'def exchange(lst1, lst2):\n    """Exchange"""\n    return "YES"\n',
    docstring: 'Exchange elements',
    complexity: 3,
    difficulty: 'Zor',
    loc: 3,
  },
];

describe('Header component', () => {
  it('handles mode, theme, panel toggles, badges, and export dropdown', () => {
    const onModeChange = vi.fn();
    const onExport = vi.fn();
    const onThemeChange = vi.fn();
    const onToggleSidebar = vi.fn();
    const onToggleCodePanel = vi.fn();

    render(
      <Header
        mode="cfg"
        onModeChange={onModeChange}
        onExport={onExport}
        activeTaskId="HumanEval/0"
        activeTaskTitle="has_close_elements"
        isBackendConnected
        onOpenMetrics={vi.fn()}
        maintainabilityRank="A"
        cyclomaticComplexity={3}
        onOpenCoverage={vi.fn()}
        coverRate={88}
        totalTests={7}
        onOpenQuality={vi.fn()}
        mutationScore={75}
        onOpenBatch={vi.fn()}
        isSidebarOpen
        onToggleSidebar={onToggleSidebar}
        isCodePanelOpen
        onToggleCodePanel={onToggleCodePanel}
        theme="light"
        onThemeChange={onThemeChange}
      />
    );

    fireEvent.click(screen.getByText('Ağaç (AST)'));
    expect(onModeChange).toHaveBeenCalledWith('ast');

    fireEvent.click(screen.getByText('Koyu'));
    expect(onThemeChange).toHaveBeenCalledWith('dark');

    fireEvent.click(screen.getByLabelText('Sol paneli gizle'));
    expect(onToggleSidebar).toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText('Kod panelini gizle'));
    expect(onToggleCodePanel).toHaveBeenCalled();

    // Export dropdown: open, click PNG, open again & Escape, open again & outside mousedown
    fireEvent.click(screen.getByText('Dışa Aktar'));
    fireEvent.click(screen.getByText('PNG Görsel'));
    expect(onExport).toHaveBeenCalledWith('png');

    fireEvent.click(screen.getByText('Dışa Aktar'));
    fireEvent.click(screen.getByText('SVG Vektör'));
    expect(onExport).toHaveBeenCalledWith('svg');

    fireEvent.click(screen.getByText('Dışa Aktar'));
    fireEvent.click(screen.getByText('JSON Veri'));
    expect(onExport).toHaveBeenCalledWith('json');

    fireEvent.click(screen.getByText('Dışa Aktar'));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByText('PNG Görsel')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Dışa Aktar'));
    fireEvent.mouseDown(document.body);
    expect(screen.queryByText('PNG Görsel')).not.toBeInTheDocument();
  });
});

describe('Sidebar component', () => {
  it('filters HumanEval tasks, handles empty state reset, and switches to custom code', () => {
    const onSelectTask = vi.fn();
    const onCustomCodeChange = vi.fn();
    const onAnalyzeCustomCode = vi.fn();
    const onModeSwitch = vi.fn();

    const { rerender } = render(
      <Sidebar
        tasks={SAMPLE_TASKS}
        activeTask={SAMPLE_TASKS[0]}
        onSelectTask={onSelectTask}
        customCode="def f():\n    return 1"
        onCustomCodeChange={onCustomCodeChange}
        onAnalyzeCustomCode={onAnalyzeCustomCode}
        isCustomMode={false}
        onModeSwitch={onModeSwitch}
        isAnalyzing={false}
      />
    );

    // Filter by difficulty
    fireEvent.click(screen.getByRole('button', { name: 'Orta' }));
    expect(screen.getByText('triangle_area')).toBeInTheDocument();
    expect(screen.queryByText('has_close_elements')).not.toBeInTheDocument();

    // Search miss & reset
    const searchInput = screen.getByLabelText('Fonksiyon veya görev ara');
    fireEvent.change(searchInput, { target: { value: 'does_not_exist' } });
    expect(screen.getByText('Eşleşen görev bulunamadı')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Sıfırla'));
    expect(screen.getByText('has_close_elements')).toBeInTheDocument();

    fireEvent.click(screen.getByText('triangle_area'));
    expect(onSelectTask).toHaveBeenCalledWith(SAMPLE_TASKS[1]);

    // Ctrl+K shortcut
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });

    // Switch to custom mode
    fireEvent.click(screen.getByText('Özel Kod'));
    expect(onModeSwitch).toHaveBeenCalledWith(true);

    rerender(
      <Sidebar
        tasks={SAMPLE_TASKS}
        activeTask={SAMPLE_TASKS[0]}
        onSelectTask={onSelectTask}
        customCode="def f():\n    return 1"
        onCustomCodeChange={onCustomCodeChange}
        onAnalyzeCustomCode={onAnalyzeCustomCode}
        isCustomMode
        onModeSwitch={onModeSwitch}
        isAnalyzing={false}
        errorMessage="Syntax error"
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Syntax error');

    // Preset change
    const select = screen.getByLabelText('Hazır Şablon');
    fireEvent.change(select, { target: { value: '1' } });
    expect(onCustomCodeChange).toHaveBeenCalled();

    // Ctrl+Enter in editor
    const editor = screen.getByLabelText(/Python Kodu/);
    fireEvent.keyDown(editor, { key: 'Enter', ctrlKey: true });
    expect(onAnalyzeCustomCode).toHaveBeenCalled();

    // Clear button
    fireEvent.click(screen.getByText('Temizle'));
    expect(onCustomCodeChange).toHaveBeenCalledWith('');
  });
});

describe('CodePanel component', () => {
  it('switches code tabs, highlights lines, expands, and copies code', async () => {
    const onCopyNotice = vi.fn();
    render(
      <CodePanel
        task={SAMPLE_TASKS[0]}
        isCustomMode={false}
        selectedNodeData={{
          label: 'Return',
          nodeType: 'return',
          code: 'return False',
          lineStart: 3,
          lineEnd: 3,
        }}
        onCopyNotice={onCopyNotice}
      />
    );

    expect(screen.getByText('Seçili: L3')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Çözüm'));
    fireEvent.click(screen.getByText('Prompt'));
    fireEvent.click(screen.getByText('Testler'));
    fireEvent.click(screen.getByText('Tam Kod'));

    fireEvent.click(screen.getByLabelText('Kod panelini genişlet'));
    expect(screen.getByLabelText('Kod panelini daralt')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Kodu kopyala'));
    await waitFor(() => expect(onCopyNotice).toHaveBeenCalled());
  });
});

describe('App integration flow', () => {
  beforeEach(() => {
    localStorage.clear();
    mockCheckBackendHealth.mockResolvedValue(true);
    mockGetTasks.mockResolvedValue(SAMPLE_TASKS);
    mockAnalyzeCode.mockResolvedValue({
      nodes: [
        { id: 'n1', type: 'entry', data: { label: 'Entry', nodeType: 'entry', code: 'def f():', lineStart: 1, lineEnd: 1 }, position: { x: 0, y: 0 } },
      ],
      edges: [],
      metrics: { cyclomaticComplexity: 1, nodesCount: 1, edgesCount: 0, loc: 3, sloc: 3, decisionCount: 0, loopCount: 0, functionCount: 1 },
    });
    mockFetchCodeMetrics.mockResolvedValue({
      loc: 3, lloc: 2, sloc: 2, comments: 0, blank: 0, comment_ratio: 0,
      cyclomatic_complexity: 1, cyclomatic_complexity_rank: 'A',
      decision_count: 0, loop_count: 0, function_count: 1,
      maintainability_index: 95, maintainability_rank: 'A',
      halstead: { h1: 1, h2: 1, N1: 1, N2: 1, vocabulary: 2, length: 2, calculated_length: 2, volume: 2, difficulty: 1, effort: 2, time: 0.1, bugs: 0.01 },
      kiviyat_data: [], complexity_histogram: { A: 1 }, metric_items: [], metadata: {},
    });
    mockAnalyzeCoverageRL.mockResolvedValue({
      entry_point: 'has_close_elements',
      cover_rate: 100, baseline_cover_rate: 100, rl_cover_rate: 100, rl_gain: 0,
      total_tests: 1, user_test_count: 1, rl_test_count: 0, passed_tests: 1, failed_tests: 0,
      covered_count: 1, uncovered_count: 0, total_executable: 1,
      covered_lines: [3], uncovered_lines: [], user_covered_lines: [3], rl_covered_lines: [],
      line_details: [{ line: 3, code: '    return False', executable: true, covered: true, hits: 1, covered_by: 'user' }],
      function_summaries: [], test_cases: [], rl_enabled: true, rl_algorithm: 'Q', rl_episodes_run: 10,
      rl_total_reward: 10, rl_history: [], rl_strategies: [], generated_test_code: '', execution_time_ms: 5,
      warnings: [], metadata: {},
    });
    mockFetchBatchDatasets.mockResolvedValue({
      datasets: [],
      leakage_check: {
        leakage_free: true, checked_datasets: [], total_unique_tasks: 0,
        exact_code_overlaps: 0, entry_point_overlaps: 0, overlap_details: [], protocol_summary: 'OK',
      },
    });
  });

  it('loads tasks, opens modals, toggles theme, and exports graph', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('triangle_area')).toBeInTheDocument();
    });

    // Open Metrics Modal & close
    fireEvent.click(screen.getByText('Metrikler'));
    expect(screen.getByText('Yazılım Metrikleri ve Kalite Analizi')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Kapat'));

    // Open RL Coverage Modal & close
    fireEvent.click(screen.getByText('RL Coverage'));
    await waitFor(() => {
      expect(screen.getByText('RL Cover Rate & Test Analizi')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByLabelText('Kapat'));

    // Open Batch Test Modal & close
    fireEvent.click(screen.getByText('Toplu Test'));
    await waitFor(() => {
      expect(screen.getByText('Toplu Test Modülü & Veri Seti Raporu')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByLabelText('Kapat'));

    // Canvas view controls (fitView & resetView)
    fireEvent.click(screen.getByText('Sığdır'));
    fireEvent.click(screen.getByText('Sıfırla'));

    // Export JSON, PNG, and SVG
    fireEvent.click(screen.getByText('Dışa Aktar'));
    fireEvent.click(screen.getByText('JSON Veri'));
    await waitFor(() => {
      expect(screen.getByText('Dışa Aktarıldı')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Dışa Aktar'));
    fireEvent.click(screen.getByText('PNG Görsel'));
    await waitFor(() => {
      expect(screen.getAllByText('Dışa Aktarıldı')).toHaveLength(2);
    });

    fireEvent.click(screen.getByText('Dışa Aktar'));
    fireEvent.click(screen.getByText('SVG Vektör'));
    await waitFor(() => {
      expect(screen.getAllByText('Dışa Aktarıldı')).toHaveLength(3);
    });

    // Toggle sidebar and code panel visibility
    fireEvent.click(screen.getByLabelText('Sol paneli gizle'));
    fireEvent.click(screen.getByLabelText('Sol paneli göster'));
    fireEvent.click(screen.getByLabelText('Kod panelini gizle'));
    fireEvent.click(screen.getByLabelText('Kod panelini göster'));

    // Copy code notice
    fireEvent.click(screen.getByLabelText('Kodu kopyala'));
    await waitFor(() => {
      expect(screen.getByText('Kopyalandı')).toBeInTheDocument();
    });

    // Custom code mode & analyze
    fireEvent.click(screen.getByText('Özel Kod'));
    const analyzeBtn = await screen.findByText('Grafiği Oluştur');
    fireEvent.click(analyzeBtn);
    await waitFor(() => {
      expect(screen.getByText('Özel Kod Analiz Edildi')).toBeInTheDocument();
    });

    // Switch theme
    fireEvent.click(screen.getByText('Koyu'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});

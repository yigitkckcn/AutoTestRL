import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGet = vi.hoisted(() => vi.fn());
const mockPost = vi.hoisted(() => vi.fn());

vi.mock('axios', () => ({
  default: {
    create: () => ({
      get: mockGet,
      post: mockPost,
    }),
  },
}));

const mockToPng = vi.hoisted(() => vi.fn());
const mockToSvg = vi.hoisted(() => vi.fn());

vi.mock('html-to-image', () => ({
  toPng: mockToPng,
  toSvg: mockToSvg,
}));

import { generateCFG, generateAST } from '../src/services/graphParser';
import { applyDagreLayout } from '../src/services/dagreLayout';
import { highlightPythonCode } from '../src/utils/pythonHighlight';
import { exportAsJson, exportAsPng, exportAsSvg } from '../src/utils/exportUtils';
import {
  checkBackendHealth,
  getTasks,
  getTaskById,
  analyzeCode,
  fetchCodeMetrics,
  analyzeCoverageRL,
  fetchBatchDatasets,
  runBatchTests,
  exportBatchReportCsv,
} from '../src/services/api';
import type { GraphData, BatchTestReportResponse } from '../src/types';

describe('graphParser (generateCFG & generateAST)', () => {
  const samplePython = `def evaluate(nums: list, threshold: int) -> int:
    """Single line doc"""
    """
    Multi line doc
    """
    # Comment line
    total = 0
    for n in nums:
        if n > threshold:
            total += n
        elif n == 0:
            return 0
        else:
            total -= 1
    while total > 10:
        total -= 2
    return total`;

  it('parses complex python code into CFG nodes, edges, and metrics', () => {
    const cfg = generateCFG(samplePython);
    expect(cfg.nodes.length).toBeGreaterThanOrEqual(6);
    expect(cfg.edges.length).toBeGreaterThanOrEqual(5);
    expect(cfg.metrics.cyclomaticComplexity).toBeGreaterThanOrEqual(4);
    expect(cfg.metrics.loopCount).toBe(2);
    expect(cfg.metrics.decisionCount).toBe(2);
    expect(cfg.nodes.some((n) => n.type === 'entry')).toBe(true);
    expect(cfg.nodes.some((n) => n.type === 'exit')).toBe(true);
    expect(cfg.nodes.some((n) => n.type === 'return')).toBe(true);
    expect(cfg.edges.some((e) => e.data?.branchType === 'loop')).toBe(true);
    expect(cfg.edges.some((e) => e.data?.branchType === 'true')).toBe(true);
    expect(cfg.edges.some((e) => e.data?.branchType === 'false')).toBe(true);
  });

  it('handles empty code gracefully in CFG', () => {
    const cfg = generateCFG('\n   # only comment\n');
    expect(cfg.nodes.length).toBeGreaterThanOrEqual(2);
    expect(cfg.metrics.cyclomaticComplexity).toBe(1);
  });

  it('handles bare return and def without return annotation', () => {
    const cfg = generateCFG(`def simple():\n    x = 1\n    return`);
    expect(cfg.nodes.some((n) => n.type === 'return')).toBe(true);
    expect(cfg.metrics.functionCount).toBe(1);
  });

  it('parses python code into AST hierarchy', () => {
    const ast = generateAST(samplePython);
    expect(ast.nodes[0].data.astType).toBe('Module');
    expect(ast.nodes.some((n) => n.data.astType === 'FunctionDef')).toBe(true);
    expect(ast.nodes.some((n) => n.data.astType === 'Arguments')).toBe(true);
    expect(ast.nodes.some((n) => n.data.astType === 'For')).toBe(true);
    expect(ast.nodes.some((n) => n.data.astType === 'While')).toBe(true);
    expect(ast.nodes.some((n) => n.data.astType === 'If')).toBe(true);
    expect(ast.nodes.some((n) => n.data.astType === 'Compare')).toBe(true);
    expect(ast.nodes.some((n) => n.data.astType === 'Assign')).toBe(true);
    expect(ast.nodes.some((n) => n.data.astType === 'Return')).toBe(true);
    expect(ast.nodes.some((n) => n.data.astType === 'Expr')).toBe(true);
  });

  it('handles tabs, nested signature annotations, and malformed def lines safely', () => {
    const edgeCasePython = [
      'def _Calc2(x=(1, 2)) -> int:',
      '\tif x:',
      '\t\treturn 1',
      'def ():',
      'def 1bad():',
      'def bad-name():',
      'def no_parens:',
      'def unclosed(a:',
      'def no_colon(a) -> int',
      'definit = 1',
    ].join('\n');

    const cfg = generateCFG(edgeCasePython);
    const ast = generateAST(edgeCasePython);
    expect(cfg.nodes.some((n) => n.data.label.includes('_Calc2'))).toBe(true);
    expect(ast.nodes.some((n) => n.data.astType === 'FunctionDef')).toBe(true);
  });
});

describe('dagreLayout', () => {
  const rawGraph: GraphData = {
    nodes: [
      { id: 'n1', type: 'entry', data: { label: 'Entry', nodeType: 'entry', code: 'def f():', lineStart: 1, lineEnd: 1 }, position: { x: 0, y: 0 } },
      { id: 'n2', type: 'decision', data: { label: 'If', nodeType: 'decision', code: 'if x:', lineStart: 2, lineEnd: 2 }, position: { x: 0, y: 0 } },
      { id: 'n3', type: 'loop', data: { label: 'For', nodeType: 'loop', code: 'for i in x:', lineStart: 3, lineEnd: 3 }, position: { x: 0, y: 0 } },
      {
        id: 'n4',
        type: 'statement',
        data: {
          label: 'Block',
          nodeType: 'statement',
          code: 'a=1\nb=2\nc=3\nd=4\ne=5',
          statements: ['a=1', 'b=2', 'c=3', 'd=4', 'e=5'],
          lineStart: 4,
          lineEnd: 8,
        },
        position: { x: 0, y: 0 },
      },
      { id: 'n5', type: 'statement', data: { label: 'Single', nodeType: 'statement', code: 'z = 0', lineStart: 9, lineEnd: 9 }, position: { x: 0, y: 0 } },
      { id: 'n6', type: 'return', data: { label: 'Ret', nodeType: 'return', code: 'return z', lineStart: 10, lineEnd: 10 }, position: { x: 0, y: 0 } },
      { id: 'n7', type: 'exit', data: { label: 'Exit', nodeType: 'exit', code: '', lineStart: 10, lineEnd: 10 }, position: { x: 0, y: 0 } },
      { id: 'n8', type: 'ast', data: { label: 'AST', nodeType: 'ast', code: 'Name', lineStart: 1, lineEnd: 1 }, position: { x: 0, y: 0 } },
      { id: 'n9', type: 'unknown' as string, data: { label: 'Other', nodeType: 'statement', code: 'pass', lineStart: 1, lineEnd: 1 }, position: { x: 0, y: 0 } },
    ],
    edges: [
      { id: 'e1', source: 'n1', target: 'n2' },
      { id: 'e2', source: 'n2', target: 'n3' },
      { id: 'e3', source: 'n3', target: 'n4' },
      { id: 'e4', source: 'n4', target: 'n5' },
      { id: 'e5', source: 'n5', target: 'n6' },
      { id: 'e6', source: 'n6', target: 'n7' },
      { id: 'e_missing', source: 'n1', target: 'non_existent' },
    ],
    metrics: {
      cyclomaticComplexity: 2,
      nodesCount: 9,
      edgesCount: 6,
      loc: 10,
      sloc: 10,
      decisionCount: 1,
      loopCount: 1,
      functionCount: 1,
    },
  };

  it('computes TB and LR positions for all node types', () => {
    const tb = applyDagreLayout(rawGraph, 'TB');
    expect(tb.nodes.every((n) => Number.isFinite(n.position.x) && Number.isFinite(n.position.y))).toBe(true);
    expect((tb.nodes[0] as { sourcePosition?: string }).sourcePosition).toBe('bottom');

    const lr = applyDagreLayout(rawGraph, 'LR');
    expect((lr.nodes[0] as { sourcePosition?: string }).sourcePosition).toBe('right');
    expect((lr.nodes[1] as { targetPosition?: string }).targetPosition).toBe('left');
  });
});

describe('pythonHighlight', () => {
  it('tokenizes keywords, builtins, strings, docstrings, comments, decorators, and numbers', () => {
    const code = [
      '@staticmethod',
      'def calc(items: list) -> bool:',
      '    """',
      '    Multi-line doc',
      '    """',
      '    \'\'\'Single doc\'\'\'',
      '    x = """inline"""',
      '    y = """open',
      'close"""',
      '    # inline comment',
      '    val = len(items) + 3.14 + 42.',
      '    msg = "hello"',
      '    escaped = "a\\"b"',
      '',
      '    return True',
    ].join('\n');

    const lines = highlightPythonCode(code);
    expect(lines).toHaveLength(15);
    expect(lines[13]).toEqual([' ']);
  });
});

describe('exportUtils', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    mockToPng.mockReset();
    mockToSvg.mockReset();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  it('exports JSON blob', () => {
    const cfg = generateCFG('def f():\n    return 1');
    exportAsJson(cfg, 'sample_cfg');
    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });

  it('handles missing container and success/failure for PNG and SVG exports', async () => {
    expect(await exportAsPng('f')).toBe(false);
    expect(await exportAsSvg('f')).toBe(false);

    const el = document.createElement('div');
    el.className = 'react-flow__viewport';
    document.body.appendChild(el);

    mockToPng.mockResolvedValueOnce('data:image/png;base64,abc');
    expect(await exportAsPng('f')).toBe(true);

    mockToPng.mockRejectedValueOnce(new Error('fail'));
    expect(await exportAsPng('f')).toBe(false);

    mockToSvg.mockResolvedValueOnce('data:image/svg+xml;utf8,abc');
    expect(await exportAsSvg('f')).toBe(true);

    mockToSvg.mockRejectedValueOnce(new Error('fail'));
    expect(await exportAsSvg('f')).toBe(false);
  });
});

describe('api service (online & offline fallback branches)', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('checkBackendHealth handles 200 and error', async () => {
    mockGet.mockResolvedValueOnce({ status: 200 });
    expect(await checkBackendHealth()).toBe(true);

    mockGet.mockRejectedValueOnce(new Error('offline'));
    expect(await checkBackendHealth()).toBe(false);
  });

  it('getTasks and getTaskById support API response and local fallback', async () => {
    const apiTask = {
      task_id: 'HumanEval/0',
      entry_point: 'has_close_elements',
      prompt: 'def f(): pass',
      canonical_solution: 'return True',
      test: 'assert True',
      full_code: 'def f(): return True',
      docstring: 'doc',
      complexity: 2,
      difficulty: 'Kolay' as const,
      loc: 5,
    };

    mockGet.mockResolvedValueOnce({ data: [apiTask] });
    expect(await getTasks()).toEqual([apiTask]);

    mockGet.mockRejectedValueOnce(new Error('offline'));
    const fallbackTasks = await getTasks();
    expect(fallbackTasks.length).toBeGreaterThan(0);

    mockGet.mockResolvedValueOnce({ data: apiTask });
    expect(await getTaskById('HumanEval/0')).toEqual(apiTask);

    mockGet.mockRejectedValueOnce(new Error('offline'));
    const localFound = await getTaskById('HumanEval/0');
    expect(localFound?.task_id).toBe('HumanEval/0');

    mockGet.mockRejectedValueOnce(new Error('offline'));
    expect(await getTaskById('NonExistent/999')).toBeNull();
  });

  it('analyzeCode and fetchCodeMetrics support API and client fallback', async () => {
    const sample = 'def f(x):\n    if x > 0:\n        return x\n    return 0';
    const serverGraph = generateCFG(sample);

    mockPost.mockResolvedValueOnce({ data: serverGraph });
    const onlineGraph = await analyzeCode(sample, 'cfg', 'TB');
    expect(onlineGraph.nodes.length).toBe(serverGraph.nodes.length);

    mockPost.mockRejectedValueOnce(new Error('offline'));
    const offlineCfg = await analyzeCode(sample, 'cfg', 'LR');
    expect(offlineCfg.nodes.length).toBeGreaterThan(0);

    mockPost.mockRejectedValueOnce(new Error('offline'));
    const offlineAst = await analyzeCode(sample, 'ast', 'TB');
    expect(offlineAst.nodes[0].data.astType).toBe('Module');

    const mockMetrics = { loc: 4, maintainability_index: 90 };
    mockPost.mockResolvedValueOnce({ data: mockMetrics });
    expect(await fetchCodeMetrics(sample)).toEqual(mockMetrics);

    mockPost.mockRejectedValueOnce(new Error('offline'));
    const offlineMetrics = await fetchCodeMetrics('# comment\n\n' + sample);
    expect(offlineMetrics.metric_items.length).toBe(12);
    expect(offlineMetrics.comments).toBe(1);
  });

  it('analyzeCoverageRL and batch API helpers forward payloads properly', async () => {
    mockPost.mockResolvedValueOnce({ data: { cover_rate: 88.5 } });
    const cov = await analyzeCoverageRL({ source_code: 'def f(): pass', test_code: '' });
    expect(cov.cover_rate).toBe(88.5);

    mockGet.mockResolvedValueOnce({ data: { datasets: [], leakage_check: {} } });
    await fetchBatchDatasets();
    expect(mockGet).toHaveBeenCalledWith('/api/batch/datasets');

    mockPost.mockResolvedValueOnce({ data: { run_id: 'r1' } });
    const report = await runBatchTests({ dataset_ids: ['HumanEval'], sample_size: 3 });
    expect(report.run_id).toBe('r1');

    mockPost.mockResolvedValueOnce({ data: 'col1,col2\n1,2' });
    const csv = await exportBatchReportCsv({} as BatchTestReportResponse);
    expect(csv).toContain('col1,col2');
  });
});

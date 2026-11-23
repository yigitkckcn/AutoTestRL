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

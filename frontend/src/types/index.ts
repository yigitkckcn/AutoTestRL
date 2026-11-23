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

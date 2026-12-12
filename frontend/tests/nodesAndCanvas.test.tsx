import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@xyflow/react', () => {
  const ReactLib = require('react');
  const mockFitView = vi.fn();
  const mockSetViewport = vi.fn();
  const reactFlowHelpers = { fitView: mockFitView, setViewport: mockSetViewport };
  return {
    Position: { Top: 'top', Bottom: 'bottom', Left: 'left', Right: 'right' },
    MarkerType: { ArrowClosed: 'arrowclosed' },
    BackgroundVariant: { Dots: 'dots' },
    Handle: ({ type, position }: { type: string; position: string }) =>
      ReactLib.createElement('div', { 'data-testid': `handle-${type}-${position}` }),
    BaseEdge: ({ id, path }: { id: string; path: string }) =>
      ReactLib.createElement('path', { 'data-testid': `base-edge-${id}`, d: path }),
    EdgeLabelRenderer: ({ children }: { children: React.ReactNode }) =>
      ReactLib.createElement('div', { 'data-testid': 'edge-label-renderer' }, children),
    getSmoothStepPath: () => ['M0,0 L10,10', 5, 5],
    useReactFlow: () => reactFlowHelpers,
    useNodesState: (initial: unknown[]) => {
      const [nodes, setNodes] = ReactLib.useState(initial);
      const onNodesChange = ReactLib.useCallback(() => {}, []);
      return [nodes, setNodes, onNodesChange];
    },
    useEdgesState: (initial: unknown[]) => {
      const [edges, setEdges] = ReactLib.useState(initial);
      const onEdgesChange = ReactLib.useCallback(() => {}, []);
      return [edges, setEdges, onEdgesChange];
    },
    ReactFlowProvider: ({ children }: { children: React.ReactNode }) =>
      ReactLib.createElement('div', null, children),
    Background: () => ReactLib.createElement('div', { 'data-testid': 'rf-bg' }),
    Controls: () => ReactLib.createElement('div', { 'data-testid': 'rf-controls' }),
    MiniMap: ({ nodeColor }: { nodeColor?: (n: unknown) => string }) => {
      if (nodeColor) {
        for (const t of ['entry', 'decision', 'loop', 'statement', 'return', 'exit', 'ast', 'other']) {
          nodeColor({ id: t, type: t, data: { nodeType: t } });
        }
      }
      return ReactLib.createElement('div', { 'data-testid': 'rf-minimap' });
    },
    ReactFlow: ({
      nodes = [],
      onNodeClick,
      onPaneClick,
      children,
    }: {
      nodes?: Array<{ id: string; data?: { label?: string } }>;
      onNodeClick?: (e: React.MouseEvent, node: unknown) => void;
      onPaneClick?: () => void;
      children?: React.ReactNode;
    }) =>
      ReactLib.createElement(
        'div',
        { 'data-testid': 'react-flow-mock' },
        ReactLib.createElement(
          'button',
          {
            type: 'button',
            'data-testid': 'mock-node-click',
            onClick: (e: React.MouseEvent) => onNodeClick?.(e, nodes[0] ?? { id: 'n1', data: {} }),
          },
          'Click Node'
        ),
        ReactLib.createElement(
          'button',
          {
            type: 'button',
            'data-testid': 'mock-pane-click',
            onClick: () => onPaneClick?.(),
          },
          'Click Pane'
        ),
        children
      ),
  };
});

import { EntryNode } from '../src/components/nodes/EntryNode';
import { DecisionNode } from '../src/components/nodes/DecisionNode';
import { LoopNode } from '../src/components/nodes/LoopNode';
import { StatementNode } from '../src/components/nodes/StatementNode';
import { ReturnNode } from '../src/components/nodes/ReturnNode';
import { AstNode } from '../src/components/nodes/AstNode';
import { CustomEdge } from '../src/components/edges/CustomEdge';
import { Canvas } from '../src/components/Canvas';
import { InspectorPanel } from '../src/components/InspectorPanel';
import { Toast } from '../src/components/Toast';
import type { GraphData } from '../src/types';

const makeNodeProps = (data: Record<string, unknown>, selected = false) =>
  ({ id: 'n1', data, selected, type: 'custom', dragging: false, zIndex: 1, isConnectable: true, positionAbsoluteX: 0, positionAbsoluteY: 0 }) as unknown as Parameters<typeof EntryNode>[0];

describe('Graph Nodes & CustomEdge', () => {
  it('renders all CFG and AST node variants cleanly', () => {
    render(
      <div>
        <EntryNode {...makeNodeProps({ label: 'Entry: f()', nodeType: 'entry', code: 'def f():', lineStart: 1, lineEnd: 1 }, true)} />
        <DecisionNode {...makeNodeProps({ label: 'if x > 0', nodeType: 'decision', condition: 'x > 0', code: 'if x > 0:', lineStart: 2, lineEnd: 2 }, false)} />
        <LoopNode {...makeNodeProps({ label: 'for i in r', nodeType: 'loop', condition: 'i in range(3)', code: 'for i in range(3):', lineStart: 3, lineEnd: 3 }, true)} />
        <StatementNode {...makeNodeProps({ label: 'Block', nodeType: 'statement', code: 'a=1\nb=2\nc=3\nd=4\ne=5', statements: ['a=1', 'b=2', 'c=3', 'd=4', 'e=5'], lineStart: 4, lineEnd: 8 }, false)} />
        <ReturnNode {...makeNodeProps({ label: 'Return', nodeType: 'return', condition: 'return x', code: 'return x', lineStart: 9, lineEnd: 9 }, true)} />
        <ReturnNode {...makeNodeProps({ label: 'Exit', nodeType: 'exit', isExit: true, code: '', lineStart: 10, lineEnd: 10 }, false)} />
        <AstNode {...makeNodeProps({ label: 'FunctionDef', nodeType: 'ast', astType: 'FunctionDef', astDepth: 1, code: 'def f():', lineStart: 1, lineEnd: 1 }, true)} />
        <AstNode {...makeNodeProps({ label: 'If', nodeType: 'ast', astType: 'If', code: 'if x:', lineStart: 2, lineEnd: 2 }, false)} />
        <AstNode {...makeNodeProps({ label: 'For', nodeType: 'ast', astType: 'For', code: 'for i:', lineStart: 3, lineEnd: 3 }, false)} />
        <AstNode {...makeNodeProps({ label: 'Return', nodeType: 'ast', astType: 'Return', code: 'return 1', lineStart: 4, lineEnd: 4 }, false)} />
        <AstNode {...makeNodeProps({ label: 'Name', nodeType: 'ast', astType: 'Name', code: 'x', lineStart: 4, lineEnd: 4 }, false)} />
      </div>
    );

    expect(screen.getByText('Giriş')).toBeInTheDocument();
    expect(screen.getByText('Karar')).toBeInTheDocument();
    expect(screen.getByText('Döngü')).toBeInTheDocument();
    expect(screen.getByText('+1 satır daha')).toBeInTheDocument();
    expect(screen.getAllByText('Return').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Exit')).toBeInTheDocument();
    expect(screen.getByText('FunctionDef')).toBeInTheDocument();
  });

  it('renders CustomEdge across all branch types', () => {
    const base = {
      id: 'e1',
      source: 'a',
      target: 'b',
      sourceX: 0,
      sourceY: 0,
      targetX: 10,
      targetY: 10,
      sourcePosition: 'bottom' as never,
      targetPosition: 'top' as never,
    };
    render(
      <svg>
        <CustomEdge {...base} id="e_true" data={{ branchType: 'true' }} />
        <CustomEdge {...base} id="e_false" data={{ branchType: 'false' }} />
        <CustomEdge {...base} id="e_loop" data={{ branchType: 'loop' }} />
        <CustomEdge {...base} id="e_norm" data={{ branchType: 'normal' }} selected />
      </svg>
    );

    expect(screen.getByText('True')).toBeInTheDocument();
    expect(screen.getByText('False')).toBeInTheDocument();
    expect(screen.getByText('Döngü')).toBeInTheDocument();
  });
});

describe('Canvas, InspectorPanel & Toast', () => {
  const graphData: GraphData = {
    nodes: [
      { id: 'n1', type: 'entry', data: { label: 'Entry: f()', nodeType: 'entry', code: 'def f(x):', lineStart: 1, lineEnd: 1 }, position: { x: 0, y: 0 } },
      { id: 'n2', type: 'decision', data: { label: 'if x > 0', nodeType: 'decision', condition: 'x > 0', code: 'if x > 0:', lineStart: 2, lineEnd: 4 }, position: { x: 0, y: 100 } },
      { id: 'n3', type: 'ast', data: { label: 'Return', nodeType: 'ast', astType: 'Return', astDepth: 2, code: 'return x', lineStart: 3, lineEnd: 3 }, position: { x: 0, y: 200 } },
    ],
    edges: [
      { id: 'e12', source: 'n1', target: 'n2', data: { branchType: 'normal' } },
      { id: 'e23', source: 'n2', target: 'n3', data: { branchType: 'true' } },
      { id: 'e21', source: 'n2', target: 'n1', data: { branchType: 'loop' } },
      { id: 'e2x', source: 'n2', target: 'n3', data: { branchType: 'false' } },
    ],
    metrics: {
      cyclomaticComplexity: 4,
      nodesCount: 3,
      edgesCount: 4,
      loc: 6,
      sloc: 6,
      decisionCount: 1,
      loopCount: 1,
      functionCount: 1,
    },
  };

  it('renders Canvas in light/dark themes and invokes toolbar & flow handlers', () => {
    const onSelectNode = vi.fn();
    const onDirectionChange = vi.fn();
    const onFitView = vi.fn();
    const onResetView = vi.fn();

    const { rerender } = render(
      <Canvas
        graphData={graphData}
        onSelectNode={onSelectNode}
        selectedNodeId="n1"
        direction="TB"
        onDirectionChange={onDirectionChange}
        onFitView={onFitView}
        onResetView={onResetView}
        metrics={graphData.metrics}
        isAnalyzing
        theme="light"
      />
    );

    expect(screen.getByText('Grafik hesaplanıyor...')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Yatay'));
    expect(onDirectionChange).toHaveBeenCalledWith('LR');
    fireEvent.click(screen.getByText('Sığdır'));
    expect(onFitView).toHaveBeenCalled();
    fireEvent.click(screen.getByText('Sıfırla'));
    expect(onResetView).toHaveBeenCalled();

    // Toggle MiniMap off & back on
    fireEvent.click(screen.getByLabelText('Mini haritayı gizle'));
    expect(screen.queryByTestId('rf-minimap')).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Mini haritayı göster'));
    expect(screen.getByTestId('rf-minimap')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('mock-node-click'));
    expect(onSelectNode).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('mock-pane-click'));
    expect(onSelectNode).toHaveBeenCalledWith(null);

    rerender(
      <Canvas
        graphData={graphData}
        onSelectNode={onSelectNode}
        direction="LR"
        metrics={{ ...graphData.metrics, cyclomaticComplexity: 12 }}
        theme="dark"
      />
    );
    expect(screen.getByText('12')).toBeInTheDocument();

    // Fallback fitView / resetView handlers when callbacks are omitted
    fireEvent.click(screen.getByText('Sığdır'));
    fireEvent.click(screen.getByText('Sıfırla'));
  });

  it('renders InspectorPanel, navigates edges, and closes on button or Escape', () => {
    const onSelectNodeById = vi.fn();
    const onClose = vi.fn();

    const { rerender } = render(
      <InspectorPanel
        selectedNodeId="n2"
        graphData={graphData}
        onSelectNodeById={onSelectNodeById}
        onClose={onClose}
      />
    );

    expect(screen.getByText('Düğüm Denetçisi')).toBeInTheDocument();
    expect(screen.getByText('Karar / Koşul')).toBeInTheDocument();
    expect(screen.getByText('Satır 2–4')).toBeInTheDocument();
    expect(screen.getByText('Koşul İfadesi')).toBeInTheDocument();

    fireEvent.click(screen.getAllByText('Return')[0]);
    expect(onSelectNodeById).toHaveBeenCalledWith('n3');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();

    rerender(
      <InspectorPanel
        selectedNodeId="n3"
        graphData={graphData}
        onSelectNodeById={onSelectNodeById}
        onClose={onClose}
      />
    );
    expect(screen.getByText('AST Türü')).toBeInTheDocument();
    expect(screen.getByText('Derinlik: 2')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Denetçiyi kapat'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders Toast variants and dismisses them', () => {
    const onDismiss = vi.fn();
    render(
      <Toast
        toasts={[
          { id: '1', title: 'Info', description: 'desc1', type: 'info' },
          { id: '2', title: 'Success', description: 'desc2', type: 'success' },
          { id: '3', title: 'Warn', description: 'desc3', type: 'warning' },
          { id: '4', title: 'Err', description: 'desc4', type: 'error' },
        ]}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByText('Success')).toBeInTheDocument();
    expect(screen.getByText('Err')).toBeInTheDocument();
    fireEvent.click(screen.getAllByLabelText('Bildirimi kapat')[0]);
    expect(onDismiss).toHaveBeenCalledWith('1');
  });
});

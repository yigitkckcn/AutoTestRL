import React, { useCallback, useEffect, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Node,
  type Edge,
  BackgroundVariant,
  MarkerType,
} from '@xyflow/react';
import {
  ArrowDownUp,
  ArrowLeftRight,
  Maximize2,
  RotateCcw,
  Map as MapIcon,
  Loader2,
} from 'lucide-react';
import { nodeTypes } from './nodes';
import { edgeTypes } from './edges';
import type {
  GraphData,
  GraphNodeData,
  LayoutDirection,
  GraphMetrics,
} from '../types';
import type { ThemeMode } from '../App';

interface CanvasProps {
  graphData: GraphData;
  onSelectNode: (node: Node | null) => void;
  selectedNodeId?: string | null;
  direction?: LayoutDirection;
  onDirectionChange?: (dir: LayoutDirection) => void;
  onFitView?: () => void;
  onResetView?: () => void;
  metrics?: GraphMetrics;
  isAnalyzing?: boolean;
  theme: ThemeMode;
}

const btnBase = 'active:scale-[0.97] transition-colors duration-150 focus-ring';

const THEME_GRAPH_COLORS = {
  light: {
    dot: '#cfd8e6',
    mask: 'rgba(235, 240, 248, 0.72)',
    edgeNormal: '#94a3b8',
    edgeTrue: '#52a882',
    edgeFalse: '#d47082',
    edgeLoop: '#8a78c4',
    nodeEntry: '#52a882',
    nodeDecision: '#d49746',
    nodeLoop: '#8a78c4',
    nodeStatement: '#4b89c4',
    nodeReturn: '#d47082',
    nodeExit: '#94a3b8',
  },
  dark: {
    dot: '#2b3446',
    mask: 'rgba(18, 22, 30, 0.74)',
    edgeNormal: '#677790',
    edgeTrue: '#78c4a1',
    edgeFalse: '#de8a99',
    edgeLoop: '#ac9bdf',
    nodeEntry: '#78c4a1',
    nodeDecision: '#deb46c',
    nodeLoop: '#ac9bdf',
    nodeStatement: '#7cb4e2',
    nodeReturn: '#de8a99',
    nodeExit: '#8a99b0',
  },
} as const;

export const Canvas: React.FC<CanvasProps> = ({
  graphData,
  onSelectNode,
  selectedNodeId,
  direction = 'TB',
  onDirectionChange,
  onFitView,
  onResetView,
  metrics,
  isAnalyzing = false,
  theme,
}) => {
  const { fitView } = useReactFlow();
  const [showMiniMap, setShowMiniMap] = useState(true);
  const palette = THEME_GRAPH_COLORS[theme];

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  useEffect(() => {
    const formattedNodes = graphData.nodes.map((n) => ({
      ...n,
      ariaLabel: `${n.data.nodeType}: ${n.data.label}`,
      selected: n.id === selectedNodeId,
    })) as Node[];

    const formattedEdges = graphData.edges.map((e) => ({
      ...e,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 13,
        height: 13,
        color:
          e.data?.branchType === 'true'
            ? palette.edgeTrue
            : e.data?.branchType === 'false'
            ? palette.edgeFalse
            : e.data?.branchType === 'loop'
            ? palette.edgeLoop
            : palette.edgeNormal,
      },
    })) as Edge[];

    setNodes(formattedNodes);
    setEdges(formattedEdges);

    const timer = setTimeout(() => {
      void fitView({ padding: 0.14, maxZoom: 1.15, duration: 350 });
    }, 60);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graphData, fitView, setNodes, setEdges]);

  // Update edge arrow marker colors reactively when theme toggles (without refitting viewport)
  useEffect(() => {
    setEdges((prev) =>
      prev.map((e) => {
        const branchType = (e.data as { branchType?: string } | undefined)?.branchType;
        return {
          ...e,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 13,
            height: 13,
            color:
              branchType === 'true'
                ? palette.edgeTrue
                : branchType === 'false'
                ? palette.edgeFalse
                : branchType === 'loop'
                ? palette.edgeLoop
                : palette.edgeNormal,
          },
        };
      })
    );
  }, [palette, setEdges]);

  useEffect(() => {
    setNodes((prev) =>
      prev.map((n) => ({ ...n, selected: n.id === selectedNodeId }))
    );
  }, [selectedNodeId, setNodes]);

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      onSelectNode(node);
    },
    [onSelectNode]
  );

  const handlePaneClick = useCallback(() => {
    onSelectNode(null);
  }, [onSelectNode]);

  const handleFitClick = useCallback(() => {
    if (onFitView) {
      onFitView();
    } else {
      void fitView({ padding: 0.14, maxZoom: 1.15, duration: 300 });
    }
  }, [onFitView, fitView]);

  const handleResetClick = useCallback(() => {
    if (onResetView) {
      onResetView();
    } else {
      void fitView({ padding: 0.14, maxZoom: 1.15, duration: 300 });
    }
  }, [onResetView, fitView]);

  const getNodeColor = (node: Node) => {
    const data = node.data as unknown as GraphNodeData;
    const type = node.type || data?.nodeType;
    switch (type) {
      case 'entry':
        return palette.nodeEntry;
      case 'decision':
        return palette.nodeDecision;
      case 'loop':
        return palette.nodeLoop;
      case 'statement':
      case 'ast':
        return palette.nodeStatement;
      case 'return':
        return palette.nodeReturn;
      default:
        return palette.nodeExit;
    }
  };

  const complexityColor =
    metrics && metrics.cyclomaticComplexity <= 5
      ? 'var(--sem-good-text)'
      : metrics && metrics.cyclomaticComplexity <= 10
      ? 'var(--sem-warn-text)'
      : 'var(--sem-danger-text)';

  return (
    <div id="flow-canvas-container" className="h-full w-full flex flex-col relative canvas-backdrop">
      {/* Dedicated Canvas Sub-Bar (zero node overlap) */}
      <div className="min-h-11 px-3 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex flex-wrap items-center justify-between gap-2 shrink-0 select-none z-10">
        {metrics ? (
          <div className="flex items-center gap-2.5 text-[11.5px]">
            <div className="flex items-center gap-1.5" title="McCabe Döngüsel Karmaşıklık">
              <span className="text-[var(--text-muted)]">V(G)</span>
              <span
                style={{ color: complexityColor }}
                className="font-mono font-semibold tabular-nums"
              >
                {metrics.cyclomaticComplexity}
              </span>
            </div>
            <div className="h-3 w-px bg-[var(--border-subtle)]" />
            <div className="flex items-center gap-1.5">
              <span className="text-[var(--text-muted)]">Düğüm</span>
              <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {metrics.nodesCount}
              </span>
            </div>
            <div className="h-3 w-px bg-[var(--border-subtle)]" />
            <div className="flex items-center gap-1.5">
              <span className="text-[var(--text-muted)]">Kenar</span>
              <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {metrics.edgesCount}
              </span>
            </div>
            {metrics.loopCount > 0 && (
              <>
                <div className="hidden xl:block h-3 w-px bg-[var(--border-subtle)]" />
                <div className="hidden xl:flex items-center gap-1.5">
                  <span className="text-[var(--text-muted)]">Döngü</span>
                  <span
                    style={{ color: 'var(--sem-loop-text)' }}
                    className="font-mono font-semibold tabular-nums"
                  >
                    {metrics.loopCount}
                  </span>
                </div>
              </>
            )}
          </div>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-1">
          {onDirectionChange && (
            <>
              <div className="flex items-center rounded-lg bg-[var(--bg-subtle)] p-0.5 border border-[var(--border-subtle)]">
                <button
                  type="button"
                  aria-pressed={direction === 'TB'}
                  onClick={() => onDirectionChange('TB')}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium ${btnBase} ${
                    direction === 'TB'
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs border border-[var(--accent-border)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                  title="Yukarıdan aşağıya (TB) yerleşim"
                >
                  <ArrowDownUp className="h-3 w-3" />
                  <span>Dikey</span>
                </button>
                <button
                  type="button"
                  aria-pressed={direction === 'LR'}
                  onClick={() => onDirectionChange('LR')}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium ${btnBase} ${
                    direction === 'LR'
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs border border-[var(--accent-border)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                  title="Soldan sağa (LR) yerleşim"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  <span>Yatay</span>
                </button>
              </div>
              <div className="h-4 w-px bg-[var(--border-subtle)] mx-0.5" />
            </>
          )}

          <button
            type="button"
            onClick={handleFitClick}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] ${btnBase}`}
            title="Grafiği ekrana sığdır"
          >
            <Maximize2 className="h-3 w-3 text-[var(--accent)]" />
            <span className="hidden sm:inline">Sığdır</span>
          </button>

          <button
            type="button"
            onClick={handleResetClick}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] ${btnBase}`}
            title="Görünümü sıfırla"
          >
            <RotateCcw className="h-3 w-3 text-[var(--text-muted)]" />
            <span className="hidden sm:inline">Sıfırla</span>
          </button>

          <button
            type="button"
            aria-pressed={showMiniMap}
            onClick={() => setShowMiniMap((v) => !v)}
            style={
              showMiniMap
                ? { backgroundColor: 'var(--accent-soft-bg)', color: 'var(--accent-text)' }
                : undefined
            }
            className={`flex items-center justify-center p-1.5 rounded-lg text-[11px] ${btnBase} ${
              showMiniMap
                ? ''
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
            }`}
            title={showMiniMap ? 'Mini haritayı gizle' : 'Mini haritayı göster'}
            aria-label={showMiniMap ? 'Mini haritayı gizle' : 'Mini haritayı göster'}
          >
            <MapIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Unobstructed Interactive Graph Area */}
      <div className="flex-1 relative min-h-0">
        {isAnalyzing && (
          <div
            style={{
              backgroundColor: 'var(--bg-overlay)',
              borderColor: 'var(--accent-border)',
              color: 'var(--accent-text)',
              boxShadow: 'var(--shadow-floating)',
            }}
            className="absolute top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] backdrop-blur-md"
          >
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>Grafik hesaplanıyor...</span>
          </div>
        )}

        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={handleNodeClick}
          onPaneClick={handlePaneClick}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          minZoom={0.18}
          maxZoom={2.0}
          fitView
          fitViewOptions={{ padding: 0.14, maxZoom: 1.15 }}
          proOptions={{ hideAttribution: true }}
          className="touch-none"
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={22}
            size={1.2}
            color={palette.dot}
          />

          <Controls showInteractive={false} />

          {showMiniMap && (
            <MiniMap
              nodeColor={getNodeColor}
              nodeStrokeWidth={2}
              zoomable
              pannable
              style={{ width: 152, height: 96 }}
              maskColor={palette.mask}
            />
          )}
        </ReactFlow>
      </div>
    </div>
  );
};

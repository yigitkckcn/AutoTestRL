import React, { useEffect } from 'react';
import {
  X,
  ArrowRight,
  ArrowLeft,
  Code2,
  Layers,
  GitBranch,
  ScanSearch,
} from 'lucide-react';
import type { GraphNodeData, GraphData } from '../types';

interface InspectorPanelProps {
  selectedNodeId: string | null;
  graphData: GraphData;
  onSelectNodeById: (nodeId: string) => void;
  onClose: () => void;
}

const btnBase = 'active:scale-[0.98] transition-colors duration-150 focus-ring';

function getNodeTypeMeta(nodeType: string): {
  label: string;
  bg: string;
  text: string;
  border: string;
} {
  switch (nodeType) {
    case 'entry':
      return {
        label: 'Giriş Noktası',
        bg: 'var(--sem-good-bg)',
        text: 'var(--sem-good-text)',
        border: 'var(--sem-good-border)',
      };
    case 'decision':
      return {
        label: 'Karar / Koşul',
        bg: 'var(--sem-warn-bg)',
        text: 'var(--sem-warn-text)',
        border: 'var(--sem-warn-border)',
      };
    case 'loop':
      return {
        label: 'Döngü Bloğu',
        bg: 'var(--sem-loop-bg)',
        text: 'var(--sem-loop-text)',
        border: 'var(--sem-loop-border)',
      };
    case 'return':
      return {
        label: 'Return İfadesi',
        bg: 'var(--sem-danger-bg)',
        text: 'var(--sem-danger-text)',
        border: 'var(--sem-danger-border)',
      };
    case 'exit':
      return {
        label: 'Çıkış Noktası',
        bg: 'var(--sem-neutral-bg)',
        text: 'var(--sem-neutral-text)',
        border: 'var(--sem-neutral-border)',
      };
    case 'ast':
      return {
        label: 'AST Düğümü',
        bg: 'var(--accent-soft-bg)',
        text: 'var(--accent-text)',
        border: 'var(--accent-border)',
      };
    default:
      return {
        label: 'İşlem Bloğu',
        bg: 'var(--accent-soft-bg)',
        text: 'var(--accent-text)',
        border: 'var(--accent-border)',
      };
  }
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  selectedNodeId,
  graphData,
  onSelectNodeById,
  onClose,
}) => {
  useEffect(() => {
    if (!selectedNodeId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNodeId, onClose]);

  if (!selectedNodeId) return null;

  const node = graphData.nodes.find((n) => n.id === selectedNodeId);
  if (!node) return null;

  const nodeData = node.data as GraphNodeData;
  const typeMeta = getNodeTypeMeta(nodeData.nodeType);

  const inboundEdges = graphData.edges.filter((e) => e.target === selectedNodeId);
  const outboundEdges = graphData.edges.filter((e) => e.source === selectedNodeId);

  const getNodeShortLabel = (id: string) => {
    const found = graphData.nodes.find((n) => n.id === id);
    if (!found) return id;
    return found.data.label || id;
  };

  const getBranchStyle = (branchType?: string): React.CSSProperties => {
    if (branchType === 'true') {
      return { backgroundColor: 'var(--sem-good-bg)', color: 'var(--sem-good-text)' };
    }
    if (branchType === 'false') {
      return { backgroundColor: 'var(--sem-danger-bg)', color: 'var(--sem-danger-text)' };
    }
    if (branchType === 'loop') {
      return { backgroundColor: 'var(--sem-loop-bg)', color: 'var(--sem-loop-text)' };
    }
    return { color: 'var(--text-muted)' };
  };

  return (
    <div
      role="region"
      aria-labelledby="inspector-panel-title"
      style={{ boxShadow: 'var(--shadow-floating)' }}
      className="absolute bottom-3 left-14 z-20 w-[336px] max-w-[calc(100%-4.5rem)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-overlay)] p-3.5 backdrop-blur-md select-none max-h-[60%] overflow-y-auto modal-enter"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)]">
        <div className="flex items-center gap-2 min-w-0">
          <span
            style={{
              backgroundColor: 'var(--accent-soft-bg)',
              color: 'var(--accent-text)',
              borderColor: 'var(--accent-border)',
            }}
            className="flex h-6 w-6 items-center justify-center rounded-lg border shrink-0"
          >
            <ScanSearch className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h2 id="inspector-panel-title" className="text-xs font-semibold text-[var(--text-primary)]">
              Düğüm Denetçisi
            </h2>
            <span className="font-mono text-[10px] text-[var(--text-muted)] truncate block">
              {node.id}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Denetçiyi kapat"
          title="Kapat (Esc)"
          className={`p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] ${btnBase}`}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Body */}
      <div className="mt-2.5 space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span
            style={{
              backgroundColor: typeMeta.bg,
              color: typeMeta.text,
              borderColor: typeMeta.border,
            }}
            className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border"
          >
            {typeMeta.label}
          </span>
          <span className="font-mono text-[11px] text-[var(--text-secondary)] bg-[var(--bg-subtle)] px-2 py-0.5 rounded-md border border-[var(--border-subtle)] tabular-nums">
            {nodeData.lineStart === nodeData.lineEnd
              ? `Satır ${nodeData.lineStart}`
              : `Satır ${nodeData.lineStart}–${nodeData.lineEnd}`}
          </span>
        </div>

        {(nodeData.code || nodeData.label) && (
          <div className="rounded-lg bg-[var(--bg-subtle)] p-2.5 border border-[var(--border-subtle)]">
            <span className="text-[10px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5 mb-1.5">
              <Code2 className="h-3 w-3 text-[var(--accent)]" />
              <span>Kod Parçası</span>
            </span>
            <pre className="font-mono text-[11px] text-[var(--text-primary)] whitespace-pre-wrap break-words bg-[var(--bg-surface)] p-2 rounded-md border border-[var(--border-subtle)] max-h-28 overflow-y-auto leading-relaxed select-text">
              {nodeData.code || nodeData.label}
            </pre>
          </div>
        )}

        {nodeData.condition && (
          <div
            style={{
              backgroundColor: 'var(--sem-warn-bg)',
              borderColor: 'var(--sem-warn-border)',
            }}
            className="rounded-lg p-2.5 border"
          >
            <span
              style={{ color: 'var(--sem-warn-text)' }}
              className="text-[10px] font-medium flex items-center gap-1.5 mb-1"
            >
              <GitBranch className="h-3 w-3" />
              <span>Koşul İfadesi</span>
            </span>
            <span
              style={{ color: 'var(--sem-warn-text)' }}
              className="font-mono text-[11px] break-words"
            >
              {nodeData.condition}
            </span>
          </div>
        )}

        {nodeData.astType && (
          <div
            style={{
              backgroundColor: 'var(--accent-soft-bg)',
              borderColor: 'var(--accent-border)',
            }}
            className="rounded-lg p-2.5 border"
          >
            <span
              style={{ color: 'var(--accent-text)' }}
              className="text-[10px] font-medium flex items-center gap-1.5 mb-1"
            >
              <Layers className="h-3 w-3" />
              <span>AST Türü</span>
            </span>
            <div
              style={{ color: 'var(--accent-text)' }}
              className="flex items-center justify-between font-mono text-[11px]"
            >
              <span>{nodeData.astType}</span>
              {nodeData.astDepth !== undefined && (
                <span className="text-[10px] text-[var(--text-secondary)] tabular-nums">
                  Derinlik: {nodeData.astDepth}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Connections */}
        <div className="grid grid-cols-1 gap-2 pt-0.5">
          <div>
            <span className="text-[10px] font-medium text-[var(--text-muted)] block mb-1 tabular-nums">
              Gelen Bağlantılar ({inboundEdges.length})
            </span>
            {inboundEdges.length === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)] pl-0.5">Yok</p>
            ) : (
              <div className="space-y-1">
                {inboundEdges.map((edge) => (
                  <button
                    key={edge.id}
                    type="button"
                    onClick={() => onSelectNodeById(edge.source)}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] border border-[var(--border-subtle)] text-left ${btnBase}`}
                  >
                    <span className="flex items-center gap-1.5 text-[var(--text-primary)] font-mono truncate min-w-0">
                      <ArrowLeft className="h-3 w-3 text-[var(--text-muted)] shrink-0" />
                      <span className="truncate">{getNodeShortLabel(edge.source)}</span>
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)] shrink-0 font-mono">
                      {edge.data?.branchType || 'akış'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <span className="text-[10px] font-medium text-[var(--text-muted)] block mb-1 tabular-nums">
              Giden Bağlantılar ({outboundEdges.length})
            </span>
            {outboundEdges.length === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)] pl-0.5">Yok</p>
            ) : (
              <div className="space-y-1">
                {outboundEdges.map((edge) => (
                  <button
                    key={edge.id}
                    type="button"
                    onClick={() => onSelectNodeById(edge.target)}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] border border-[var(--border-subtle)] text-left ${btnBase}`}
                  >
                    <span className="flex items-center gap-1.5 text-[var(--text-primary)] font-mono truncate min-w-0">
                      <ArrowRight className="h-3 w-3 text-[var(--text-muted)] shrink-0" />
                      <span className="truncate">{getNodeShortLabel(edge.target)}</span>
                    </span>
                    <span
                      style={getBranchStyle(edge.data?.branchType)}
                      className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded shrink-0"
                    >
                      {edge.data?.branchType || 'akış'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

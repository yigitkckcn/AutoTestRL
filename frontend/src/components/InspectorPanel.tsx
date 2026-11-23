import React from 'react';
import {
  Info,
  X,
  ArrowRight,
  ArrowLeft,
  Code2,
  Layers,
  GitBranch,
} from 'lucide-react';
import type { GraphNodeData, GraphData } from '../types';

interface InspectorPanelProps {
  selectedNodeId: string | null;
  graphData: GraphData;
  onSelectNodeById: (nodeId: string) => void;
  onClose: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  selectedNodeId,
  graphData,
  onSelectNodeById,
  onClose,
}) => {
  if (!selectedNodeId) return null;

  const node = graphData.nodes.find((n) => n.id === selectedNodeId);
  if (!node) return null;

  const nodeData = node.data as GraphNodeData;

  // Inbound edges (Gelen kenarlar)
  const inboundEdges = graphData.edges.filter((e) => e.target === selectedNodeId);

  // Outbound edges (Giden kenarlar)
  const outboundEdges = graphData.edges.filter((e) => e.source === selectedNodeId);

  return (
    <div className="absolute bottom-4 left-84 z-20 w-96 rounded-xl border border-slate-700/80 bg-slate-900/95 p-4 shadow-2xl backdrop-blur-md select-none max-h-[80vh] overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400 border border-sky-500/30">
            <Info className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Düğüm Denetçisi (Inspector)
            </h3>
            <span className="font-mono text-[10px] text-slate-400">ID: {node.id}</span>
          </div>
        </div>

        <button
          onClick={onClose}
          className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body details */}
      <div className="mt-3 space-y-3 text-xs">
        {/* Node Type & Lines */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-slate-950 p-2 border border-slate-800">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider block">
              Düğüm Tipi
            </span>
            <span className="font-semibold text-sky-300 capitalize">
              {nodeData.nodeType}
            </span>
          </div>

          <div className="rounded-lg bg-slate-950 p-2 border border-slate-800">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider block">
              Kaynak Satır
            </span>
            <span className="font-mono text-slate-200">
              {nodeData.lineStart === nodeData.lineEnd
                ? `Satır ${nodeData.lineStart}`
                : `Satır ${nodeData.lineStart} - ${nodeData.lineEnd}`}
            </span>
          </div>
        </div>

        {/* Code representation */}
        <div className="rounded-lg bg-slate-950 p-2.5 border border-slate-800">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1 mb-1.5">
            <Code2 className="h-3 w-3 text-sky-400" /> Kod / İfade
          </span>
          <pre className="font-mono text-[11px] text-slate-200 whitespace-pre-wrap break-all bg-slate-900/60 p-2 rounded border border-slate-800 max-h-32 overflow-y-auto">
            {nodeData.code}
          </pre>
        </div>

        {/* Condition or AST value if present */}
        {nodeData.condition && (
          <div className="rounded-lg bg-amber-950/20 p-2 border border-amber-500/20">
            <span className="text-[10px] font-semibold text-amber-400 uppercase tracking-wider flex items-center gap-1 mb-1">
              <GitBranch className="h-3 w-3" /> Koşul
            </span>
            <span className="font-mono text-[11px] text-amber-200 break-all">
              {nodeData.condition}
            </span>
          </div>
        )}

        {nodeData.astType && (
          <div className="rounded-lg bg-indigo-950/20 p-2 border border-indigo-500/20">
            <span className="text-[10px] font-semibold text-indigo-400 uppercase tracking-wider flex items-center gap-1 mb-1">
              <Layers className="h-3 w-3" /> AST Türü
            </span>
            <div className="flex items-center justify-between text-indigo-200 font-mono text-[11px]">
              <span>{nodeData.astType}</span>
              {nodeData.astDepth !== undefined && (
                <span className="text-[10px] text-slate-400">Derinlik: {nodeData.astDepth}</span>
              )}
            </div>
          </div>
        )}

        {/* Inbound Connections (Gelen Kenarlar) */}
        <div>
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Gelen Bağlantılar ({inboundEdges.length})
          </span>
          {inboundEdges.length === 0 ? (
            <p className="text-[11px] text-slate-500 italic">Gelen kenar yok (Başlangıç düğümü)</p>
          ) : (
            <div className="space-y-1">
              {inboundEdges.map((edge) => (
                <button
                  key={edge.id}
                  onClick={() => onSelectNodeById(edge.source)}
                  className="w-full flex items-center justify-between p-1.5 rounded bg-slate-950 hover:bg-slate-800 text-[11px] border border-slate-800 transition-colors text-left"
                >
                  <span className="flex items-center gap-1 text-slate-300 font-mono">
                    <ArrowLeft className="h-3 w-3 text-slate-500" />
                    {edge.source}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {edge.data?.branchType || 'normal'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Outbound Connections (Giden Kenarlar) */}
        <div>
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Giden Bağlantılar ({outboundEdges.length})
          </span>
          {outboundEdges.length === 0 ? (
            <p className="text-[11px] text-slate-500 italic">Giden kenar yok (Çıkış terminali)</p>
          ) : (
            <div className="space-y-1">
              {outboundEdges.map((edge) => (
                <button
                  key={edge.id}
                  onClick={() => onSelectNodeById(edge.target)}
                  className="w-full flex items-center justify-between p-1.5 rounded bg-slate-950 hover:bg-slate-800 text-[11px] border border-slate-800 transition-colors text-left"
                >
                  <span className="flex items-center gap-1 text-slate-300 font-mono">
                    <ArrowRight className="h-3 w-3 text-slate-500" />
                    {edge.target}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.2 rounded ${
                      edge.data?.branchType === 'true'
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                        : edge.data?.branchType === 'false'
                        ? 'bg-rose-950 text-rose-300 border border-rose-500/30'
                        : edge.data?.branchType === 'loop'
                        ? 'bg-purple-950 text-purple-300 border border-purple-500/30'
                        : 'text-slate-400'
                    }`}
                  >
                    {edge.data?.branchType || 'normal'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

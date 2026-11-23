import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { RefreshCw, Repeat } from 'lucide-react';
import type { GraphNodeData } from '../../types';

export const LoopNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as unknown as GraphNodeData;

  return (
    <div
      className={`group relative min-w-[280px] max-w-[340px] rounded-xl border bg-slate-900/95 p-3.5 shadow-xl backdrop-blur-md transition-all duration-200 ${
        selected
          ? 'border-purple-400 ring-2 ring-purple-400/50 shadow-purple-500/20'
          : 'border-purple-500/60 hover:border-purple-400/90 hover:shadow-purple-500/10'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-3 !w-3 !bg-purple-400 !border-2 !border-slate-900"
      />

      <div className="absolute -inset-0.5 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-500 opacity-15 blur group-hover:opacity-30 transition duration-300" />

      <div className="relative">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500/20 text-purple-400 border border-purple-500/30">
              <RefreshCw className="h-4 w-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1">
                <Repeat className="h-2.5 w-2.5" />
                Döngü Bloğu
              </span>
              <h4 className="text-xs font-semibold text-slate-100 truncate max-w-[170px]">
                {nodeData.label}
              </h4>
            </div>
          </div>
          <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-mono text-purple-300 border border-slate-700">
            Satır {nodeData.lineStart}
          </span>
        </div>

        <div className="mt-2.5 rounded-md bg-slate-950/80 p-2 border border-purple-500/20">
          <div className="text-[10px] font-semibold text-purple-400/80 uppercase tracking-wider mb-1">
            Yineleme / Döngü Tanımı:
          </div>
          <p className="font-mono text-[11px] text-purple-200 break-all bg-purple-950/20 px-1.5 py-0.5 rounded border border-purple-500/15">
            {nodeData.condition || nodeData.code}
          </p>
        </div>

        <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400 px-1">
          <span className="text-emerald-400 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Gövdeye Gir
          </span>
          <span className="text-purple-400 flex items-center gap-1">
            <RefreshCw className="h-2.5 w-2.5 animate-spin" style={{ animationDuration: '4s' }} /> Döngü Sonu
          </span>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-3 !w-3 !bg-purple-400 !border-2 !border-slate-900 transition-transform hover:scale-125"
      />
    </div>
  );
};

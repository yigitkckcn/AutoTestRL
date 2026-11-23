import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { PlayCircle, ShieldCheck } from 'lucide-react';
import type { GraphNodeData } from '../../types';

export const EntryNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as unknown as GraphNodeData;

  return (
    <div
      className={`group relative min-w-[260px] max-w-[320px] rounded-xl border bg-slate-900/95 p-3.5 shadow-xl backdrop-blur-md transition-all duration-200 ${
        selected
          ? 'border-emerald-400 ring-2 ring-emerald-400/50 shadow-emerald-500/20'
          : 'border-emerald-500/60 hover:border-emerald-400/90 hover:shadow-emerald-500/10'
      }`}
    >
      {/* Glow highlight */}
      <div className="absolute -inset-0.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 opacity-15 blur group-hover:opacity-30 transition duration-300" />

      <div className="relative">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <PlayCircle className="h-4 w-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                Giriş Noktası
              </span>
              <h4 className="text-xs font-semibold text-slate-100 truncate max-w-[180px]">
                {nodeData.label}
              </h4>
            </div>
          </div>
          <span className="flex items-center gap-1 rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-mono text-emerald-300 border border-slate-700">
            <ShieldCheck className="h-3 w-3 text-emerald-400" />
            Satır {nodeData.lineStart}
          </span>
        </div>

        {nodeData.condition && (
          <div className="mt-2.5 rounded-md bg-slate-950/80 p-2 border border-slate-800">
            <p className="font-mono text-[11px] text-slate-300 break-all leading-relaxed">
              {nodeData.condition}
            </p>
          </div>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-3 !w-3 !bg-emerald-400 !border-2 !border-slate-900 transition-transform hover:scale-125"
      />
    </div>
  );
};

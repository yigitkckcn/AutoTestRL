import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { LogOut, CheckCircle2, CornerDownRight } from 'lucide-react';
import type { GraphNodeData } from '../../types';

export const ReturnNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as unknown as GraphNodeData;
  const isExit = nodeData.isExit || nodeData.nodeType === 'exit';

  return (
    <div
      className={`group relative min-w-[240px] max-w-[300px] rounded-xl border bg-slate-900/95 p-3.5 shadow-xl backdrop-blur-md transition-all duration-200 ${
        selected
          ? 'border-rose-400 ring-2 ring-rose-400/50 shadow-rose-500/20'
          : isExit
          ? 'border-slate-700 hover:border-slate-500'
          : 'border-rose-500/60 hover:border-rose-400/90 hover:shadow-rose-500/10'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-3 !w-3 !bg-rose-400 !border-2 !border-slate-900"
      />

      <div
        className={`absolute -inset-0.5 rounded-xl bg-gradient-to-r opacity-15 blur group-hover:opacity-30 transition duration-300 ${
          isExit ? 'from-slate-500 to-zinc-500' : 'from-rose-500 to-pink-500'
        }`}
      />

      <div className="relative">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
                isExit
                  ? 'bg-slate-700/30 text-slate-300 border-slate-600'
                  : 'bg-rose-500/20 text-rose-400 border-rose-500/30'
              }`}
            >
              {isExit ? <CheckCircle2 className="h-4 w-4" /> : <LogOut className="h-4 w-4" />}
            </div>
            <div>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  isExit ? 'text-slate-400' : 'text-rose-400'
                }`}
              >
                {isExit ? 'Program Çıkışı (Exit)' : 'Dönüş İfadesi (Return)'}
              </span>
              <h4 className="text-xs font-semibold text-slate-100 truncate max-w-[160px]">
                {nodeData.label}
              </h4>
            </div>
          </div>
          <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-mono text-rose-300 border border-slate-700">
            Satır {nodeData.lineStart}
          </span>
        </div>

        <div className="mt-2.5 rounded-md bg-slate-950/80 p-2 border border-slate-800 flex items-center gap-2">
          <CornerDownRight className="h-3.5 w-3.5 text-rose-400 shrink-0" />
          <p className="font-mono text-[11px] text-slate-200 truncate">
            {nodeData.condition || nodeData.code}
          </p>
        </div>
      </div>
    </div>
  );
};

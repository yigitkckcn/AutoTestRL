import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Code2, Terminal } from 'lucide-react';
import type { GraphNodeData } from '../../types';

export const StatementNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as unknown as GraphNodeData;
  const statements = nodeData.statements || [nodeData.code];

  return (
    <div
      className={`group relative min-w-[280px] max-w-[340px] rounded-xl border bg-slate-900/95 p-3.5 shadow-xl backdrop-blur-md transition-all duration-200 ${
        selected
          ? 'border-sky-400 ring-2 ring-sky-400/50 shadow-sky-500/20'
          : 'border-slate-700/80 hover:border-sky-500/70 hover:shadow-sky-500/10'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-3 !w-3 !bg-sky-400 !border-2 !border-slate-900"
      />

      <div className="absolute -inset-0.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-500 opacity-10 blur group-hover:opacity-25 transition duration-300" />

      <div className="relative">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400 border border-sky-500/30">
              <Code2 className="h-4 w-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-400">
                Temel İşlem Bloğu
              </span>
              <h4 className="text-xs font-semibold text-slate-100 truncate max-w-[170px]">
                {statements.length} Komut / İfade
              </h4>
            </div>
          </div>
          <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-mono text-sky-300 border border-slate-700">
            {nodeData.lineStart === nodeData.lineEnd
              ? `Satır ${nodeData.lineStart}`
              : `Satır ${nodeData.lineStart}-${nodeData.lineEnd}`}
          </span>
        </div>

        <div className="mt-2.5 max-h-36 overflow-y-auto rounded-md bg-slate-950/90 p-2 font-mono text-[11px] text-slate-300 border border-slate-800">
          {statements.slice(0, 5).map((stmt, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2 py-0.5 border-b border-slate-800/40 last:border-b-0"
            >
              <Terminal className="h-3 w-3 text-sky-400/60 mt-0.5 shrink-0" />
              <span className="text-slate-200 truncate">{stmt}</span>
            </div>
          ))}
          {statements.length > 5 && (
            <div className="text-[10px] text-slate-500 italic text-center pt-1">
              +{statements.length - 5} daha fazla komut...
            </div>
          )}
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-3 !w-3 !bg-sky-400 !border-2 !border-slate-900 transition-transform hover:scale-125"
      />
    </div>
  );
};

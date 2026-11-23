import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Layers, Binary, Box, FileCode, CheckSquare } from 'lucide-react';
import type { GraphNodeData } from '../../types';

export const AstNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as unknown as GraphNodeData;
  const astType = nodeData.astType || 'AST';

  // Choose icon and color badge based on AST type
  let badgeColor = 'bg-sky-500/20 text-sky-400 border-sky-500/30';
  let IconComponent = Box;

  if (astType === 'FunctionDef') {
    badgeColor = 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
    IconComponent = FileCode;
  } else if (astType === 'If' || astType === 'Elif') {
    badgeColor = 'bg-amber-500/20 text-amber-400 border-amber-500/30';
    IconComponent = Binary;
  } else if (astType === 'For' || astType === 'While') {
    badgeColor = 'bg-purple-500/20 text-purple-400 border-purple-500/30';
    IconComponent = Layers;
  } else if (astType === 'Return') {
    badgeColor = 'bg-rose-500/20 text-rose-400 border-rose-500/30';
    IconComponent = CheckSquare;
  }

  return (
    <div
      className={`group relative min-w-[220px] max-w-[280px] rounded-xl border bg-slate-900/95 p-3 shadow-xl backdrop-blur-md transition-all duration-200 ${
        selected
          ? 'border-indigo-400 ring-2 ring-indigo-400/50 shadow-indigo-500/20'
          : 'border-slate-800 hover:border-slate-600 hover:shadow-slate-800/40'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-2.5 !w-2.5 !bg-indigo-400 !border-2 !border-slate-900"
      />

      <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
        <div className="flex items-center gap-1.5">
          <div className={`flex h-6 w-6 items-center justify-center rounded-md border ${badgeColor}`}>
            <IconComponent className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold text-slate-100">{astType}</span>
        </div>
        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
          L{nodeData.lineStart}
        </span>
      </div>

      <div className="mt-2 rounded bg-slate-950/80 p-1.5 font-mono text-[11px] text-slate-300 truncate border border-slate-800/60">
        {nodeData.astValue || nodeData.code}
      </div>

      {nodeData.astDepth !== undefined && (
        <div className="mt-1.5 flex items-center justify-between text-[9px] text-slate-500">
          <span>AST Düğümü</span>
          <span className="font-mono">Derinlik: {nodeData.astDepth}</span>
        </div>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2.5 !w-2.5 !bg-indigo-400 !border-2 !border-slate-900 transition-transform hover:scale-125"
      />
    </div>
  );
};

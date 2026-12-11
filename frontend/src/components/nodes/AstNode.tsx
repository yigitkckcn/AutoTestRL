import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { GraphNodeData } from '../../types';

function getAstTokens(astType: string) {
  if (astType === 'FunctionDef' || astType === 'AsyncFunctionDef' || astType === 'Module') {
    return { color: 'var(--sem-good)', text: 'var(--sem-good-text)' };
  }
  if (astType === 'If' || astType === 'Elif' || astType === 'Compare') {
    return { color: 'var(--sem-warn)', text: 'var(--sem-warn-text)' };
  }
  if (astType === 'For' || astType === 'While') {
    return { color: 'var(--sem-loop)', text: 'var(--sem-loop-text)' };
  }
  if (astType === 'Return' || astType === 'Raise') {
    return { color: 'var(--sem-danger)', text: 'var(--sem-danger-text)' };
  }
  return { color: 'var(--accent)', text: 'var(--accent-text)' };
}

export const AstNode: React.FC<NodeProps> = ({
  data,
  selected,
  sourcePosition = Position.Bottom,
  targetPosition = Position.Top,
}) => {
  const nodeData = data as unknown as GraphNodeData;
  const astType = nodeData.astType || 'AST';
  const tokens = getAstTokens(astType);
  const preview = (nodeData.code || nodeData.astValue || nodeData.label || '').split('\n')[0].trim();

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
        boxShadow: selected
          ? '0 0 0 3px var(--accent-soft-bg), var(--shadow-node)'
          : 'var(--shadow-node)',
      }}
      className="relative w-[216px] rounded-xl border transition-all duration-150 overflow-hidden"
    >
      <Handle
        type="target"
        position={targetPosition}
        style={{ backgroundColor: 'var(--accent)', borderColor: 'var(--bg-surface)' }}
        className="!h-2 !w-2 !border-2"
      />

      <div className="h-[3px] w-full" style={{ backgroundColor: tokens.color }} />

      <div className="px-2.5 py-2">
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: tokens.color }}
            />
            <span
              style={{ color: tokens.text }}
              className="text-[11px] font-semibold truncate"
            >
              {astType}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
            {nodeData.astDepth !== undefined && <span>d{nodeData.astDepth}</span>}
            <span className="bg-[var(--bg-subtle)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)]">
              L{nodeData.lineStart}
            </span>
          </div>
        </div>

        <p
          className="mt-1.5 font-mono text-[11px] text-[var(--text-primary)] truncate bg-[var(--bg-subtle)] px-2 py-1 rounded-md border border-[var(--border-subtle)]"
          title={preview || nodeData.label}
        >
          {preview || nodeData.label}
        </p>
      </div>

      <Handle
        type="source"
        position={sourcePosition}
        style={{ backgroundColor: 'var(--accent)', borderColor: 'var(--bg-surface)' }}
        className="!h-2 !w-2 !border-2"
      />
    </div>
  );
};

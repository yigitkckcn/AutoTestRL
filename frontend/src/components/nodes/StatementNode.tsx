import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Code2 } from 'lucide-react';
import type { GraphNodeData } from '../../types';

export const StatementNode: React.FC<NodeProps> = ({
  data,
  selected,
  sourcePosition = Position.Bottom,
  targetPosition = Position.Top,
}) => {
  const nodeData = data as unknown as GraphNodeData;
  const statements =
    nodeData.statements && nodeData.statements.length > 0
      ? nodeData.statements
      : (nodeData.code || '').split('\n').map((s) => s.trim()).filter(Boolean);

  const visibleStatements = statements.length > 0 ? statements.slice(0, 4) : [nodeData.label || 'Blok'];
  const lineLabel =
    nodeData.lineStart === nodeData.lineEnd
      ? `L${nodeData.lineStart}`
      : `L${nodeData.lineStart}–${nodeData.lineEnd}`;

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
        boxShadow: selected
          ? '0 0 0 3px var(--accent-soft-bg), var(--shadow-node)'
          : 'var(--shadow-node)',
      }}
      className="relative w-[268px] rounded-xl border transition-all duration-150 overflow-hidden"
    >
      <Handle
        type="target"
        position={targetPosition}
        style={{ backgroundColor: 'var(--accent)', borderColor: 'var(--bg-surface)' }}
        className="!h-2.5 !w-2.5 !border-2"
      />

      <div className="h-[3px] w-full" style={{ backgroundColor: 'var(--accent)' }} />

      <div className="px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                color: 'var(--accent-text)',
              }}
              className="flex h-5 w-5 items-center justify-center rounded-md shrink-0"
            >
              <Code2 className="h-3 w-3" />
            </span>
            <span
              style={{ color: 'var(--accent-text)' }}
              className="text-[10px] font-semibold uppercase tracking-wider"
            >
              İşlem Bloğu
            </span>
            <span className="text-[10px] text-[var(--text-muted)] tabular-nums">
              · {statements.length || 1}
            </span>
          </div>
          <span className="font-mono text-[10px] text-[var(--text-muted)] bg-[var(--bg-subtle)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] tabular-nums shrink-0">
            {lineLabel}
          </span>
        </div>

        <div className="mt-2 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1.5 border border-[var(--border-subtle)] space-y-0.5">
          {visibleStatements.map((stmt, idx) => (
            <div
              key={idx}
              className="font-mono text-[11px] text-[var(--text-primary)] truncate leading-snug"
              title={stmt}
            >
              {stmt}
            </div>
          ))}
          {statements.length > 4 && (
            <div className="text-[10px] text-[var(--text-muted)] pt-0.5 tabular-nums">
              +{statements.length - 4} satır daha
            </div>
          )}
        </div>
      </div>

      <Handle
        type="source"
        position={sourcePosition}
        style={{ backgroundColor: 'var(--accent)', borderColor: 'var(--bg-surface)' }}
        className="!h-2.5 !w-2.5 !border-2"
      />
    </div>
  );
};

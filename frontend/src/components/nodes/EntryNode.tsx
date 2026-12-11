import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Play } from 'lucide-react';
import type { GraphNodeData } from '../../types';

export const EntryNode: React.FC<NodeProps> = ({
  data,
  selected,
  sourcePosition = Position.Bottom,
}) => {
  const nodeData = data as unknown as GraphNodeData;
  const displaySignature = (nodeData.code || nodeData.label || '')
    .replace(/^Entry:\s*/i, '')
    .trim();

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: selected ? 'var(--sem-good)' : 'var(--border-subtle)',
        boxShadow: selected
          ? '0 0 0 3px var(--sem-good-bg), var(--shadow-node)'
          : 'var(--shadow-node)',
      }}
      className="relative w-[256px] rounded-xl border transition-all duration-150 overflow-hidden"
    >
      <div className="h-[3px] w-full" style={{ backgroundColor: 'var(--sem-good)' }} />

      <div className="px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              style={{
                backgroundColor: 'var(--sem-good-bg)',
                color: 'var(--sem-good-text)',
              }}
              className="flex h-5 w-5 items-center justify-center rounded-md shrink-0"
            >
              <Play className="h-3 w-3 fill-current" />
            </span>
            <span
              style={{ color: 'var(--sem-good-text)' }}
              className="text-[10px] font-semibold uppercase tracking-wider"
            >
              Giriş
            </span>
          </div>
          <span className="font-mono text-[10px] text-[var(--text-muted)] bg-[var(--bg-subtle)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] tabular-nums shrink-0">
            L{nodeData.lineStart}
          </span>
        </div>

        <p
          className="mt-2 font-mono text-[11.5px] font-medium text-[var(--text-primary)] truncate bg-[var(--bg-subtle)] px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)]"
          title={displaySignature}
        >
          {displaySignature}
        </p>
      </div>

      <Handle
        type="source"
        position={sourcePosition}
        style={{ backgroundColor: 'var(--sem-good)', borderColor: 'var(--bg-surface)' }}
        className="!h-2.5 !w-2.5 !border-2"
      />
    </div>
  );
};

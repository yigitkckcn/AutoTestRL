import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Repeat } from 'lucide-react';
import type { GraphNodeData } from '../../types';

export const LoopNode: React.FC<NodeProps> = ({
  data,
  selected,
  sourcePosition = Position.Bottom,
  targetPosition = Position.Top,
}) => {
  const nodeData = data as unknown as GraphNodeData;
  const loopExpr = (nodeData.condition || nodeData.code || nodeData.label || '').trim();

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: selected ? 'var(--sem-loop)' : 'var(--border-subtle)',
        boxShadow: selected
          ? '0 0 0 3px var(--sem-loop-bg), var(--shadow-node)'
          : 'var(--shadow-node)',
      }}
      className="relative w-[268px] rounded-xl border transition-all duration-150 overflow-hidden"
    >
      <Handle
        type="target"
        position={targetPosition}
        style={{ backgroundColor: 'var(--sem-loop)', borderColor: 'var(--bg-surface)' }}
        className="!h-2.5 !w-2.5 !border-2"
      />

      <div className="h-[3px] w-full" style={{ backgroundColor: 'var(--sem-loop)' }} />

      <div className="px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              style={{
                backgroundColor: 'var(--sem-loop-bg)',
                color: 'var(--sem-loop-text)',
              }}
              className="flex h-5 w-5 items-center justify-center rounded-md shrink-0"
            >
              <Repeat className="h-3 w-3" />
            </span>
            <span
              style={{ color: 'var(--sem-loop-text)' }}
              className="text-[10px] font-semibold uppercase tracking-wider"
            >
              Döngü
            </span>
          </div>
          <span className="font-mono text-[10px] text-[var(--text-muted)] bg-[var(--bg-subtle)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] tabular-nums shrink-0">
            L{nodeData.lineStart}
          </span>
        </div>

        <p
          style={{ borderColor: 'var(--sem-loop-border)' }}
          className="mt-2 font-mono text-[11.5px] text-[var(--text-primary)] truncate bg-[var(--bg-subtle)] px-2.5 py-1.5 rounded-lg border"
          title={loopExpr}
        >
          {loopExpr}
        </p>

        <div className="mt-2 flex items-center justify-between text-[10px] px-0.5">
          <span
            style={{ color: 'var(--sem-good-text)' }}
            className="inline-flex items-center gap-1 font-medium"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: 'var(--sem-good)' }}
            />
            Gövde
          </span>
          <span
            style={{ color: 'var(--sem-loop-text)' }}
            className="inline-flex items-center gap-1 font-medium"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: 'var(--sem-loop)' }}
            />
            Geri dönüş
          </span>
        </div>
      </div>

      <Handle
        type="source"
        position={sourcePosition}
        style={{ backgroundColor: 'var(--sem-loop)', borderColor: 'var(--bg-surface)' }}
        className="!h-2.5 !w-2.5 !border-2"
      />
    </div>
  );
};

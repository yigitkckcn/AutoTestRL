import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { CornerDownLeft, CheckCircle2 } from 'lucide-react';
import type { GraphNodeData } from '../../types';

export const ReturnNode: React.FC<NodeProps> = ({
  data,
  selected,
  sourcePosition = Position.Bottom,
  targetPosition = Position.Top,
}) => {
  const nodeData = data as unknown as GraphNodeData;
  const isExit = nodeData.isExit || nodeData.nodeType === 'exit';
  const expression = (nodeData.condition || nodeData.code || nodeData.label || '').trim();

  if (isExit) {
    return (
      <div
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: selected ? 'var(--sem-neutral)' : 'var(--border-subtle)',
          boxShadow: selected
            ? '0 0 0 3px var(--sem-neutral-bg), var(--shadow-node)'
            : 'var(--shadow-node)',
        }}
        className="relative w-[208px] rounded-xl border transition-all duration-150 overflow-hidden"
      >
        <Handle
          type="target"
          position={targetPosition}
          style={{ backgroundColor: 'var(--sem-neutral)', borderColor: 'var(--bg-surface)' }}
          className="!h-2.5 !w-2.5 !border-2"
        />
        <div className="h-[3px] w-full" style={{ backgroundColor: 'var(--sem-neutral)' }} />
        <div className="px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              style={{
                backgroundColor: 'var(--sem-neutral-bg)',
                color: 'var(--sem-neutral-text)',
              }}
              className="flex h-5 w-5 items-center justify-center rounded-md shrink-0"
            >
              <CheckCircle2 className="h-3 w-3" />
            </span>
            <span className="text-xs font-medium text-[var(--text-primary)] truncate">
              {nodeData.label || 'Çıkış'}
            </span>
          </div>
          <span className="font-mono text-[10px] text-[var(--text-muted)] bg-[var(--bg-subtle)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] tabular-nums shrink-0">
            L{nodeData.lineStart}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: selected ? 'var(--sem-danger)' : 'var(--border-subtle)',
        boxShadow: selected
          ? '0 0 0 3px var(--sem-danger-bg), var(--shadow-node)'
          : 'var(--shadow-node)',
      }}
      className="relative w-[244px] rounded-xl border transition-all duration-150 overflow-hidden"
    >
      <Handle
        type="target"
        position={targetPosition}
        style={{ backgroundColor: 'var(--sem-danger)', borderColor: 'var(--bg-surface)' }}
        className="!h-2.5 !w-2.5 !border-2"
      />

      <div className="h-[3px] w-full" style={{ backgroundColor: 'var(--sem-danger)' }} />

      <div className="px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              style={{
                backgroundColor: 'var(--sem-danger-bg)',
                color: 'var(--sem-danger-text)',
              }}
              className="flex h-5 w-5 items-center justify-center rounded-md shrink-0"
            >
              <CornerDownLeft className="h-3 w-3" />
            </span>
            <span
              style={{ color: 'var(--sem-danger-text)' }}
              className="text-[10px] font-semibold uppercase tracking-wider"
            >
              Return
            </span>
          </div>
          <span className="font-mono text-[10px] text-[var(--text-muted)] bg-[var(--bg-subtle)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] tabular-nums shrink-0">
            L{nodeData.lineStart}
          </span>
        </div>

        <p
          style={{ borderColor: 'var(--sem-danger-border)' }}
          className="mt-2 font-mono text-[11.5px] text-[var(--text-primary)] truncate bg-[var(--bg-subtle)] px-2.5 py-1.5 rounded-lg border"
          title={expression}
        >
          {expression}
        </p>
      </div>

      <Handle
        type="source"
        position={sourcePosition}
        style={{ backgroundColor: 'var(--sem-danger)', borderColor: 'var(--bg-surface)' }}
        className="!h-2.5 !w-2.5 !border-2"
      />
    </div>
  );
};

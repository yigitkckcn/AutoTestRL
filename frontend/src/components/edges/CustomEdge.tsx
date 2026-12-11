import React from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  type EdgeProps,
  getSmoothStepPath,
} from '@xyflow/react';
import type { GraphEdgeData } from '../../types';

export const CustomEdge: React.FC<EdgeProps> = ({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  data,
  selected,
}) => {
  const edgeData = (data || {}) as GraphEdgeData;
  const branchType = edgeData.branchType || 'normal';

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 12,
  });

  let strokeColor = 'var(--edge-normal)';
  let strokeWidth = 1.65;
  let strokeDasharray: string | undefined;

  if (branchType === 'true') {
    strokeColor = 'var(--sem-good)';
    strokeWidth = 1.9;
  } else if (branchType === 'false') {
    strokeColor = 'var(--sem-danger)';
    strokeWidth = 1.9;
  } else if (branchType === 'loop') {
    strokeColor = 'var(--sem-loop)';
    strokeWidth = 1.9;
    strokeDasharray = '5 4';
  }

  if (selected) {
    strokeColor = 'var(--accent)';
    strokeWidth = 2.4;
  }

  const customStyle: React.CSSProperties = {
    ...style,
    stroke: strokeColor,
    strokeWidth,
    strokeDasharray,
    transition: 'stroke 150ms ease, stroke-width 150ms ease',
  };

  const hasBadge = branchType === 'true' || branchType === 'false' || branchType === 'loop';

  return (
    <>
      <BaseEdge id={id} path={edgePath} style={customStyle} markerEnd={markerEnd} />
      {hasBadge && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'none',
            }}
            className="nodrag nopan"
          >
            {branchType === 'true' && (
              <span
                style={{
                  backgroundColor: 'var(--edge-badge-true-bg)',
                  color: 'var(--sem-good-text)',
                  borderColor: 'var(--sem-good-border)',
                }}
                className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold font-mono border shadow-2xs"
              >
                True
              </span>
            )}
            {branchType === 'false' && (
              <span
                style={{
                  backgroundColor: 'var(--edge-badge-false-bg)',
                  color: 'var(--sem-danger-text)',
                  borderColor: 'var(--sem-danger-border)',
                }}
                className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold font-mono border shadow-2xs"
              >
                False
              </span>
            )}
            {branchType === 'loop' && (
              <span
                style={{
                  backgroundColor: 'var(--edge-badge-loop-bg)',
                  color: 'var(--sem-loop-text)',
                  borderColor: 'var(--sem-loop-border)',
                }}
                className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold font-mono border shadow-2xs"
              >
                Döngü
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
};

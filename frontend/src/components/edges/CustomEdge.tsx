import React from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  type EdgeProps,
  getSmoothStepPath,
} from '@xyflow/react';
import { Check, X, RotateCcw } from 'lucide-react';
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
    borderRadius: 14,
  });

  // Dynamic styling based on branch type
  let strokeColor = '#64748b'; // slate-500
  let strokeWidth = 1.75;
  let strokeDasharray: string | undefined = undefined;

  if (branchType === 'true') {
    strokeColor = '#10b981'; // emerald-500
    strokeWidth = 2;
  } else if (branchType === 'false') {
    strokeColor = '#f43f5e'; // rose-500
    strokeWidth = 2;
  } else if (branchType === 'loop') {
    strokeColor = '#a855f7'; // purple-500
    strokeWidth = 2;
    strokeDasharray = '5,5';
  } else if (selected) {
    strokeColor = '#38bdf8'; // sky-400
    strokeWidth = 2.5;
  }

  const customStyle: React.CSSProperties = {
    ...style,
    stroke: strokeColor,
    strokeWidth,
    strokeDasharray,
    transition: 'stroke 0.2s, stroke-width 0.2s',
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
              pointerEvents: 'all',
            }}
            className="nodrag nopan"
          >
            {branchType === 'true' && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide bg-emerald-950/90 text-emerald-300 border border-emerald-500/50 shadow-md backdrop-blur-sm">
                <Check className="w-3 h-3 text-emerald-400" />
                True
              </span>
            )}
            {branchType === 'false' && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide bg-rose-950/90 text-rose-300 border border-rose-500/50 shadow-md backdrop-blur-sm">
                <X className="w-3 h-3 text-rose-400" />
                False
              </span>
            )}
            {branchType === 'loop' && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide bg-purple-950/90 text-purple-300 border border-purple-500/50 shadow-md backdrop-blur-sm">
                <RotateCcw className="w-3 h-3 text-purple-400" />
                Döngü
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
};

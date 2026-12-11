import dagre from 'dagre';
import { Position } from '@xyflow/react';
import type { GraphData, LayoutDirection } from '../types';

function getNodeDimensions(node: GraphData['nodes'][0]): { width: number; height: number } {
  const type = node.type || node.data.nodeType;
  switch (type) {
    case 'entry':
      return { width: 256, height: 86 };
    case 'decision':
      return { width: 268, height: 108 };
    case 'loop':
      return { width: 268, height: 102 };
    case 'statement': {
      const lines =
        node.data.statements && node.data.statements.length > 0
          ? node.data.statements
          : (node.data.code || '').split('\n').filter((l) => l.trim());
      const visibleCount = Math.min(Math.max(lines.length, 1), 4);
      return { width: 268, height: 68 + visibleCount * 20 };
    }
    case 'return':
      return { width: 244, height: 84 };
    case 'exit':
      return { width: 208, height: 64 };
    case 'ast':
      return { width: 216, height: 78 };
    default:
      return { width: 248, height: 88 };
  }
}

export function applyDagreLayout(
  graphData: GraphData,
  direction: LayoutDirection = 'TB'
): GraphData {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));

  const isHorizontal = direction === 'LR';

  g.setGraph({
    rankdir: direction,
    align: undefined,
    nodesep: isHorizontal ? 44 : 48,
    ranksep: isHorizontal ? 84 : 68,
    marginx: 32,
    marginy: 32,
  });

  const nodeDimMap = new Map<string, { width: number; height: number }>();

  for (const node of graphData.nodes) {
    const dim = getNodeDimensions(node);
    nodeDimMap.set(node.id, dim);
    g.setNode(node.id, { width: dim.width, height: dim.height });
  }

  for (const edge of graphData.edges) {
    if (nodeDimMap.has(edge.source) && nodeDimMap.has(edge.target)) {
      g.setEdge(edge.source, edge.target);
    }
  }

  dagre.layout(g);

  const sourcePosition = isHorizontal ? Position.Right : Position.Bottom;
  const targetPosition = isHorizontal ? Position.Left : Position.Top;

  const positionedNodes = graphData.nodes.map((node) => {
    const nodeWithPosition = g.node(node.id);
    const dim = nodeDimMap.get(node.id) || { width: 248, height: 88 };

    if (!nodeWithPosition) {
      return node;
    }

    return {
      ...node,
      sourcePosition,
      targetPosition,
      position: {
        x: nodeWithPosition.x - dim.width / 2,
        y: nodeWithPosition.y - dim.height / 2,
      },
    };
  });

  return {
    ...graphData,
    nodes: positionedNodes,
  };
}

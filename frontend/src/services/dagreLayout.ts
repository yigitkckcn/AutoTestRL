import dagre from 'dagre';
import type { GraphData, LayoutDirection } from '../types';

function getNodeDimensions(node: GraphData['nodes'][0]): { width: number; height: number } {
  const type = node.type || node.data.nodeType;
  switch (type) {
    case 'entry':
      return { width: 280, height: 110 };
    case 'decision':
      return { width: 300, height: 120 };
    case 'loop':
      return { width: 280, height: 115 };
    case 'statement': {
      const stmtCount = node.data.statements?.length || 1;
      return { width: 300, height: Math.min(220, 95 + stmtCount * 22) };
    }
    case 'return':
      return { width: 260, height: 95 };
    case 'exit':
      return { width: 220, height: 85 };
    case 'ast':
      return { width: 240, height: 90 };
    default:
      return { width: 260, height: 100 };
  }
}

export function applyDagreLayout(
  graphData: GraphData,
  direction: LayoutDirection = 'TB'
): GraphData {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));

  g.setGraph({
    rankdir: direction,
    align: 'DL',
    nodesep: direction === 'TB' ? 60 : 70,
    ranksep: direction === 'TB' ? 80 : 90,
    marginx: 40,
    marginy: 40,
  });

  const nodeDimMap = new Map<string, { width: number; height: number }>();

  for (const node of graphData.nodes) {
    const dim = getNodeDimensions(node);
    nodeDimMap.set(node.id, dim);
    g.setNode(node.id, { width: dim.width, height: dim.height });
  }

  for (const edge of graphData.edges) {
    // Check if both source and target exist
    if (nodeDimMap.has(edge.source) && nodeDimMap.has(edge.target)) {
      g.setEdge(edge.source, edge.target);
    }
  }

  dagre.layout(g);

  const positionedNodes = graphData.nodes.map((node) => {
    const nodeWithPosition = g.node(node.id);
    const dim = nodeDimMap.get(node.id) || { width: 250, height: 100 };

    if (!nodeWithPosition) {
      return node;
    }

    return {
      ...node,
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

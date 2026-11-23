import React, { useCallback, useEffect } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Node,
  type Edge,
  BackgroundVariant,
  MarkerType,
} from '@xyflow/react';
import { nodeTypes } from './nodes';
import { edgeTypes } from './edges';
import type { GraphData, GraphNodeData } from '../types';

interface CanvasProps {
  graphData: GraphData;
  onSelectNode: (node: Node | null) => void;
  selectedNodeId?: string | null;
}

export const Canvas: React.FC<CanvasProps> = ({
  graphData,
  onSelectNode,
  selectedNodeId,
}) => {
  const { fitView } = useReactFlow();

  // Convert graphData.nodes to ReactFlow Node array
  const initialNodes = graphData.nodes.map((n) => ({
    ...n,
    selected: n.id === selectedNodeId,
  })) as Node[];

  // Convert graphData.edges to ReactFlow Edge array
  const initialEdges = graphData.edges.map((e) => ({
    ...e,
    markerEnd: {
      type: MarkerType.ArrowClosed,
      width: 14,
      height: 14,
      color:
        e.data?.branchType === 'true'
          ? '#10b981'
          : e.data?.branchType === 'false'
          ? '#f43f5e'
          : e.data?.branchType === 'loop'
          ? '#a855f7'
          : '#64748b',
    },
  })) as Edge[];

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Sync internal state when graphData updates
  useEffect(() => {
    const formattedNodes = graphData.nodes.map((n) => ({
      ...n,
      selected: n.id === selectedNodeId,
    })) as Node[];

    const formattedEdges = graphData.edges.map((e) => ({
      ...e,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 14,
        height: 14,
        color:
          e.data?.branchType === 'true'
            ? '#10b981'
            : e.data?.branchType === 'false'
            ? '#f43f5e'
            : e.data?.branchType === 'loop'
            ? '#a855f7'
            : '#64748b',
      },
    })) as Edge[];

    setNodes(formattedNodes);
    setEdges(formattedEdges);

    // Auto fit view after layout
    setTimeout(() => {
      fitView({ padding: 0.2, duration: 400 });
    }, 50);
  }, [graphData, selectedNodeId, fitView, setNodes, setEdges]);

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      onSelectNode(node);
    },
    [onSelectNode]
  );

  const handlePaneClick = useCallback(() => {
    onSelectNode(null);
  }, [onSelectNode]);

  // Node color helper for minimap
  const getNodeColor = (node: Node) => {
    const data = node.data as unknown as GraphNodeData;
    const type = node.type || data?.nodeType;
    switch (type) {
      case 'entry':
        return '#10b981';
      case 'decision':
        return '#f59e0b';
      case 'loop':
        return '#a855f7';
      case 'statement':
        return '#38bdf8';
      case 'return':
      case 'exit':
        return '#f43f5e';
      case 'ast':
        return '#818cf8';
      default:
        return '#64748b';
    }
  };

  return (
    <div id="flow-canvas-container" className="h-full w-full relative bg-slate-950">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        onPaneClick={handlePaneClick}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        minZoom={0.15}
        maxZoom={2.5}
        fitView
        proOptions={{ hideAttribution: true }}
        className="touch-none"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1.5}
          color="#1e293b"
        />

        <Controls
          className="!bg-slate-900 !border-slate-800 !rounded-lg !shadow-xl !fill-slate-300 [&>button]:!bg-slate-900 [&>button]:!border-slate-800 [&>button]:!text-slate-300 [&>button:hover]:!bg-slate-800 [&>button:hover]:!text-white"
          showInteractive={false}
        />

        <MiniMap
          nodeColor={getNodeColor}
          nodeStrokeWidth={3}
          zoomable
          pannable
          className="!bg-slate-900/90 !border !border-slate-800 !rounded-xl !shadow-2xl overflow-hidden backdrop-blur-md"
          maskColor="rgba(15, 23, 42, 0.7)"
        />
      </ReactFlow>
    </div>
  );
};

import dagre from '@dagrejs/dagre';
import { Node, Edge } from '@xyflow/react';

export const getLayoutedElements = (
  nodes: Node[],
  edges: Edge[],
  direction: 'LR' | 'TB' = 'LR'
): { nodes: Node[]; edges: Edge[] } => {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));

  dagreGraph.setGraph({
    rankdir: direction,
    nodesep: 90,
    ranksep: 140,
    marginx: 60,
    marginy: 60,
  });

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: 76, height: 76 });
  });

  edges.forEach((edge) => {
    // Exclude self-loops from dagre layout calculation to prevent layout distortion
    if (edge.source !== edge.target) {
      dagreGraph.setEdge(edge.source, edge.target);
    }
  });

  dagre.layout(dagreGraph);

  const layoutedNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    return {
      ...node,
      position: {
        x: nodeWithPosition ? nodeWithPosition.x - 38 : (node.position?.x ?? 100),
        y: nodeWithPosition ? nodeWithPosition.y - 38 : (node.position?.y ?? 100),
      },
    };
  });

  return { nodes: layoutedNodes, edges };
};

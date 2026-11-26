import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Node,
  Edge,
  MarkerType,
  BackgroundVariant,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { StateNode } from './StateNode';
import { SelfLoopEdge } from './SelfLoopEdge';
import { Machine } from '../../types/automata';
import { getLayoutedElements } from './layout';
import { exportDiagramAsPng, exportDiagramAsSvg, copyDiagramToClipboard } from './diagramExport';
import {
  Download,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  RotateCcw,
  FileImage,
  FileCode,
  Sparkles,
} from 'lucide-react';

const nodeTypes = {
  stateNode: StateNode,
};

const edgeTypes = {
  selfLoop: SelfLoopEdge,
};

interface AutomataCanvasProps {
  machine: Machine;
  highlightedStates?: string[];
  unreachableStates?: string[];
  readOnly?: boolean;
  title?: string;
  isDark?: boolean;
}

const EMPTY_ARRAY: string[] = [];

function computeLayout(
  machine: Machine,
  highlightedStates: string[] = EMPTY_ARRAY,
  unreachableStates: string[] = EMPTY_ARRAY,
  isDark: boolean = true
): { nodes: Node[]; edges: Edge[] } {
  const rawNodes: Node[] = machine.states.map((s) => {
    const isInitial = s === machine.initial_state;
    const output = machine.type === 'MOORE' ? machine.state_outputs?.[s] : null;
    const isHighlighted = highlightedStates.includes(s);
    const isUnreach = unreachableStates.includes(s);

    let displayLabel = s;
    const metaLabel = machine.state_metadata?.[s]?.label;
    if (metaLabel && !metaLabel.includes('/')) {
      displayLabel = metaLabel;
    }

    return {
      id: s,
      type: 'stateNode',
      position: { x: 0, y: 0 },
      data: {
        id: s,
        label: displayLabel,
        isInitial,
        output,
        machineType: machine.type,
        isHighlighted,
        isUnreachable: isUnreach,
      },
    };
  });

  const grouped: Record<
    string,
    { from: string; to: string; labels: string[]; isLoop: boolean }
  > = {};

  machine.transitions.forEach((t) => {
    const key = `${t.from_state}->${t.to_state}`;
    const labelStr =
      machine.type === 'MEALY'
        ? `${t.input_symbol}/${t.output_symbol ?? '-'}`
        : t.input_symbol;

    if (!grouped[key]) {
      grouped[key] = {
        from: t.from_state,
        to: t.to_state,
        labels: [],
        isLoop: t.from_state === t.to_state,
      };
    }
    if (!grouped[key].labels.includes(labelStr)) {
      grouped[key].labels.push(labelStr);
    }
  });

  const rawEdges: Edge[] = Object.entries(grouped).map(([key, item], idx) => {
    const isLoop = item.isLoop;
    const combinedLabel = item.labels.join(', ');

    return {
      id: `e_${item.from}_${item.to}_${idx}`,
      source: item.from,
      target: item.to,
      sourceHandle: isLoop ? 'top-source' : undefined,
      targetHandle: isLoop ? 'top-target' : undefined,
      type: isLoop ? 'selfLoop' : 'default',
      label: combinedLabel,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 16,
        height: 16,
        color: '#06b6d4',
      },
      style: {
        stroke: '#6366f1',
        strokeWidth: 2,
        filter: 'drop-shadow(0 0 4px rgba(99, 102, 241, 0.45))',
      },
      labelStyle: {
        fontSize: 11,
        fontFamily: "'JetBrains Mono', monospace",
        fontWeight: 700,
        fill: '#22d3ee',
      },
      labelBgStyle: {
        fill: '#080c18',
        fillOpacity: 0.95,
        stroke: 'rgba(6, 182, 212, 0.45)',
        strokeWidth: 1.2,
        rx: 6,
        ry: 6,
      },
      labelBgPadding: [5, 8] as [number, number],
    };
  });

  return getLayoutedElements(rawNodes, rawEdges, 'LR');
}

const AutomataCanvasContent: React.FC<AutomataCanvasProps> = ({
  machine,
  highlightedStates = EMPTY_ARRAY,
  unreachableStates = EMPTY_ARRAY,
  readOnly = false,
  title,
  isDark = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { fitView } = useReactFlow();
  const [copied, setCopied] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const currentKey = `${machine.id || 'fsm'}_${machine.type}_${machine.states.join(',')}_${machine.transitions.length}_${highlightedStates.join(',')}_${isDark}`;

  const initialLayout = useMemo(() => {
    return computeLayout(machine, highlightedStates, unreachableStates, isDark);
  }, [currentKey]);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initialLayout.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initialLayout.edges);

  const prevKeyRef = useRef<string>(currentKey);

  // Sync state ONLY when key identity changes - single-shot, zero infinite loop
  useEffect(() => {
    if (prevKeyRef.current !== currentKey) {
      prevKeyRef.current = currentKey;
      const layout = computeLayout(machine, highlightedStates, unreachableStates, isDark);
      setNodes(layout.nodes);
      setEdges(layout.edges);
    }
  }, [currentKey, machine, highlightedStates, unreachableStates, isDark, setNodes, setEdges]);

  // Handle escape key to exit fullscreen
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  // Toolbar handlers
  const handleResetLayout = useCallback(() => {
    const relayout = computeLayout(machine, highlightedStates, unreachableStates, isDark);
    setNodes(relayout.nodes);
    setEdges(relayout.edges);
    setTimeout(() => {
      fitView({ padding: 0.25, duration: 350 });
    }, 50);
  }, [machine, highlightedStates, unreachableStates, isDark, setNodes, setEdges, fitView]);

  const handleExportPng = async () => {
    if (!containerRef.current) return;
    setIsExporting(true);
    try {
      const filename = `${machine.id || 'automaton'}_${machine.type.toLowerCase()}.png`;
      await exportDiagramAsPng(containerRef.current, filename, true);
    } catch (err) {
      console.error('Export PNG failed:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSvg = async () => {
    if (!containerRef.current) return;
    setIsExporting(true);
    try {
      const filename = `${machine.id || 'automaton'}_${machine.type.toLowerCase()}.svg`;
      await exportDiagramAsSvg(containerRef.current, filename, true);
    } catch (err) {
      console.error('Export SVG failed:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyImage = async () => {
    if (!containerRef.current) return;
    try {
      const success = await copyDiagramToClipboard(containerRef.current, true);
      if (success) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (err) {
      console.error('Copy to clipboard failed:', err);
    }
  };

  return (
    <div
      className={`relative flex flex-col transition-all duration-300 ${
        isFullscreen
          ? 'fixed inset-0 z-50 bg-[#080b14] p-6'
          : 'w-full rounded-xl border border-indigo-500/20 bg-[#0e1422]/90 backdrop-blur-md shadow-[0_8px_32px_rgba(0,0,0,0.5)] overflow-hidden'
      }`}
    >
      {/* Canvas Top Bar */}
      <div className="diagram-export-ignore flex flex-wrap items-center justify-between px-4 py-2.5 border-b border-indigo-500/15 bg-[#0c101c]/80 backdrop-blur-sm gap-2 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.8)]" />
            <span className="font-mono font-bold tracking-tight text-white uppercase text-xs">
              {title || `${machine.type} State Diagram`}
            </span>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-950/80 text-cyan-300 border border-indigo-500/30">
            {machine.states.length} {machine.states.length === 1 ? 'state' : 'states'} &bull;{' '}
            {machine.transitions.length} {machine.transitions.length === 1 ? 'transition' : 'transitions'}
          </span>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetLayout}
            title="Reset Auto-Layout & Fit View"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-700/80 bg-[#111827]/80 text-slate-300 hover:text-white hover:border-indigo-400 hover:bg-indigo-950/50 transition-all text-xs font-mono shadow-xs"
          >
            <RotateCcw className="w-3.5 h-3.5 text-indigo-400" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={handleCopyImage}
            title="Copy Diagram to Clipboard"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-700/80 bg-[#111827]/80 text-slate-300 hover:text-white hover:border-cyan-400 hover:bg-cyan-950/40 transition-all text-xs font-mono shadow-xs"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-cyan-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-cyan-400" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportPng}
            disabled={isExporting}
            title="Download PNG (High-DPI 2.5x)"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-indigo-500/30 bg-indigo-950/60 text-indigo-200 hover:text-white hover:border-indigo-400 hover:bg-indigo-900/60 transition-all text-xs font-mono shadow-xs disabled:opacity-50"
          >
            <FileImage className="w-3.5 h-3.5 text-cyan-400" />
            <span>PNG</span>
          </button>

          <button
            type="button"
            onClick={handleExportSvg}
            disabled={isExporting}
            title="Download Vector SVG"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-violet-500/30 bg-violet-950/60 text-violet-200 hover:text-white hover:border-violet-400 hover:bg-violet-900/60 transition-all text-xs font-mono shadow-xs disabled:opacity-50"
          >
            <FileCode className="w-3.5 h-3.5 text-violet-400" />
            <span>SVG</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Fullscreen'}
            className="p-1 rounded-md border border-slate-700/80 bg-[#111827]/80 text-slate-300 hover:text-cyan-300 hover:border-cyan-400 hover:bg-cyan-950/30 transition-all ml-0.5"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-cyan-400" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
            )}
          </button>
        </div>
      </div>

      {/* Main Diagram Canvas */}
      <div
        ref={containerRef}
        className={`relative w-full overflow-hidden bg-[#080b14] ${
          isFullscreen ? 'flex-1 h-full min-h-[550px]' : 'h-[440px]'
        }`}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          nodesDraggable={!readOnly}
          nodesConnectable={false}
          elementsSelectable={true}
          fitView
          fitViewOptions={{ padding: 0.25 }}
          minZoom={0.2}
          maxZoom={2.5}
          proOptions={{ hideAttribution: true }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={20}
            size={1.2}
            color="#1e293b"
          />
          <Controls
            className="!bg-[#0e1422]/90 !border-indigo-500/30 !text-slate-300 !shadow-[0_4px_20px_rgba(0,0,0,0.6)] !backdrop-blur-md"
            showInteractive={false}
          />
          <MiniMap
            nodeColor={(n) =>
              n.id === machine.initial_state
                ? '#06b6d4'
                : '#4f46e5'
            }
            maskColor="rgba(8, 11, 20, 0.85)"
            className="!bg-[#0a0f1d] !border !border-indigo-500/30 rounded-lg overflow-hidden !shadow-md"
          />
        </ReactFlow>
      </div>
    </div>
  );
};

export const AutomataCanvas: React.FC<AutomataCanvasProps> = (props) => {
  return (
    <ReactFlowProvider>
      <AutomataCanvasContent {...props} />
    </ReactFlowProvider>
  );
};

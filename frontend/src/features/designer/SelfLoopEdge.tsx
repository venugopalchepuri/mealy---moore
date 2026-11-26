import React from 'react';
import { BaseEdge, EdgeLabelRenderer, EdgeProps } from '@xyflow/react';

export const SelfLoopEdge = ({
  id,
  sourceX,
  sourceY,
  label,
  markerEnd,
  style,
  selected,
}: EdgeProps) => {
  const radiusX = 28;
  const radiusY = 32;
  const x1 = sourceX - 14;
  const y1 = sourceY - 26;
  const x2 = sourceX + 14;
  const y2 = sourceY - 26;

  const path = `M ${x1} ${y1} C ${x1 - radiusX} ${y1 - radiusY}, ${x2 + radiusX} ${y2 - radiusY}, ${x2} ${y2}`;
  const labelX = sourceX;
  const labelY = sourceY - radiusY - 14;

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{
          ...style,
          stroke: selected ? '#22d3ee' : '#6366f1',
          strokeWidth: selected ? 2.5 : 1.8,
          filter: selected
            ? 'drop-shadow(0 0 8px rgba(6, 182, 212, 0.8))'
            : 'drop-shadow(0 0 5px rgba(99, 102, 241, 0.5))',
        }}
      />
      {label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold select-none transition-all shadow-md ${
              selected
                ? 'bg-cyan-950/95 text-cyan-200 border border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.5)]'
                : 'bg-[#0c101c]/90 text-indigo-200 border border-indigo-500/40 shadow-[0_0_8px_rgba(99,102,241,0.25)] hover:border-cyan-400'
            }`}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
};

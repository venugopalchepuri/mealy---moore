import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';

interface StateNodeData {
  id: string;
  label: string;
  isInitial: boolean;
  output?: string | null;
  machineType: 'MEALY' | 'MOORE';
  isHighlighted?: boolean;
  isUnreachable?: boolean;
}

export const StateNode = memo(({ data }: { data: StateNodeData }) => {
  const { label, isInitial, output, machineType, isHighlighted, isUnreachable } = data;

  const isMoore = machineType === 'MOORE';
  const hasOutput = output !== undefined && output !== null && output !== '';

  return (
    <div className="relative group">
      {/* Futuristic Initial State Indicator */}
      {isInitial && (
        <div className="absolute -left-12 top-1/2 -translate-y-1/2 flex items-center select-none pointer-events-none z-10">
          <div className="flex items-center gap-1 bg-indigo-950/90 border border-cyan-500/50 rounded-full px-2 py-0.5 shadow-[0_0_12px_rgba(6,182,212,0.4)]">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
            <span className="text-[9px] font-mono font-bold tracking-wider uppercase text-cyan-300">
              start
            </span>
          </div>
          <svg
            className="w-4 h-4 text-cyan-400 drop-shadow-[0_0_6px_rgba(6,182,212,0.6)] -ml-0.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="4" y1="12" x2="20" y2="12" />
            <polyline points="14 6 20 12 14 18" />
          </svg>
        </div>
      )}

      {/* Main State Node Vessel */}
      <div
        className={`w-[76px] h-[76px] rounded-full flex flex-col items-center justify-center transition-all duration-300 select-none relative cursor-pointer ${
          isHighlighted
            ? 'bg-gradient-to-br from-indigo-950 via-cyan-950 to-slate-900 border-2 border-cyan-300 ring-4 ring-cyan-500/50 shadow-[0_0_30px_rgba(6,182,212,0.85)] scale-110'
            : isUnreachable
            ? 'bg-gradient-to-br from-slate-950 to-rose-950/60 border-2 border-rose-500/80 shadow-[0_0_18px_rgba(244,63,94,0.4)]'
            : isInitial
            ? 'bg-gradient-to-br from-[#0d1424] via-[#0f192e] to-[#162340] border-2 border-indigo-400/90 hover:border-cyan-300 shadow-[0_0_18px_rgba(99,102,241,0.35)] hover:shadow-[0_0_25px_rgba(6,182,212,0.6)]'
            : 'bg-gradient-to-br from-[#0b101c] via-[#0e1628] to-[#141e36] border border-indigo-500/40 hover:border-cyan-400 shadow-[0_4px_20px_rgba(0,0,0,0.6)] hover:shadow-[0_0_22px_rgba(6,182,212,0.45)] hover:scale-105'
        }`}
      >
        {/* Subtle Ambient Inner Glow */}
        <div className="absolute inset-1 rounded-full bg-gradient-to-tr from-transparent via-indigo-500/5 to-cyan-400/10 pointer-events-none" />

        {/* State Label */}
        <span
          className={`font-mono font-bold tracking-tight text-center truncate max-w-[62px] px-1 z-10 transition-colors ${
            isHighlighted
              ? 'text-cyan-200 text-sm drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]'
              : isUnreachable
              ? 'text-rose-300 text-xs'
              : 'text-slate-100 group-hover:text-cyan-300 text-sm'
          }`}
        >
          {label}
        </span>

        {/* Moore Output Label (/out) - High-tech Badge */}
        {isMoore && hasOutput && (
          <div className="z-10 mt-0.5">
            <span className="inline-flex items-center gap-0.5 text-[10px] font-mono font-extrabold px-1.5 py-0.2 rounded-full bg-cyan-950/90 text-cyan-300 border border-cyan-500/50 shadow-[0_0_10px_rgba(6,182,212,0.3)]">
              <span className="opacity-60">/</span>
              <span>{output}</span>
            </span>
          </div>
        )}

        {/* Unreachable tag */}
        {isUnreachable && (
          <span className="absolute -top-3.5 z-20 text-[8px] font-mono tracking-wider uppercase bg-rose-950 text-rose-300 font-bold px-1.5 py-0.5 rounded-full border border-rose-500/60 shadow-[0_0_8px_rgba(244,63,94,0.5)]">
            unreachable
          </span>
        )}

        {/* Left (Target) handle */}
        <Handle
          type="target"
          position={Position.Left}
          className="!w-2.5 !h-2.5 !bg-indigo-400 !border !border-indigo-200 opacity-0 group-hover:opacity-100 transition-opacity shadow-[0_0_8px_rgba(99,102,241,0.8)]"
        />

        {/* Right (Source) handle */}
        <Handle
          type="source"
          position={Position.Right}
          className="!w-2.5 !h-2.5 !bg-cyan-400 !border !border-cyan-200 opacity-0 group-hover:opacity-100 transition-opacity shadow-[0_0_8px_rgba(6,182,212,0.8)]"
        />

        {/* Top Handles for self-loops and arches */}
        <Handle
          type="target"
          position={Position.Top}
          id="top-target"
          className="!w-2.5 !h-2.5 !bg-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity"
        />
        <Handle
          type="source"
          position={Position.Top}
          id="top-source"
          className="!w-2.5 !h-2.5 !bg-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity"
        />

        {/* Bottom Handles */}
        <Handle
          type="target"
          position={Position.Bottom}
          id="bottom-target"
          className="!w-2.5 !h-2.5 !bg-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity"
        />
        <Handle
          type="source"
          position={Position.Bottom}
          id="bottom-source"
          className="!w-2.5 !h-2.5 !bg-cyan-400 opacity-0 group-hover:opacity-100 transition-opacity"
        />
      </div>
    </div>
  );
});

StateNode.displayName = 'StateNode';

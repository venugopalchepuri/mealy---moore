import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowRight,
  Plus,
  Trash2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Download,
  Upload,
  Copy,
  Check,
  RotateCcw,
  Sparkles,
  Eye,
  FileSpreadsheet,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  CheckCircle2,
  FileCode2,
  Table,
  Layers,
  Cpu,
  ArrowRightLeft,
  Activity,
  Sliders,
  Split,
  Binary,
  Maximize2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AutomataCanvas } from './features/designer/AutomataCanvas';
import { Machine, Transition, ConversionResponse, SimulationResponse } from './types/automata';
import { automataApi } from './services/api';

type ConversionDirection = 'MEALY_TO_MOORE' | 'MOORE_TO_MEALY';
type InputViewMode = 'table' | 'preview' | 'json';
type ResultWorkspaceTab = 'comparison' | 'diagram' | 'matrix' | 'trace' | 'simulation';

interface MealyRow {
  id: string;
  from_state: string;
  input_symbol: string;
  to_state: string;
  output_symbol: string;
}

interface MooreRow {
  id: string;
  state: string;
  output: string;
  input_symbol: string;
  to_state: string;
}

export const App: React.FC = () => {
  // Main Conversion Configuration
  const [direction, setDirection] = useState<ConversionDirection>('MEALY_TO_MOORE');
  const [viewMode, setViewMode] = useState<InputViewMode>('table');
  const [resultTab, setResultTab] = useState<ResultWorkspaceTab>('comparison');
  const [initialConvention, setInitialConvention] = useState<string>('default_symbol');
  const [explicitInitialOutput, setExplicitInitialOutput] = useState<string>('0');

  // Mealy Rows state
  const [mealyRows, setMealyRows] = useState<MealyRow[]>([
    { id: '1', from_state: 'q0', input_symbol: '0', to_state: 'q1', output_symbol: '0' },
    { id: '2', from_state: 'q0', input_symbol: '1', to_state: 'q2', output_symbol: '1' },
    { id: '3', from_state: 'q1', input_symbol: '0', to_state: 'q1', output_symbol: '1' },
    { id: '4', from_state: 'q1', input_symbol: '1', to_state: 'q2', output_symbol: '0' },
    { id: '5', from_state: 'q2', input_symbol: '0', to_state: 'q0', output_symbol: '0' },
    { id: '6', from_state: 'q2', input_symbol: '1', to_state: 'q1', output_symbol: '1' },
  ]);
  const [mealyInitialState, setMealyInitialState] = useState<string>('q0');

  // Moore Rows state
  const [mooreRows, setMooreRows] = useState<MooreRow[]>([
    { id: '1', state: 'S0', output: '1', input_symbol: '0', to_state: 'S0' },
    { id: '2', state: 'S0', output: '1', input_symbol: '1', to_state: 'S1' },
    { id: '3', state: 'S1', output: '0', input_symbol: '0', to_state: 'S2' },
    { id: '4', state: 'S1', output: '0', input_symbol: '1', to_state: 'S0' },
    { id: '5', state: 'S2', output: '0', input_symbol: '0', to_state: 'S1' },
    { id: '6', state: 'S2', output: '0', input_symbol: '1', to_state: 'S2' },
  ]);
  const [mooreInitialState, setMooreInitialState] = useState<string>('S0');

  // JSON input state
  const [jsonInput, setJsonInput] = useState<string>('');

  // Execution & Results state
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [conversionResult, setConversionResult] = useState<ConversionResponse | null>(null);
  const [showSteps, setShowSteps] = useState<boolean>(true);
  const [copiedTable, setCopiedTable] = useState<boolean>(false);
  const [tableFormat, setTableFormat] = useState<'matrix' | 'list'>('matrix');

  // Simulation Verification state
  const [simInputString, setSimInputString] = useState<string>('0110');
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simTargetResult, setSimTargetResult] = useState<SimulationResponse | null>(null);
  const [simSourceResult, setSimSourceResult] = useState<SimulationResponse | null>(null);
  const [simStepIndex, setSimStepIndex] = useState<number>(0);
  const [isPlayingSim, setIsPlayingSim] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Derive unique states and alphabets for Mealy
  const mealyDerived = useMemo(() => {
    const stateSet = new Set<string>();
    const inSet = new Set<string>();
    const outSet = new Set<string>();
    mealyRows.forEach((r) => {
      if (r.from_state.trim()) stateSet.add(r.from_state.trim());
      if (r.to_state.trim()) stateSet.add(r.to_state.trim());
      if (r.input_symbol.trim()) inSet.add(r.input_symbol.trim());
      if (r.output_symbol.trim()) outSet.add(r.output_symbol.trim());
    });
    return {
      states: Array.from(stateSet),
      inputAlphabet: Array.from(inSet),
      outputAlphabet: Array.from(outSet),
    };
  }, [mealyRows]);

  // Derive unique states and alphabets for Moore
  const mooreDerived = useMemo(() => {
    const stateSet = new Set<string>();
    const inSet = new Set<string>();
    const outSet = new Set<string>();
    mooreRows.forEach((r) => {
      if (r.state.trim()) stateSet.add(r.state.trim());
      if (r.to_state.trim()) stateSet.add(r.to_state.trim());
      if (r.input_symbol.trim()) inSet.add(r.input_symbol.trim());
      if (r.output.trim()) outSet.add(r.output.trim());
    });
    return {
      states: Array.from(stateSet),
      inputAlphabet: Array.from(inSet),
      outputAlphabet: Array.from(outSet),
    };
  }, [mooreRows]);

  // Auto-sync initial state when states change
  useEffect(() => {
    if (direction === 'MEALY_TO_MOORE') {
      if (mealyDerived.states.length > 0 && !mealyDerived.states.includes(mealyInitialState)) {
        setMealyInitialState(mealyDerived.states[0]);
      }
    } else {
      if (mooreDerived.states.length > 0 && !mooreDerived.states.includes(mooreInitialState)) {
        setMooreInitialState(mooreDerived.states[0]);
      }
    }
  }, [direction, mealyDerived.states, mooreDerived.states]);

  // Handle row changes for Mealy
  const handleMealyRowChange = (id: string, field: keyof MealyRow, val: string) => {
    setMealyRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: val } : row))
    );
    setValidationErrors([]);
  };

  const handleAddMealyRow = () => {
    const lastRow = mealyRows[mealyRows.length - 1];
    setMealyRows((prev) => [
      ...prev,
      {
        id: String(Date.now() + Math.random()),
        from_state: lastRow ? lastRow.from_state : 'q0',
        input_symbol: '0',
        to_state: lastRow ? lastRow.to_state : 'q0',
        output_symbol: '0',
      },
    ]);
  };

  const handleRemoveMealyRow = (id: string) => {
    if (mealyRows.length <= 1) return;
    setMealyRows((prev) => prev.filter((r) => r.id !== id));
  };

  // Handle row changes for Moore
  const handleMooreRowChange = (id: string, field: keyof MooreRow, val: string) => {
    setMooreRows((prev) => {
      const target = prev.find((r) => r.id === id);
      if (field === 'output' && target && target.state) {
        return prev.map((r) =>
          r.state === target.state ? { ...r, output: val } : r.id === id ? { ...r, output: val } : r
        );
      }
      return prev.map((row) => (row.id === id ? { ...row, [field]: val } : row));
    });
    setValidationErrors([]);
  };

  const handleAddMooreRow = () => {
    const lastRow = mooreRows[mooreRows.length - 1];
    setMooreRows((prev) => [
      ...prev,
      {
        id: String(Date.now() + Math.random()),
        state: lastRow ? lastRow.state : 'S0',
        output: lastRow ? lastRow.output : '0',
        input_symbol: '0',
        to_state: lastRow ? lastRow.to_state : 'S0',
      },
    ]);
  };

  const handleRemoveMooreRow = (id: string) => {
    if (mooreRows.length <= 1) return;
    setMooreRows((prev) => prev.filter((r) => r.id !== id));
  };

  // Reset all fields
  const handleReset = () => {
    if (direction === 'MEALY_TO_MOORE') {
      loadMealyPreset('splitting');
    } else {
      loadMoorePreset('mod3');
    }
    setConversionResult(null);
    setValidationErrors([]);
    setSimTargetResult(null);
    setSimSourceResult(null);
    setSimStepIndex(0);
  };

  // Presets
  const loadMealyPreset = (preset: string) => {
    if (preset === 'splitting') {
      setMealyRows([
        { id: '1', from_state: 'q0', input_symbol: '0', to_state: 'q1', output_symbol: '0' },
        { id: '2', from_state: 'q0', input_symbol: '1', to_state: 'q2', output_symbol: '1' },
        { id: '3', from_state: 'q1', input_symbol: '0', to_state: 'q1', output_symbol: '1' },
        { id: '4', from_state: 'q1', input_symbol: '1', to_state: 'q2', output_symbol: '0' },
        { id: '5', from_state: 'q2', input_symbol: '0', to_state: 'q0', output_symbol: '0' },
        { id: '6', from_state: 'q2', input_symbol: '1', to_state: 'q1', output_symbol: '1' },
      ]);
      setMealyInitialState('q0');
    } else if (preset === 'parity') {
      setMealyRows([
        { id: '1', from_state: 'q0', input_symbol: '0', to_state: 'q0', output_symbol: '0' },
        { id: '2', from_state: 'q0', input_symbol: '1', to_state: 'q1', output_symbol: '1' },
        { id: '3', from_state: 'q1', input_symbol: '0', to_state: 'q1', output_symbol: '1' },
        { id: '4', from_state: 'q1', input_symbol: '1', to_state: 'q0', output_symbol: '0' },
      ]);
      setMealyInitialState('q0');
    } else if (preset === 'twos') {
      setMealyRows([
        { id: '1', from_state: 'A', input_symbol: '0', to_state: 'A', output_symbol: '0' },
        { id: '2', from_state: 'A', input_symbol: '1', to_state: 'B', output_symbol: '1' },
        { id: '3', from_state: 'B', input_symbol: '0', to_state: 'B', output_symbol: '1' },
        { id: '4', from_state: 'B', input_symbol: '1', to_state: 'B', output_symbol: '0' },
      ]);
      setMealyInitialState('A');
    } else if (preset === 'clear') {
      setMealyRows([
        { id: '1', from_state: '', input_symbol: '', to_state: '', output_symbol: '' },
      ]);
      setMealyInitialState('');
    }
    setConversionResult(null);
    setValidationErrors([]);
    setSimTargetResult(null);
    setSimSourceResult(null);
  };

  const loadMoorePreset = (preset: string) => {
    if (preset === 'mod3') {
      setMooreRows([
        { id: '1', state: 'S0', output: '1', input_symbol: '0', to_state: 'S0' },
        { id: '2', state: 'S0', output: '1', input_symbol: '1', to_state: 'S1' },
        { id: '3', state: 'S1', output: '0', input_symbol: '0', to_state: 'S2' },
        { id: '4', state: 'S1', output: '0', input_symbol: '1', to_state: 'S0' },
        { id: '5', state: 'S2', output: '0', input_symbol: '0', to_state: 'S1' },
        { id: '6', state: 'S2', output: '0', input_symbol: '1', to_state: 'S2' },
      ]);
      setMooreInitialState('S0');
    } else if (preset === 'traffic') {
      setMooreRows([
        { id: '1', state: 'A', output: 'R', input_symbol: 'tick', to_state: 'A' },
        { id: '2', state: 'A', output: 'R', input_symbol: 'timer', to_state: 'B' },
        { id: '3', state: 'B', output: 'G', input_symbol: 'tick', to_state: 'B' },
        { id: '4', state: 'B', output: 'G', input_symbol: 'timer', to_state: 'C' },
        { id: '5', state: 'C', output: 'Y', input_symbol: 'tick', to_state: 'C' },
        { id: '6', state: 'C', output: 'Y', input_symbol: 'timer', to_state: 'A' },
      ]);
      setMooreInitialState('A');
    } else if (preset === 'clear') {
      setMooreRows([
        { id: '1', state: '', output: '', input_symbol: '', to_state: '' },
      ]);
      setMooreInitialState('');
    }
    setConversionResult(null);
    setValidationErrors([]);
    setSimTargetResult(null);
    setSimSourceResult(null);
  };

  // Convert current table to JSON
  const handleSwitchToJson = () => {
    try {
      const machineObj = direction === 'MEALY_TO_MOORE' ? buildMealyMachine() : buildMooreMachine();
      setJsonInput(JSON.stringify(machineObj, null, 2));
    } catch {
      const boilerplate =
        direction === 'MEALY_TO_MOORE'
          ? {
              id: 'user_mealy',
              name: 'Custom Mealy Machine',
              type: 'MEALY',
              states: ['q0', 'q1'],
              input_alphabet: ['0', '1'],
              output_alphabet: ['0', '1'],
              initial_state: 'q0',
              transitions: [
                { from_state: 'q0', to_state: 'q1', input_symbol: '0', output_symbol: '0' },
                { from_state: 'q0', to_state: 'q0', input_symbol: '1', output_symbol: '1' },
                { from_state: 'q1', to_state: 'q0', input_symbol: '0', output_symbol: '1' },
                { from_state: 'q1', to_state: 'q1', input_symbol: '1', output_symbol: '0' },
              ],
            }
          : {
              id: 'user_moore',
              name: 'Custom Moore Machine',
              type: 'MOORE',
              states: ['S0', 'S1'],
              input_alphabet: ['0', '1'],
              output_alphabet: ['0', '1'],
              initial_state: 'S0',
              state_outputs: { S0: '0', S1: '1' },
              transitions: [
                { from_state: 'S0', to_state: 'S1', input_symbol: '0' },
                { from_state: 'S0', to_state: 'S0', input_symbol: '1' },
                { from_state: 'S1', to_state: 'S0', input_symbol: '0' },
                { from_state: 'S1', to_state: 'S1', input_symbol: '1' },
              ],
            };
      setJsonInput(JSON.stringify(boilerplate, null, 2));
    }
    setViewMode('json');
  };

  // Build Mealy Machine object from table inputs
  const buildMealyMachine = (): Machine => {
    const errors: string[] = [];
    if (mealyRows.length === 0) {
      errors.push('Machine must have at least one transition row.');
    }

    const transitions: Transition[] = [];
    const seenTransitions = new Set<string>();

    mealyRows.forEach((r, idx) => {
      const from = r.from_state.trim();
      const sym = r.input_symbol.trim();
      const to = r.to_state.trim();
      const out = r.output_symbol.trim();

      if (!from || !sym || !to || !out) {
        errors.push(`Row ${idx + 1} has empty fields.`);
        return;
      }

      const key = `${from}|${sym}`;
      if (seenTransitions.has(key)) {
        errors.push(
          `Row ${idx + 1}: Duplicate transition from state '${from}' on input '${sym}' (deterministic machine required).`
        );
      }
      seenTransitions.add(key);

      transitions.push({
        from_state: from,
        input_symbol: sym,
        to_state: to,
        output_symbol: out,
      });
    });

    if (!mealyInitialState.trim()) {
      errors.push('Initial state must be specified.');
    } else if (!mealyDerived.states.includes(mealyInitialState.trim())) {
      errors.push(`Initial state '${mealyInitialState}' is not present in the machine states.`);
    }

    if (errors.length > 0) {
      throw new Error(errors.join(' '));
    }

    return {
      id: 'input_mealy',
      name: 'User Defined Mealy Machine',
      type: 'MEALY',
      states: mealyDerived.states,
      input_alphabet: mealyDerived.inputAlphabet,
      output_alphabet: mealyDerived.outputAlphabet,
      initial_state: mealyInitialState.trim(),
      transitions,
    };
  };

  // Build Moore Machine object from table inputs
  const buildMooreMachine = (): Machine => {
    const errors: string[] = [];
    if (mooreRows.length === 0) {
      errors.push('Machine must have at least one transition row.');
    }

    const transitions: Transition[] = [];
    const seenTransitions = new Set<string>();
    const stateOutputs: Record<string, string> = {};

    mooreRows.forEach((r, idx) => {
      const state = r.state.trim();
      const out = r.output.trim();
      const sym = r.input_symbol.trim();
      const to = r.to_state.trim();

      if (!state || !out || !sym || !to) {
        errors.push(`Row ${idx + 1} has empty fields.`);
        return;
      }

      if (stateOutputs[state] !== undefined && stateOutputs[state] !== out) {
        errors.push(
          `State '${state}' has conflicting outputs ('${stateOutputs[state]}' vs '${out}'). In a Moore machine, each state must have exactly one output.`
        );
      } else {
        stateOutputs[state] = out;
      }

      const key = `${state}|${sym}`;
      if (seenTransitions.has(key)) {
        errors.push(`Row ${idx + 1}: Duplicate transition from state '${state}' on input '${sym}'.`);
      }
      seenTransitions.add(key);

      transitions.push({
        from_state: state,
        input_symbol: sym,
        to_state: to,
      });
    });

    mooreDerived.states.forEach((s) => {
      if (stateOutputs[s] === undefined) {
        errors.push(`State '${s}' has no output assigned.`);
      }
    });

    if (!mooreInitialState.trim()) {
      errors.push('Initial state must be specified.');
    } else if (!mooreDerived.states.includes(mooreInitialState.trim())) {
      errors.push(`Initial state '${mooreInitialState}' is not present in the machine states.`);
    }

    if (errors.length > 0) {
      throw new Error(errors.join(' '));
    }

    return {
      id: 'input_moore',
      name: 'User Defined Moore Machine',
      type: 'MOORE',
      states: mooreDerived.states,
      input_alphabet: mooreDerived.inputAlphabet,
      output_alphabet: mooreDerived.outputAlphabet,
      initial_state: mooreInitialState.trim(),
      state_outputs: stateOutputs,
      transitions,
    };
  };

  // Safe machine builder for Visual Preview before conversion
  const inputMachineForPreview = useMemo<Machine | null>(() => {
    try {
      if (direction === 'MEALY_TO_MOORE') {
        return buildMealyMachine();
      } else {
        return buildMooreMachine();
      }
    } catch {
      return null;
    }
  }, [direction, mealyRows, mooreRows, mealyInitialState, mooreInitialState, mealyDerived, mooreDerived]);

  // Execute Conversion
  const handleConvert = async () => {
    setValidationErrors([]);
    setIsConverting(true);
    setConversionResult(null);
    setSimTargetResult(null);
    setSimSourceResult(null);
    setSimStepIndex(0);

    try {
      let machineToConvert: Machine;

      if (viewMode === 'json') {
        try {
          machineToConvert = JSON.parse(jsonInput);
        } catch (e: any) {
          throw new Error('Invalid JSON format: ' + e.message);
        }
      } else {
        if (direction === 'MEALY_TO_MOORE') {
          machineToConvert = buildMealyMachine();
        } else {
          machineToConvert = buildMooreMachine();
        }
      }

      let res: ConversionResponse;
      if (direction === 'MEALY_TO_MOORE') {
        res = await automataApi.convertMealyToMoore(
          machineToConvert,
          initialConvention,
          initialConvention === 'explicit' ? explicitInitialOutput : undefined
        );
      } else {
        res = await automataApi.convertMooreToMealy(machineToConvert);
      }

      setConversionResult(res);
      setResultTab('comparison');

      // Trigger high-tech neon confetti celebration
      try {
        confetti({
          particleCount: 45,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#06b6d4', '#6366f1', '#a855f7'],
        });
      } catch {
        // Safe fallback
      }

      // Smooth scroll to results
      setTimeout(() => {
        const el = document.getElementById('results-workspace');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (err: any) {
      setValidationErrors([err.message || 'Conversion failed. Please verify your machine inputs.']);
    } finally {
      setIsConverting(false);
    }
  };

  // Run String Simulation Verification
  const handleRunSimulation = async () => {
    if (!conversionResult || !simInputString) return;
    setIsSimulating(true);
    try {
      const sourceRes = await automataApi.runSimulation(
        conversionResult.source_machine,
        simInputString
      );
      const targetRes = await automataApi.runSimulation(
        conversionResult.target_machine,
        simInputString
      );
      setSimSourceResult(sourceRes);
      setSimTargetResult(targetRes);
      setSimStepIndex(0);
      setIsPlayingSim(false);
    } catch (err: any) {
      alert(`Simulation error: ${err.message}`);
    } finally {
      setIsSimulating(false);
    }
  };

  // Auto-play simulation timer
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isPlayingSim && simTargetResult && simTargetResult.steps.length > 0) {
      timer = setInterval(() => {
        setSimStepIndex((prev) => {
          if (prev >= simTargetResult.steps.length - 1) {
            setIsPlayingSim(false);
            return prev;
          }
          return prev + 1;
        });
      }, 900);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlayingSim, simTargetResult]);

  // Derived highlighted active state in diagram during simulation playback
  const activeSimHighlightedStates = useMemo(() => {
    if (!simTargetResult || !simTargetResult.steps[simStepIndex]) return [];
    return [simTargetResult.steps[simStepIndex].current_state];
  }, [simTargetResult, simStepIndex]);

  // Copy converted transition table to clipboard (Matrix or List)
  const handleCopyTable = () => {
    if (!conversionResult) return;
    let text = '';
    if (tableFormat === 'matrix') {
      const tt = conversionResult.transition_table;
      text += tt.headers.join('\t') + '\n';
      tt.rows.forEach((r) => {
        const line = [r.state];
        if (r.output !== null && r.output !== undefined) {
          line.push(r.output);
        }
        conversionResult.target_machine.input_alphabet.forEach((sym) => {
          line.push(r.transitions[sym] || '-');
        });
        text += line.join('\t') + '\n';
      });
    } else {
      const target = conversionResult.target_machine;
      if (target.type === 'MOORE') {
        text += 'Present State\tOutput\tInput\tNext State\n';
        target.transitions.forEach((t) => {
          const out = target.state_outputs?.[t.from_state] ?? '-';
          text += `${t.from_state}\t${out}\t${t.input_symbol}\t${t.to_state}\n`;
        });
      } else {
        text += 'Present State\tInput\tNext State\tOutput\n';
        target.transitions.forEach((t) => {
          text += `${t.from_state}\t${t.input_symbol}\t${t.to_state}\t${t.output_symbol ?? '-'}\n`;
        });
      }
    }
    navigator.clipboard.writeText(text);
    setCopiedTable(true);
    setTimeout(() => setCopiedTable(false), 2000);
  };

  // Export Converted Table as CSV
  const handleExportResultCsv = () => {
    if (!conversionResult) return;
    let csv = '';
    if (tableFormat === 'matrix') {
      const tt = conversionResult.transition_table;
      csv += tt.headers.join(',') + '\n';
      tt.rows.forEach((r) => {
        const line = [r.state];
        if (r.output !== null && r.output !== undefined) {
          line.push(r.output);
        }
        conversionResult.target_machine.input_alphabet.forEach((sym) => {
          line.push(r.transitions[sym] || '-');
        });
        csv += line.join(',') + '\n';
      });
    } else {
      const target = conversionResult.target_machine;
      if (target.type === 'MOORE') {
        csv += 'Present State,Output,Input,Next State\n';
        target.transitions.forEach((t) => {
          const out = target.state_outputs?.[t.from_state] ?? '-';
          csv += `${t.from_state},${out},${t.input_symbol},${t.to_state}\n`;
        });
      } else {
        csv += 'Present State,Input,Next State,Output\n';
        target.transitions.forEach((t) => {
          csv += `${t.from_state},${t.input_symbol},${t.to_state},${t.output_symbol ?? '-'}\n`;
        });
      }
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `converted_${conversionResult.target_machine.type.toLowerCase()}_transition_matrix.csv`
    );
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  // Export Input Table as CSV
  const handleExportInputCsv = () => {
    let csv = '';
    if (direction === 'MEALY_TO_MOORE') {
      csv += 'Present State,Input,Next State,Output\n';
      mealyRows.forEach((r) => {
        csv += `${r.from_state},${r.input_symbol},${r.to_state},${r.output_symbol}\n`;
      });
    } else {
      csv += 'State,Output,Input,Next State\n';
      mooreRows.forEach((r) => {
        csv += `${r.state},${r.output},${r.input_symbol},${r.to_state}\n`;
      });
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `input_${direction === 'MEALY_TO_MOORE' ? 'mealy' : 'moore'}_table.csv`
    );
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  // CSV Import Parser
  const handleImportCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (!content) return;

      const lines = content
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      if (lines.length === 0) return;

      const startIndex = lines[0].toLowerCase().includes('state') ? 1 : 0;
      const parsedRows = lines.slice(startIndex);

      if (direction === 'MEALY_TO_MOORE') {
        const newMealy: MealyRow[] = [];
        parsedRows.forEach((line, idx) => {
          const parts = line.split(/[,\t]/).map((p) => p.trim());
          if (parts.length >= 4) {
            newMealy.push({
              id: String(Date.now() + idx),
              from_state: parts[0],
              input_symbol: parts[1],
              to_state: parts[2],
              output_symbol: parts[3],
            });
          }
        });
        if (newMealy.length > 0) {
          setMealyRows(newMealy);
          setMealyInitialState(newMealy[0].from_state);
        }
      } else {
        const newMoore: MooreRow[] = [];
        parsedRows.forEach((line, idx) => {
          const parts = line.split(/[,\t]/).map((p) => p.trim());
          if (parts.length >= 4) {
            newMoore.push({
              id: String(Date.now() + idx),
              state: parts[0],
              output: parts[1],
              input_symbol: parts[2],
              to_state: parts[3],
            });
          }
        });
        if (newMoore.length > 0) {
          setMooreRows(newMoore);
          setMooreInitialState(newMoore[0].state);
        }
      }
      setValidationErrors([]);
      setConversionResult(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="min-h-screen bg-[#080b14] text-slate-100 font-sans antialiased relative selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Ambient Radial Lights & Grid */}
      <div className="fixed inset-0 bg-cyber-grid pointer-events-none opacity-60 z-0" />
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[400px] bg-gradient-to-b from-indigo-500/10 via-cyan-500/5 to-transparent blur-3xl pointer-events-none z-0" />
      <div className="fixed top-[450px] right-0 w-[500px] h-[500px] bg-gradient-to-l from-violet-600/10 to-transparent blur-3xl pointer-events-none z-0" />

      {/* 1. FUTURISTIC APPLICATION HEADER */}
      <header className="relative z-30 border-b border-indigo-500/20 bg-[#080b14]/85 backdrop-blur-xl sticky top-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand Logo & Title */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-950 via-[#0c1428] to-cyan-950 p-0.5 border border-cyan-400/40 shadow-[0_0_15px_rgba(6,182,212,0.35)] flex items-center justify-center">
              <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
                <defs>
                  <linearGradient id="logo-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#22d3ee" />
                    <stop offset="50%" stopColor="#6366f1" />
                    <stop offset="100%" stopColor="#a855f7" />
                  </linearGradient>
                </defs>
                <circle cx="9" cy="18" r="5" stroke="url(#logo-grad)" strokeWidth="2.2" fill="#080b14" />
                <circle cx="27" cy="10" r="4.5" stroke="url(#logo-grad)" strokeWidth="1.8" fill="#080b14" />
                <circle cx="27" cy="26" r="4.5" stroke="url(#logo-grad)" strokeWidth="1.8" fill="#080b14" />
                <path d="M 14 16 C 18 13 21 12 22.5 11" stroke="#22d3ee" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M 14 20 C 18 23 21 24 22.5 25" stroke="#a855f7" strokeWidth="1.8" strokeLinecap="round" />
                <circle cx="9" cy="18" r="2.2" fill="#22d3ee" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight bg-gradient-to-r from-white via-indigo-100 to-cyan-300 bg-clip-text text-transparent font-mono">
                  StateShift
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_rgba(6,182,212,0.9)]" />
                <span className="text-xs text-slate-400 font-medium hidden md:inline">
                  Mealy ↔ Moore Machine Converter
                </span>
              </div>
            </div>
          </div>

          {/* Conversion Direction High-Tech Segmented Switcher */}
          <div className="inline-flex rounded-xl p-1 bg-[#0c1220] border border-indigo-500/25 shadow-[0_0_15px_rgba(0,0,0,0.5)] text-xs font-mono">
            <button
              type="button"
              onClick={() => {
                if (direction !== 'MEALY_TO_MOORE') {
                  setDirection('MEALY_TO_MOORE');
                  setConversionResult(null);
                  setValidationErrors([]);
                  setResultTab('comparison');
                }
              }}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-all flex items-center gap-2 ${
                direction === 'MEALY_TO_MOORE'
                  ? 'bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 text-white shadow-[0_0_20px_rgba(99,102,241,0.5)] border border-cyan-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>MEALY → MOORE</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (direction !== 'MOORE_TO_MEALY') {
                  setDirection('MOORE_TO_MEALY');
                  setConversionResult(null);
                  setValidationErrors([]);
                  setResultTab('comparison');
                }
              }}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-all flex items-center gap-2 ${
                direction === 'MOORE_TO_MEALY'
                  ? 'bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 text-white shadow-[0_0_20px_rgba(99,102,241,0.5)] border border-cyan-400/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>MOORE → MEALY</span>
            </button>
          </div>

          {/* Quick Header Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              title="Reset Table to Default Preset"
              className="h-8.5 px-3 rounded-lg border border-slate-800 bg-[#0e1422] text-slate-300 hover:text-white hover:border-indigo-400 hover:bg-indigo-950/40 text-xs font-mono transition-all flex items-center gap-1.5 shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* 2. COMPACT FUTURISTIC HERO SECTION */}
        <section className="relative overflow-hidden rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-[#0c1222]/90 via-[#0e1628]/80 to-[#121a30]/70 p-6 md:p-8 backdrop-blur-xl shadow-[0_10px_40px_rgba(0,0,0,0.6)]">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
            {/* Left Headline */}
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-950/80 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-semibold shadow-[0_0_12px_rgba(6,182,212,0.25)]">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>Next-Gen Automata Theory Engine</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
                Transform State Machines.{' '}
                <span className="bg-gradient-to-r from-indigo-400 via-cyan-400 to-violet-400 bg-clip-text text-transparent">
                  Visualize Every Transition.
                </span>
              </h1>
              <p className="text-sm text-slate-300/90 leading-relaxed font-sans">
                Convert Mealy and Moore machines instantly with interactive state diagrams,
                canonical transition matrices, and step-by-step mathematical conversion insights.
              </p>
            </div>

            {/* Right: Technical Animated State Transition Graphic */}
            <div className="shrink-0 w-full lg:w-80 h-32 rounded-xl bg-[#080b14]/90 border border-indigo-500/20 p-2 relative flex items-center justify-center shadow-inner overflow-hidden">
              <div className="absolute inset-0 bg-cyber-grid opacity-30" />
              <svg viewBox="0 0 320 120" className="w-full h-full z-10">
                {/* Connecting Arc 1 */}
                <path
                  d="M 60 60 C 100 20, 140 20, 160 60"
                  stroke="#6366f1"
                  strokeWidth="2"
                  fill="none"
                  strokeDasharray="4 2"
                  className="animate-pulse"
                />
                {/* Connecting Arc 2 */}
                <path
                  d="M 160 60 C 180 100, 220 100, 260 60"
                  stroke="#06b6d4"
                  strokeWidth="2"
                  fill="none"
                />
                {/* State Node q0 */}
                <circle cx="60" cy="60" r="18" fill="#0c1322" stroke="#6366f1" strokeWidth="2.5" />
                <circle cx="60" cy="60" r="23" stroke="#6366f1" strokeWidth="1" opacity="0.4" />
                <text x="60" y="64" textAnchor="middle" fill="#fff" fontSize="10" fontFamily="monospace" fontWeight="bold">
                  q₀
                </text>

                {/* State Node q1 */}
                <circle cx="160" cy="60" r="18" fill="#0c1322" stroke="#06b6d4" strokeWidth="2.5" />
                <text x="160" y="64" textAnchor="middle" fill="#22d3ee" fontSize="10" fontFamily="monospace" fontWeight="bold">
                  q₁
                </text>

                {/* State Node q2 */}
                <circle cx="260" cy="60" r="18" fill="#0c1322" stroke="#a855f7" strokeWidth="2.5" />
                <text x="260" y="64" textAnchor="middle" fill="#d8b4fe" fontSize="10" fontFamily="monospace" fontWeight="bold">
                  q₂
                </text>

                {/* Transition label badges */}
                <rect x="98" y="22" width="28" height="15" rx="4" fill="#080b14" stroke="#6366f1" strokeWidth="1" />
                <text x="112" y="33" textAnchor="middle" fill="#818cf8" fontSize="8" fontFamily="monospace">
                  0/1
                </text>

                <rect x="200" y="78" width="28" height="15" rx="4" fill="#080b14" stroke="#06b6d4" strokeWidth="1" />
                <text x="214" y="89" textAnchor="middle" fill="#22d3ee" fontSize="8" fontFamily="monospace">
                  1/0
                </text>
              </svg>
            </div>
          </div>
        </section>

        {/* Action Controls & Preset Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-indigo-500/20 bg-[#0e1422]/85 backdrop-blur-md shadow-md">
          {/* Preset Selector & Import/Export */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-cyan-400 font-semibold flex items-center gap-1">
                <Sliders className="w-3.5 h-3.5" />
                <span>Preset:</span>
              </span>
              <select
                onChange={(e) => {
                  if (direction === 'MEALY_TO_MOORE') {
                    loadMealyPreset(e.target.value);
                  } else {
                    loadMoorePreset(e.target.value);
                  }
                  e.target.value = '';
                }}
                defaultValue=""
                className="h-8.5 bg-[#0a0f1d] border border-indigo-500/30 rounded-lg px-3 text-xs text-slate-200 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 font-mono"
              >
                <option value="" disabled>
                  Load Example Machine...
                </option>
                {direction === 'MEALY_TO_MOORE' ? (
                  <>
                    <option value="splitting">State Splitting (q0, q1, q2)</option>
                    <option value="parity">2-State Parity Detector</option>
                    <option value="twos">2's Complement Generator</option>
                    <option value="clear">Blank Template</option>
                  </>
                ) : (
                  <>
                    <option value="mod3">Modulo 3 Recognizer (S0, S1, S2)</option>
                    <option value="traffic">Traffic Signal (A, B, C)</option>
                    <option value="clear">Blank Template</option>
                  </>
                )}
              </select>
            </div>

            <div className="h-5 w-px bg-slate-800 mx-1 hidden sm:block" />

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={handleImportCsvFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Import transition table from CSV"
              className="h-8.5 inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-700/80 bg-[#111827]/70 text-slate-300 hover:text-white hover:border-cyan-400 hover:bg-cyan-950/30 text-xs font-mono transition-all"
            >
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              <span>Import CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportInputCsv}
              title="Export current input table to CSV"
              className="h-8.5 inline-flex items-center gap-1.5 px-3 rounded-lg border border-slate-700/80 bg-[#111827]/70 text-slate-300 hover:text-white hover:border-indigo-400 hover:bg-indigo-950/30 text-xs font-mono transition-all"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-400" />
              <span>Export CSV</span>
            </button>
          </div>

          {/* Primary Convert Button */}
          <div>
            <button
              type="button"
              onClick={handleConvert}
              disabled={isConverting}
              className="h-10 px-6 bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 active:scale-[0.98] disabled:opacity-50 text-white rounded-xl text-xs font-bold tracking-wide transition-all flex items-center gap-2 shadow-[0_0_25px_rgba(99,102,241,0.5)] border border-cyan-400/40"
            >
              {isConverting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Converting Machine...</span>
                </>
              ) : (
                <>
                  <span>Convert Machine</span>
                  <ArrowRight className="w-4 h-4 text-cyan-200" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Validation Errors Alert */}
        {validationErrors.length > 0 && (
          <div className="bg-rose-950/40 border border-rose-500/60 rounded-xl p-4 text-xs text-rose-300 space-y-1.5 shadow-[0_0_20px_rgba(244,63,94,0.25)]">
            <div className="flex items-center gap-2 font-bold text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Specification Notice:</span>
            </div>
            <ul className="list-disc pl-5 space-y-0.5 font-mono text-[11px] text-rose-300">
              {validationErrors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* 3. MACHINE SPECIFICATION & EDITOR PANEL */}
        <section className="rounded-2xl border border-indigo-500/20 bg-[#0e1422]/90 backdrop-blur-xl shadow-[0_10px_40px_rgba(0,0,0,0.6)] overflow-hidden">
          {/* Panel Header */}
          <div className="flex flex-wrap items-center justify-between px-5 py-3.5 border-b border-indigo-500/15 bg-[#0a0f1d]/90 gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.8)]" />
              <span className="font-mono font-bold tracking-wider text-xs uppercase text-white">
                {direction === 'MEALY_TO_MOORE' ? 'Mealy Machine Input Matrix' : 'Moore Machine Input Matrix'}
              </span>
              <span className="text-[11px] font-mono text-cyan-300/70">
                &bull; {direction === 'MEALY_TO_MOORE' ? mealyRows.length : mooreRows.length} transitions
              </span>
            </div>

            {/* View Mode Switcher */}
            <div className="inline-flex rounded-lg p-0.5 bg-[#080b14] border border-slate-800 text-xs font-mono">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-3 py-1 rounded-md font-medium transition-all flex items-center gap-1.5 ${
                  viewMode === 'table'
                    ? 'bg-gradient-to-r from-indigo-950 to-cyan-950 text-cyan-300 border border-cyan-500/40 shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Table className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`px-3 py-1 rounded-md font-medium transition-all flex items-center gap-1.5 ${
                  viewMode === 'preview'
                    ? 'bg-gradient-to-r from-indigo-950 to-cyan-950 text-cyan-300 border border-cyan-500/40 shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Preview state diagram of input machine"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Graph Preview</span>
              </button>
              <button
                type="button"
                onClick={handleSwitchToJson}
                className={`px-3 py-1 rounded-md font-medium transition-all flex items-center gap-1.5 ${
                  viewMode === 'json'
                    ? 'bg-gradient-to-r from-indigo-950 to-cyan-950 text-cyan-300 border border-cyan-500/40 shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>JSON</span>
              </button>
            </div>
          </div>

          {/* View Mode 1: Transition Table */}
          {viewMode === 'table' && (
            <div className="p-5 space-y-4">
              <div className="overflow-x-auto border border-slate-800/80 rounded-xl bg-[#080b14]/90 shadow-inner">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#0c1222] text-slate-300 font-semibold border-b border-slate-800 text-[11px] uppercase tracking-wider">
                    {direction === 'MEALY_TO_MOORE' ? (
                      <tr>
                        <th className="py-2.5 px-3 w-10 text-center text-slate-500">#</th>
                        <th className="py-2.5 px-3">Present State</th>
                        <th className="py-2.5 px-3">Input Symbol (x)</th>
                        <th className="py-2.5 px-3">Next State (δ)</th>
                        <th className="py-2.5 px-3 text-cyan-400 font-bold">Output Symbol (λ)</th>
                        <th className="py-2.5 px-3 w-12 text-center"></th>
                      </tr>
                    ) : (
                      <tr>
                        <th className="py-2.5 px-3 w-10 text-center text-slate-500">#</th>
                        <th className="py-2.5 px-3">State (q)</th>
                        <th className="py-2.5 px-3 text-cyan-400 font-bold">State Output (λ)</th>
                        <th className="py-2.5 px-3">Input Symbol (x)</th>
                        <th className="py-2.5 px-3">Next State (δ)</th>
                        <th className="py-2.5 px-3 w-12 text-center"></th>
                      </tr>
                    )}
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {direction === 'MEALY_TO_MOORE'
                      ? mealyRows.map((row, idx) => (
                          <tr key={row.id} className="hover:bg-slate-800/30 transition-colors group">
                            <td className="py-2 px-3 text-center text-slate-500 text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={row.from_state}
                                onChange={(e) =>
                                  handleMealyRowChange(row.id, 'from_state', e.target.value)
                                }
                                placeholder="q0"
                                className="w-full bg-[#0e1628] border border-slate-700/80 rounded-md px-2.5 py-1 text-xs text-white focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all font-mono"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={row.input_symbol}
                                onChange={(e) =>
                                  handleMealyRowChange(row.id, 'input_symbol', e.target.value)
                                }
                                placeholder="0"
                                className="w-full bg-[#0e1628] border border-slate-700/80 rounded-md px-2.5 py-1 text-xs text-white focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all font-mono"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={row.to_state}
                                onChange={(e) =>
                                  handleMealyRowChange(row.id, 'to_state', e.target.value)
                                }
                                placeholder="q1"
                                className="w-full bg-[#0e1628] border border-slate-700/80 rounded-md px-2.5 py-1 text-xs text-white focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all font-mono"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={row.output_symbol}
                                onChange={(e) =>
                                  handleMealyRowChange(row.id, 'output_symbol', e.target.value)
                                }
                                placeholder="0"
                                className="w-full bg-[#0e1628] border border-cyan-500/50 rounded-md px-2.5 py-1 text-xs font-bold text-cyan-300 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all font-mono shadow-[0_0_8px_rgba(6,182,212,0.2)]"
                              />
                            </td>
                            <td className="py-2 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveMealyRow(row.id)}
                                disabled={mealyRows.length <= 1}
                                className="text-slate-600 hover:text-rose-400 disabled:opacity-0 p-1 transition-colors"
                                title="Remove transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      : mooreRows.map((row, idx) => (
                          <tr key={row.id} className="hover:bg-slate-800/30 transition-colors group">
                            <td className="py-2 px-3 text-center text-slate-500 text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={row.state}
                                onChange={(e) =>
                                  handleMooreRowChange(row.id, 'state', e.target.value)
                                }
                                placeholder="S0"
                                className="w-full bg-[#0e1628] border border-slate-700/80 rounded-md px-2.5 py-1 text-xs text-white focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all font-mono"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={row.output}
                                onChange={(e) =>
                                  handleMooreRowChange(row.id, 'output', e.target.value)
                                }
                                placeholder="0"
                                className="w-full bg-[#0e1628] border border-cyan-500/50 rounded-md px-2.5 py-1 text-xs font-bold text-cyan-300 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all font-mono shadow-[0_0_8px_rgba(6,182,212,0.2)]"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={row.input_symbol}
                                onChange={(e) =>
                                  handleMooreRowChange(row.id, 'input_symbol', e.target.value)
                                }
                                placeholder="0"
                                className="w-full bg-[#0e1628] border border-slate-700/80 rounded-md px-2.5 py-1 text-xs text-white focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all font-mono"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="text"
                                value={row.to_state}
                                onChange={(e) =>
                                  handleMooreRowChange(row.id, 'to_state', e.target.value)
                                }
                                placeholder="S1"
                                className="w-full bg-[#0e1628] border border-slate-700/80 rounded-md px-2.5 py-1 text-xs text-white focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 transition-all font-mono"
                              />
                            </td>
                            <td className="py-2 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveMooreRow(row.id)}
                                disabled={mooreRows.length <= 1}
                                className="text-slate-600 hover:text-rose-400 disabled:opacity-0 p-1 transition-colors"
                                title="Remove transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>

              {/* Action Strip: Add Row & Initial State Picker */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={direction === 'MEALY_TO_MOORE' ? handleAddMealyRow : handleAddMooreRow}
                  className="h-8.5 inline-flex items-center gap-1.5 text-xs font-mono font-bold text-cyan-300 hover:text-white bg-indigo-950/60 hover:bg-cyan-950/80 border border-cyan-500/40 px-3.5 rounded-lg transition-all shadow-[0_0_12px_rgba(6,182,212,0.2)]"
                >
                  <Plus className="w-4 h-4 text-cyan-400" />
                  <span>Add Transition Row</span>
                </button>

                {/* Initial State Selector */}
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="text-slate-400">Initial State (q₀):</span>
                  <select
                    value={direction === 'MEALY_TO_MOORE' ? mealyInitialState : mooreInitialState}
                    onChange={(e) => {
                      if (direction === 'MEALY_TO_MOORE') {
                        setMealyInitialState(e.target.value);
                      } else {
                        setMooreInitialState(e.target.value);
                      }
                    }}
                    className="h-8.5 bg-[#0a0f1d] border border-cyan-500/40 rounded-lg px-3 text-xs text-cyan-200 font-mono font-bold focus:outline-none focus:border-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.2)]"
                  >
                    {(direction === 'MEALY_TO_MOORE' ? mealyDerived.states : mooreDerived.states).map(
                      (s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              {/* Machine Tuple Metadata Strip */}
              <div className="bg-[#080b14]/80 border border-slate-800 rounded-xl p-3 text-xs flex flex-wrap items-center gap-5 text-slate-300 font-mono">
                <div>
                  <span className="text-slate-500">States (Q): </span>
                  <strong className="text-cyan-300">
                    {(direction === 'MEALY_TO_MOORE' ? mealyDerived.states : mooreDerived.states).join(', ') || 'Ø'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Input Alphabet (Σ): </span>
                  <strong className="text-indigo-300">
                    {(direction === 'MEALY_TO_MOORE' ? mealyDerived.inputAlphabet : mooreDerived.inputAlphabet).join(', ') || 'Ø'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Output Alphabet (Δ): </span>
                  <strong className="text-violet-300">
                    {(direction === 'MEALY_TO_MOORE' ? mealyDerived.outputAlphabet : mooreDerived.outputAlphabet).join(', ') || 'Ø'}
                  </strong>
                </div>
              </div>

              {/* Mealy to Moore: Initial Output Convention */}
              {direction === 'MEALY_TO_MOORE' && (
                <div className="flex flex-wrap items-center gap-2.5 text-xs bg-[#080b14]/80 border border-indigo-500/20 p-3 rounded-xl font-mono">
                  <span className="text-slate-300 font-semibold">
                    Initial State Output (λ₀):
                  </span>
                  <select
                    value={initialConvention}
                    onChange={(e) => setInitialConvention(e.target.value)}
                    className="h-8 bg-[#0e1628] border border-slate-700 rounded-md px-2.5 text-xs text-cyan-300 focus:outline-none focus:border-cyan-400"
                  >
                    <option value="default_symbol">First symbol in Δ (Standard Automata Convention)</option>
                    <option value="first_incoming">From first incoming transition</option>
                    <option value="explicit">Explicit custom symbol</option>
                  </select>

                  {initialConvention === 'explicit' && (
                    <input
                      type="text"
                      value={explicitInitialOutput}
                      onChange={(e) => setExplicitInitialOutput(e.target.value)}
                      placeholder="Symbol"
                      className="w-20 h-8 bg-[#0e1628] border border-cyan-500/40 rounded-md px-2 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-400"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {/* View Mode 2: Graph Preview */}
          {viewMode === 'preview' && (
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400 font-mono px-1">
                <span>Interactive live state diagram preview of your input machine</span>
                <span className="text-cyan-400">Dagre Auto-Layout &bull; Full Interactivity</span>
              </div>
              {inputMachineForPreview ? (
                <AutomataCanvas
                  machine={inputMachineForPreview}
                  title={`Input ${inputMachineForPreview.type} Diagram`}
                  isDark={true}
                />
              ) : (
                <div className="p-12 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl bg-[#080b14]">
                  Please ensure all transition rows have valid state and input symbols to render the live diagram preview.
                </div>
              )}
            </div>
          )}

          {/* View Mode 3: JSON Spec */}
          {viewMode === 'json' && (
            <div className="p-5 space-y-3">
              <textarea
                value={jsonInput}
                onChange={(e) => {
                  setJsonInput(e.target.value);
                  setValidationErrors([]);
                }}
                rows={12}
                className="w-full bg-[#080b14] border border-slate-800 rounded-xl p-4 font-mono text-xs text-cyan-200 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 leading-relaxed shadow-inner"
                placeholder="Paste or edit FSM definition in JSON format..."
              />
              <p className="text-[11px] text-slate-400 font-mono">
                JSON Schema requires: <code>type</code>, <code>states</code>, <code>input_alphabet</code>, <code>output_alphabet</code>, <code>initial_state</code>, and <code>transitions</code>.
              </p>
            </div>
          )}
        </section>

        {/* 4. CONVERSION RESULTS WORKSPACE OR EMPTY STATE */}
        {conversionResult ? (
          <section id="results-workspace" className="space-y-5 pt-2">
            <div className="rounded-2xl border border-indigo-500/30 bg-[#0e1422]/95 backdrop-blur-xl shadow-[0_15px_50px_rgba(0,0,0,0.7)] p-6 space-y-6">
              {/* Results Top Header & Metrics Banner */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-indigo-500/20">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.9)]" />
                    <h2 className="text-lg font-extrabold text-white font-mono tracking-tight uppercase">
                      Conversion Complete: {conversionResult.target_machine.type === 'MOORE' ? 'Moore Machine' : 'Mealy Machine'}
                    </h2>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-950/90 text-emerald-300 border border-emerald-500/50 shadow-[0_0_10px_rgba(16,185,129,0.3)]">
                      Equivalence Verified
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-sans">
                    {conversionResult.summary}
                  </p>
                </div>

                {/* Workspace Tabs: Side-by-Side | Full Diagram | Matrix | Trace | Simulation */}
                <div className="inline-flex rounded-xl p-1 bg-[#080b14] border border-indigo-500/25 text-xs font-mono">
                  <button
                    type="button"
                    onClick={() => setResultTab('comparison')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                      resultTab === 'comparison'
                        ? 'bg-gradient-to-r from-indigo-900 to-cyan-900 text-cyan-200 border border-cyan-400/40 shadow-xs'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Split className="w-3.5 h-3.5" />
                    <span>Side-by-Side</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultTab('diagram')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                      resultTab === 'diagram'
                        ? 'bg-gradient-to-r from-indigo-900 to-cyan-900 text-cyan-200 border border-cyan-400/40 shadow-xs'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Diagram</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultTab('matrix')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                      resultTab === 'matrix'
                        ? 'bg-gradient-to-r from-indigo-900 to-cyan-900 text-cyan-200 border border-cyan-400/40 shadow-xs'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Table className="w-3.5 h-3.5" />
                    <span>Matrix</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultTab('trace')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                      resultTab === 'trace'
                        ? 'bg-gradient-to-r from-indigo-900 to-cyan-900 text-cyan-200 border border-cyan-400/40 shadow-xs'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Steps</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResultTab('simulation')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                      resultTab === 'simulation'
                        ? 'bg-gradient-to-r from-indigo-900 to-cyan-900 text-cyan-200 border border-cyan-400/40 shadow-xs'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Binary className="w-3.5 h-3.5" />
                    <span>Simulation</span>
                  </button>
                </div>
              </div>

              {/* Tab View 1: SIDE-BY-SIDE MACHINE COMPARISON (DEMO HIGHLIGHT) */}
              {resultTab === 'comparison' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-4">
                    {/* Left: Original Machine */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-mono px-1">
                        <span className="text-indigo-300 font-bold uppercase">
                          Original {conversionResult.source_machine.type} Machine
                        </span>
                        <span className="text-slate-400 text-[11px]">
                          |Q| = {conversionResult.source_machine.states.length} states
                        </span>
                      </div>
                      <AutomataCanvas
                        machine={conversionResult.source_machine}
                        title={`Source: ${conversionResult.source_machine.type}`}
                        isDark={true}
                      />
                    </div>

                    {/* Center: Transformation Indicator Badge */}
                    <div className="flex flex-col items-center justify-center p-3 rounded-2xl bg-[#080b14] border border-cyan-500/30 shadow-[0_0_20px_rgba(6,182,212,0.2)] my-2 lg:my-0">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-600 to-cyan-500 flex items-center justify-center text-white shadow-[0_0_15px_rgba(6,182,212,0.6)]">
                        <ArrowRight className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-mono font-bold uppercase text-cyan-300 mt-2 text-center tracking-wider">
                        {conversionResult.conversion_type === 'MEALY_TO_MOORE' ? 'State Expansion' : 'Output Folding'}
                      </span>
                      <span className="text-[9px] font-mono text-slate-400 mt-0.5">
                        {conversionResult.conversion_type === 'MEALY_TO_MOORE' ? 'q ↦ ⟨q, λ⟩' : 'λ(q, x) = λ(δ(q, x))'}
                      </span>
                    </div>

                    {/* Right: Converted Machine */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-mono px-1">
                        <span className="text-cyan-300 font-bold uppercase">
                          Converted {conversionResult.target_machine.type} Machine
                        </span>
                        <span className="text-slate-400 text-[11px]">
                          |Q'| = {conversionResult.target_machine.states.length} states
                        </span>
                      </div>
                      <AutomataCanvas
                        machine={conversionResult.target_machine}
                        unreachableStates={conversionResult.unreachable_states}
                        title={`Target: ${conversionResult.target_machine.type}`}
                        isDark={true}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Tab View 2: SINGLE FULL-VIEW STATE DIAGRAM */}
              {resultTab === 'diagram' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400 font-mono px-1">
                    <span className="uppercase text-cyan-300 font-bold">
                      Full Diagram ({conversionResult.target_machine.type})
                    </span>
                    <span>High-DPI 2.5x PNG & Vector SVG Export Available</span>
                  </div>
                  <AutomataCanvas
                    machine={conversionResult.target_machine}
                    unreachableStates={conversionResult.unreachable_states}
                    title={`${conversionResult.target_machine.type} State Graph`}
                    isDark={true}
                  />
                </div>
              )}

              {/* Tab View 3: CANONICAL TRANSITION MATRIX TABLE */}
              {resultTab === 'matrix' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs uppercase font-bold text-cyan-300">
                        Canonical Transition Matrix
                      </span>
                      <div className="inline-flex rounded-lg p-0.5 bg-[#080b14] border border-slate-800 text-[11px] font-mono">
                        <button
                          type="button"
                          onClick={() => setTableFormat('matrix')}
                          className={`px-2.5 py-0.5 rounded font-medium transition-colors ${
                            tableFormat === 'matrix'
                              ? 'bg-gradient-to-r from-indigo-950 to-cyan-950 text-cyan-200 border border-cyan-500/40'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Matrix View
                        </button>
                        <button
                          type="button"
                          onClick={() => setTableFormat('list')}
                          className={`px-2.5 py-0.5 rounded font-medium transition-colors ${
                            tableFormat === 'list'
                              ? 'bg-gradient-to-r from-indigo-950 to-cyan-950 text-cyan-200 border border-cyan-400/40'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Transition List
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyTable}
                        className="h-8 inline-flex items-center gap-1.5 text-xs font-mono text-slate-300 hover:text-white bg-[#080b14] border border-slate-700 px-3 rounded-lg transition-all"
                      >
                        {copiedTable ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-cyan-400" />
                        )}
                        <span>{copiedTable ? 'Copied' : 'Copy Matrix'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleExportResultCsv}
                        className="h-8 inline-flex items-center gap-1.5 text-xs font-mono text-slate-300 hover:text-white bg-[#080b14] border border-slate-700 px-3 rounded-lg transition-all"
                      >
                        <Download className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Export CSV</span>
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto border border-slate-800 rounded-xl bg-[#080b14]/90 shadow-inner">
                    {tableFormat === 'matrix' ? (
                      <table className="w-full text-left text-xs font-mono">
                        <thead className="bg-[#0c1222] text-slate-300 font-semibold border-b border-slate-800 text-[11px]">
                          <tr>
                            {conversionResult.transition_table.headers.map((h, i) => (
                              <th
                                key={i}
                                className={`py-2.5 px-3.5 ${
                                  h === 'Output'
                                    ? 'text-cyan-400 font-bold'
                                    : h !== 'State'
                                    ? 'text-indigo-300'
                                    : 'text-slate-200'
                                }`}
                              >
                                {h === 'State' ? 'Present State' : h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {conversionResult.transition_table.rows.map((row, idx) => (
                            <tr key={idx} className="hover:bg-slate-800/40 transition-colors">
                              <td className="py-2.5 px-3.5">
                                <span className="font-bold text-white">
                                  {row.state}
                                </span>
                                {row.is_initial && (
                                  <span className="ml-2 text-[9px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-500/40 shadow-[0_0_8px_rgba(6,182,212,0.3)]">
                                    START
                                  </span>
                                )}
                              </td>
                              {row.output !== null && row.output !== undefined && (
                                <td className="py-2.5 px-3.5 text-cyan-300 font-bold">
                                  {row.output}
                                </td>
                              )}
                              {conversionResult.target_machine.input_alphabet.map((sym) => (
                                <td key={sym} className="py-2.5 px-3.5 text-slate-200">
                                  {row.transitions[sym] || '-'}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <table className="w-full text-left text-xs font-mono">
                        <thead className="bg-[#0c1222] text-slate-300 font-semibold border-b border-slate-800 text-[11px]">
                          {conversionResult.target_machine.type === 'MOORE' ? (
                            <tr>
                              <th className="py-2.5 px-3.5">Present State</th>
                              <th className="py-2.5 px-3.5 text-cyan-400 font-bold">State Output</th>
                              <th className="py-2.5 px-3.5">Input Symbol</th>
                              <th className="py-2.5 px-3.5">Next State</th>
                            </tr>
                          ) : (
                            <tr>
                              <th className="py-2.5 px-3.5">Present State</th>
                              <th className="py-2.5 px-3.5">Input Symbol</th>
                              <th className="py-2.5 px-3.5">Next State</th>
                              <th className="py-2.5 px-3.5 text-cyan-400 font-bold">Transition Output</th>
                            </tr>
                          )}
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {conversionResult.target_machine.transitions.map((t, idx) => {
                            const isInitial =
                              t.from_state === conversionResult.target_machine.initial_state;
                            const out =
                              conversionResult.target_machine.type === 'MOORE'
                                ? conversionResult.target_machine.state_outputs?.[t.from_state] ?? '-'
                                : t.output_symbol ?? '-';
                            return (
                              <tr key={idx} className="hover:bg-slate-800/40 transition-colors">
                                <td className="py-2.5 px-3.5">
                                  <span className="font-bold text-white">
                                    {t.from_state}
                                  </span>
                                  {isInitial && (
                                    <span className="ml-2 text-[9px] font-mono font-bold px-1.5 py-0.2 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-500/40 shadow-[0_0_8px_rgba(6,182,212,0.3)]">
                                      START
                                    </span>
                                  )}
                                </td>
                                {conversionResult.target_machine.type === 'MOORE' && (
                                  <td className="py-2.5 px-3.5 text-cyan-300 font-bold">
                                    {out}
                                  </td>
                                )}
                                <td className="py-2.5 px-3.5 text-slate-200">
                                  {t.input_symbol}
                                </td>
                                <td className="py-2.5 px-3.5 text-slate-200">
                                  {t.to_state}
                                </td>
                                {conversionResult.target_machine.type === 'MEALY' && (
                                  <td className="py-2.5 px-3.5 text-cyan-300 font-bold">
                                    {out}
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}

              {/* Tab View 4: MATHEMATICAL CONVERSION STEP TRACE */}
              {resultTab === 'trace' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono text-cyan-300 font-bold">
                    <span>Formal Mathematical Conversion Trace ({conversionResult.trace.length} Operations)</span>
                    <span className="text-slate-400 text-[11px]">Equivalence Preservation Invariant</span>
                  </div>

                  <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-[#080b14]/90 p-4 space-y-4">
                    {conversionResult.trace.map((step) => (
                      <div key={step.step_number} className="pt-3.5 first:pt-0 space-y-2">
                        <div className="flex items-center gap-2.5">
                          <span className="font-mono text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-950 text-cyan-300 border border-cyan-500/40 shadow-[0_0_8px_rgba(6,182,212,0.3)]">
                            STEP {step.step_number}
                          </span>
                          <span className="font-bold text-white text-xs">
                            {step.title}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono ml-auto">
                            [{step.phase}]
                          </span>
                        </div>
                        <p className="text-slate-300 leading-relaxed text-xs">
                          {step.description}
                        </p>

                        {step.details && Object.keys(step.details).length > 0 && (
                          <div className="bg-[#0c1222] p-3 rounded-lg border border-slate-800 font-mono text-[11px] space-y-1 text-slate-300">
                            {Object.entries(step.details).map(([k, v]) => (
                              <div key={k} className="flex items-start gap-2">
                                <span className="font-semibold text-cyan-300 shrink-0">
                                  {k.replace(/_/g, ' ')}:
                                </span>
                                <span className="text-slate-200 break-all">
                                  {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab View 5: INTERACTIVE SIMULATION & EQUIVALENCE CONSOLE */}
              {resultTab === 'simulation' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2 font-mono">
                      <Binary className="w-4 h-4 text-cyan-400" />
                      <span>Equivalence Verification Execution Console</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Feed any test string into both machines to execute step-by-step state traversal with real-time graph synchronization.
                    </p>
                  </div>

                  {/* Input String Command Strip */}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={simInputString}
                      onChange={(e) => setSimInputString(e.target.value)}
                      placeholder="Input sequence w ∈ Σ* (e.g. 01101)"
                      className="flex-1 h-9 bg-[#080b14] border border-slate-700 rounded-lg px-3 text-xs font-mono text-cyan-200 focus:outline-none focus:border-cyan-400 shadow-inner"
                    />
                    <button
                      type="button"
                      onClick={handleRunSimulation}
                      disabled={isSimulating || !simInputString.trim()}
                      className="h-9 inline-flex items-center gap-2 px-4 bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 disabled:opacity-50 text-white rounded-lg text-xs font-mono font-bold transition-all shadow-[0_0_15px_rgba(6,182,212,0.4)]"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{isSimulating ? 'Executing...' : 'Run Simulation'}</span>
                    </button>
                  </div>

                  {/* Dual Simulation Console & Step Player */}
                  {simSourceResult && simTargetResult && (
                    <div className="space-y-4 border border-indigo-500/20 rounded-xl bg-[#080b14]/90 p-4">
                      {/* Step Player Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                        <div className="flex items-center gap-2 text-xs font-mono">
                          <button
                            type="button"
                            onClick={() => {
                              setIsPlayingSim(false);
                              setSimStepIndex((prev) => Math.max(0, prev - 1));
                            }}
                            disabled={simStepIndex <= 0}
                            className="p-1.5 rounded border border-slate-700 bg-[#0e1628] text-slate-300 hover:text-white disabled:opacity-30"
                            title="Previous Step"
                          >
                            <SkipBack className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setIsPlayingSim(!isPlayingSim)}
                            className="px-3 py-1.5 rounded-md border border-cyan-500/40 bg-cyan-950/70 text-cyan-300 hover:text-white flex items-center gap-1.5 font-bold shadow-[0_0_10px_rgba(6,182,212,0.3)]"
                          >
                            {isPlayingSim ? (
                              <>
                                <Pause className="w-3.5 h-3.5" />
                                <span>Pause</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5" />
                                <span>Play</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setIsPlayingSim(false);
                              setSimStepIndex((prev) =>
                                Math.min(simTargetResult.steps.length - 1, prev + 1)
                              );
                            }}
                            disabled={simStepIndex >= simTargetResult.steps.length - 1}
                            className="p-1.5 rounded border border-slate-700 bg-[#0e1628] text-slate-300 hover:text-white disabled:opacity-30"
                            title="Next Step"
                          >
                            <SkipForward className="w-4 h-4" />
                          </button>

                          <span className="text-slate-400 ml-2">
                            Step {simStepIndex + 1} / {simTargetResult.steps.length}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-xs font-mono">
                          <span className="text-slate-400">Current Node:</span>
                          <span className="px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-400 font-bold shadow-[0_0_8px_rgba(6,182,212,0.5)]">
                            {simTargetResult.steps[simStepIndex]?.current_state || '-'}
                          </span>
                        </div>
                      </div>

                      {/* Current Step Traversal Explanation */}
                      {simTargetResult.steps[simStepIndex] && (
                        <div className="bg-[#0c1222] p-3 rounded-lg border border-slate-800 text-xs font-mono text-cyan-200">
                          {simTargetResult.steps[simStepIndex].explanation}
                        </div>
                      )}

                      {/* Side-by-Side Outputs */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-[#0c1222] border border-slate-800 space-y-1">
                          <div className="font-mono text-xs text-indigo-400 font-bold uppercase">
                            Original Machine ({simSourceResult.machine_type}):
                          </div>
                          <div className="font-mono text-xs text-white">
                            Emitted Sequence: <strong className="text-cyan-300">{simSourceResult.output_string || 'ε'}</strong>
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            Final Terminal State: {simSourceResult.final_state}
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-[#0c1222] border border-slate-800 space-y-1">
                          <div className="font-mono text-xs text-cyan-400 font-bold uppercase">
                            Converted Machine ({simTargetResult.machine_type}):
                          </div>
                          <div className="font-mono text-xs text-white">
                            Emitted Sequence: <strong className="text-cyan-300">{simTargetResult.output_string || 'ε'}</strong>
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            Final Terminal State: {simTargetResult.final_state}
                          </div>
                        </div>
                      </div>

                      {/* Live Diagram Synchronized with Active Step */}
                      <div className="space-y-1.5 pt-2">
                        <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
                          <span>Live Synchronized Diagram (Active State Glowing)</span>
                          <span className="text-cyan-400">Step {simStepIndex + 1}</span>
                        </div>
                        <AutomataCanvas
                          machine={conversionResult.target_machine}
                          highlightedStates={activeSimHighlightedStates}
                          title={`Live Simulation: ${conversionResult.target_machine.type}`}
                          isDark={true}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        ) : (
          /* Technical Empty State */
          <div className="border border-indigo-500/20 rounded-2xl p-8 bg-[#0e1422]/70 backdrop-blur-md text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-950/80 border border-cyan-500/30 flex items-center justify-center mx-auto text-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.3)]">
              <Cpu className="w-6 h-6" />
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h3 className="text-sm font-bold uppercase tracking-wider text-white font-mono">
                Converter Ready for Execution
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed font-sans">
                Configure your {direction === 'MEALY_TO_MOORE' ? 'Mealy' : 'Moore'} transition table above,
                or load a built-in textbook preset. Click <strong className="text-cyan-300 font-mono">Convert Machine</strong> to generate the equivalent state graph and canonical transition matrix.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1 font-mono">
              <button
                type="button"
                onClick={() => loadMealyPreset('splitting')}
                className="h-8 px-3 rounded-lg border border-indigo-500/30 bg-[#080b14] text-xs text-cyan-300 hover:border-cyan-400 font-medium transition-all shadow-xs"
              >
                State Splitting Preset
              </button>
              <button
                type="button"
                onClick={() => loadMealyPreset('parity')}
                className="h-8 px-3 rounded-lg border border-indigo-500/30 bg-[#080b14] text-xs text-indigo-300 hover:border-indigo-400 font-medium transition-all shadow-xs"
              >
                Parity Detector
              </button>
              <button
                type="button"
                onClick={() => {
                  setDirection('MOORE_TO_MEALY');
                  loadMoorePreset('mod3');
                }}
                className="h-8 px-3 rounded-lg border border-violet-500/30 bg-[#080b14] text-xs text-violet-300 hover:border-violet-400 font-medium transition-all shadow-xs"
              >
                Modulo-3 Counter (Moore)
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Futuristic Technical Footer */}
      <footer className="relative z-10 border-t border-indigo-500/15 py-6 text-center text-xs text-slate-500 font-mono mt-12 bg-[#080b14]/90 backdrop-blur-md">
        <p className="flex items-center justify-center gap-2">
          <span>StateShift</span>
          <span>&bull;</span>
          <span className="text-cyan-400">Mealy ↔ Moore Machine Converter</span>
          <span>&bull;</span>
          <span>Automata Theory & Formal Languages</span>
        </p>
      </footer>
    </div>
  );
};

export default App;

export type MachineType = 'MEALY' | 'MOORE';

export interface StateMetadata {
  id: string;
  label?: string;
  output?: string | null;
  is_initial: boolean;
  x?: number;
  y?: number;
}

export interface Transition {
  from_state: string;
  to_state: string;
  input_symbol: string;
  output_symbol?: string | null;
}

export interface TransitionTableRow {
  state: string;
  is_initial: boolean;
  output?: string | null;
  transitions: Record<string, string>;
}

export interface TransitionTable {
  headers: string[];
  rows: TransitionTableRow[];
}

export interface Machine {
  id: string;
  name: string;
  description?: string;
  type: MachineType;
  states: string[];
  input_alphabet: string[];
  output_alphabet: string[];
  initial_state: string;
  transitions: Transition[];
  state_outputs?: Record<string, string>;
  state_metadata?: Record<string, StateMetadata>;
}

export interface ValidationResponse {
  is_valid: boolean;
  errors: string[];
  warnings: string[];
  deterministic: boolean;
  total_states: number;
  total_transitions: number;
  missing_transitions: Array<{ state: string; symbol: string }>;
  unreachable_states: string[];
}

export interface ConversionTraceStep {
  step_number: number;
  title: string;
  description: string;
  phase: string;
  highlighted_states: string[];
  highlighted_transitions: Array<{ from_state: string; to_state: string; symbol: string }>;
  details: Record<string, any>;
}

export interface ConversionResponse {
  source_machine: Machine;
  target_machine: Machine;
  conversion_type: 'MEALY_TO_MOORE' | 'MOORE_TO_MEALY';
  trace: ConversionTraceStep[];
  state_mapping: Record<string, string[]>;
  unreachable_states: string[];
  summary: string;
  transition_table: TransitionTable;
}

export interface SimulationStep {
  step_index: number;
  current_state: string;
  input_consumed?: string | null;
  next_state?: string | null;
  emitted_output: string;
  cumulative_input: string;
  cumulative_output: string;
  active_transition?: {
    from_state: string;
    to_state: string;
    input_symbol: string;
    output_symbol?: string | null;
  } | null;
  explanation: string;
}

export interface SimulationResponse {
  machine_type: string;
  input_string: string;
  output_string: string;
  steps: SimulationStep[];
  final_state: string;
  success: boolean;
  error?: string | null;
}

export interface EquivalenceResponse {
  is_equivalent: boolean;
  explanation: string;
  counterexample_input?: string | null;
  machine_1_output?: string | null;
  machine_2_output?: string | null;
  alignment_note: string;
  visited_product_states_count: number;
}

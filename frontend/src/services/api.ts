import {
  Machine,
  ValidationResponse,
  ConversionResponse,
  SimulationResponse,
  EquivalenceResponse,
} from '../types/automata';

const API_BASE = '/api';

export const automataApi = {
  async checkHealth(): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/health`);
      return res.ok;
    } catch {
      return false;
    }
  },

  async getExamples(): Promise<Machine[]> {
    const res = await fetch(`${API_BASE}/examples`);
    if (!res.ok) throw new Error('Failed to fetch examples library');
    return res.json();
  },

  async validateMachine(machine: Machine): Promise<ValidationResponse> {
    const res = await fetch(`${API_BASE}/machines/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(machine),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Validation failed' }));
      throw new Error(err.detail || 'Validation failed');
    }
    return res.json();
  },

  async convertMealyToMoore(
    machine: Machine,
    initialOutputConvention: string = 'default_symbol',
    explicitInitialOutput?: string
  ): Promise<ConversionResponse> {
    const res = await fetch(`${API_BASE}/conversion/mealy-to-moore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        machine,
        initial_output_convention: initialOutputConvention,
        explicit_initial_output: explicitInitialOutput,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Conversion failed' }));
      throw new Error(err.detail || 'Conversion failed');
    }
    return res.json();
  },

  async convertMooreToMealy(machine: Machine): Promise<ConversionResponse> {
    const res = await fetch(`${API_BASE}/conversion/moore-to-mealy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ machine }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Conversion failed' }));
      throw new Error(err.detail || 'Conversion failed');
    }
    return res.json();
  },

  async runSimulation(machine: Machine, inputString: string): Promise<SimulationResponse> {
    const res = await fetch(`${API_BASE}/simulation/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        machine,
        input_string: inputString,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Simulation failed' }));
      throw new Error(err.detail || 'Simulation failed');
    }
    return res.json();
  },

  async verifyEquivalence(
    machine1: Machine,
    machine2: Machine,
    alignmentConvention: string = 'discard_initial_moore_output'
  ): Promise<EquivalenceResponse> {
    const res = await fetch(`${API_BASE}/verification/equivalence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        machine_1: machine1,
        machine_2: machine2,
        alignment_convention: alignmentConvention,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Equivalence check failed' }));
      throw new Error(err.detail || 'Equivalence check failed');
    }
    return res.json();
  },
};

from __future__ import annotations
from typing import List, Dict, Optional, Any
from pydantic import BaseModel, Field
from app.models.machine import Machine, TransitionTable


class ValidationResponse(BaseModel):
    is_valid: bool
    errors: List[str] = []
    warnings: List[str] = []
    deterministic: bool = True
    total_states: int = 0
    total_transitions: int = 0
    missing_transitions: List[Dict[str, str]] = []  # List of {"state": s, "symbol": a}
    unreachable_states: List[str] = []


class ConversionTraceStep(BaseModel):
    step_number: int
    title: str
    description: str
    phase: str  # e.g., "ANALYSIS", "STATE_MAPPING", "TRANSITION_RECONSTRUCTION", "FINALIZATION"
    highlighted_states: List[str] = []
    highlighted_transitions: List[Dict[str, str]] = []
    details: Dict[str, Any] = {}


class ConversionRequest(BaseModel):
    machine: Machine
    # Initial output convention for Mealy to Moore:
    # "default_symbol" | "first_incoming" | "explicit"
    initial_output_convention: Optional[str] = "default_symbol"
    explicit_initial_output: Optional[str] = None


class ConversionResponse(BaseModel):
    source_machine: Machine
    target_machine: Machine
    conversion_type: str  # "MEALY_TO_MOORE" | "MOORE_TO_MEALY"
    trace: List[ConversionTraceStep]
    state_mapping: Dict[str, List[str]]  # original_state -> [new_states]
    unreachable_states: List[str] = []
    summary: str
    transition_table: TransitionTable


class SimulationRequest(BaseModel):
    machine: Machine
    input_string: str


class SimulationStep(BaseModel):
    step_index: int
    current_state: str
    input_consumed: Optional[str] = None
    next_state: Optional[str] = None
    emitted_output: str
    cumulative_input: str
    cumulative_output: str
    active_transition: Optional[Dict[str, Any]] = None
    explanation: str


class SimulationResponse(BaseModel):
    machine_type: str
    input_string: str
    output_string: str
    steps: List[SimulationStep]
    final_state: str
    success: bool
    error: Optional[str] = None


class EquivalenceRequest(BaseModel):
    machine_1: Machine
    machine_2: Machine
    # Alignment convention when comparing Mealy and Moore:
    # "discard_initial_moore_output": Moore's 0th output is prefix, compared from index 1.
    # "strict": direct comparison (only applicable if both same type)
    alignment_convention: str = "discard_initial_moore_output"
    max_search_depth: int = 100


class EquivalenceResponse(BaseModel):
    is_equivalent: bool
    explanation: str
    counterexample_input: Optional[str] = None
    machine_1_output: Optional[str] = None
    machine_2_output: Optional[str] = None
    alignment_note: str
    visited_product_states_count: int

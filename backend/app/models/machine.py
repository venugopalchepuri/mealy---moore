from __future__ import annotations
from enum import Enum
from typing import List, Dict, Optional, Any
from pydantic import BaseModel, Field, model_validator


class MachineType(str, Enum):
    MEALY = "MEALY"
    MOORE = "MOORE"


class StateMetadata(BaseModel):
    id: str
    label: Optional[str] = None
    output: Optional[str] = None  # Populated for Moore states
    is_initial: bool = False
    x: Optional[float] = None
    y: Optional[float] = None


class Transition(BaseModel):
    from_state: str
    to_state: str
    input_symbol: str
    output_symbol: Optional[str] = None  # Populated for Mealy transitions


class TransitionTable(BaseModel):
    headers: List[str]
    rows: List[Dict[str, Any]]  # e.g., [{"state": "q0", "is_initial": True, "output": "0", "transitions": {"0": "q0", "1": "q1"}}]


class Machine(BaseModel):
    id: str = Field(default_factory=lambda: "fsm_default")
    name: str = "Untitled Machine"
    description: Optional[str] = ""
    type: MachineType
    states: List[str]
    input_alphabet: List[str]
    output_alphabet: List[str]
    initial_state: str
    transitions: List[Transition]
    state_outputs: Optional[Dict[str, str]] = None  # Required for Moore machines
    state_metadata: Optional[Dict[str, StateMetadata]] = None

    @model_validator(mode="after")
    def validate_machine_integrity(self) -> Machine:
        # Check initial state is in states
        if self.initial_state not in self.states:
            raise ValueError(f"Initial state '{self.initial_state}' is not in the states set: {self.states}")

        # Check unique states and alphabets
        if len(self.states) != len(set(self.states)):
            raise ValueError("Duplicate states detected.")
        if len(self.input_alphabet) != len(set(self.input_alphabet)):
            raise ValueError("Duplicate symbols in input alphabet.")
        if len(self.output_alphabet) != len(set(self.output_alphabet)):
            raise ValueError("Duplicate symbols in output alphabet.")

        # Moore machine must have state_outputs for all states
        if self.type == MachineType.MOORE:
            if not self.state_outputs:
                raise ValueError("Moore machine requires 'state_outputs' mapping.")
            for s in self.states:
                if s not in self.state_outputs:
                    raise ValueError(f"Moore machine state '{s}' is missing an output assignment.")
                out = self.state_outputs[s]
                if out not in self.output_alphabet:
                    raise ValueError(f"State '{s}' has output '{out}' which is not in output_alphabet: {self.output_alphabet}")

        # Validate transitions
        seen_transitions = set()
        for t in self.transitions:
            if t.from_state not in self.states:
                raise ValueError(f"Transition from unknown state: '{t.from_state}'")
            if t.to_state not in self.states:
                raise ValueError(f"Transition to unknown state: '{t.to_state}'")
            if t.input_symbol not in self.input_alphabet:
                raise ValueError(f"Transition has unknown input symbol: '{t.input_symbol}'")
            
            # Determinism check: each (from_state, input_symbol) must be unique
            key = (t.from_state, t.input_symbol)
            if key in seen_transitions:
                raise ValueError(f"Non-deterministic transition detected for state '{t.from_state}' on input '{t.input_symbol}'")
            seen_transitions.add(key)

            if self.type == MachineType.MEALY:
                if t.output_symbol is None:
                    raise ValueError(f"Mealy machine transition from '{t.from_state}' to '{t.to_state}' on '{t.input_symbol}' requires an output_symbol.")
                if t.output_symbol not in self.output_alphabet:
                    raise ValueError(f"Mealy transition output '{t.output_symbol}' is not in output_alphabet: {self.output_alphabet}")
            elif self.type == MachineType.MOORE:
                # Moore transitions do not have edge outputs
                if t.output_symbol is not None:
                    t.output_symbol = None

        return self

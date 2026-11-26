from __future__ import annotations
from typing import Dict, List, Optional
from app.models.machine import Machine, MachineType
from app.schemas.requests_responses import SimulationResponse, SimulationStep


def run_simulation(machine: Machine, input_string: str) -> SimulationResponse:
    """
    Executes a complete deterministic simulation of an input string on a Mealy or Moore machine.
    Produces step-by-step telemetry, transition tracking, and output sequences.
    """
    steps: List[SimulationStep] = []
    current_state = machine.initial_state
    
    # Pre-index transitions: (from_state, symbol) -> Transition
    trans_map = {(t.from_state, t.input_symbol): t for t in machine.transitions}
    
    # Validate input symbols against alphabet
    for idx, char in enumerate(input_string):
        if char not in machine.input_alphabet:
            return SimulationResponse(
                machine_type=machine.type.value,
                input_string=input_string,
                output_string="",
                steps=steps,
                final_state=current_state,
                success=False,
                error=f"Invalid symbol '{char}' at position {idx}. Valid input alphabet is {machine.input_alphabet}."
            )

    cumulative_input = ""
    cumulative_output = ""
    
    # Initial Step (Step 0)
    if machine.type == MachineType.MOORE:
        initial_out = machine.state_outputs.get(current_state, "")
        cumulative_output = initial_out
        steps.append(SimulationStep(
            step_index=0,
            current_state=current_state,
            input_consumed=None,
            next_state=current_state,
            emitted_output=initial_out,
            cumulative_input="",
            cumulative_output=cumulative_output,
            active_transition=None,
            explanation=f"Initialized at state '{current_state}'. In a Moore machine, initial state immediately emits output '{initial_out}' before any input is consumed."
        ))
    else:
        steps.append(SimulationStep(
            step_index=0,
            current_state=current_state,
            input_consumed=None,
            next_state=current_state,
            emitted_output="",
            cumulative_input="",
            cumulative_output="",
            active_transition=None,
            explanation=f"Initialized at start state '{current_state}'. In a Mealy machine, no output is produced until an input symbol triggers a transition."
        ))

    # Process each symbol in the input string
    for idx, symbol in enumerate(input_string):
        cumulative_input += symbol
        trans = trans_map.get((current_state, symbol))
        
        if not trans:
            return SimulationResponse(
                machine_type=machine.type.value,
                input_string=input_string,
                output_string=cumulative_output,
                steps=steps,
                final_state=current_state,
                success=False,
                error=f"Simulation halted: No transition defined from state '{current_state}' on input symbol '{symbol}'."
            )

        next_state = trans.to_state
        if machine.type == MachineType.MEALY:
            emitted = trans.output_symbol or ""
            cumulative_output += emitted
            explanation = (
                f"Consuming symbol '{symbol}': transition from '{current_state}' to '{next_state}' "
                f"emits output '{emitted}' on the edge."
            )
        else:  # MOORE
            emitted = machine.state_outputs.get(next_state, "")
            cumulative_output += emitted
            explanation = (
                f"Consuming symbol '{symbol}': transition from '{current_state}' to '{next_state}'. "
                f"Destination Moore state '{next_state}' emits output '{emitted}'."
            )

        steps.append(SimulationStep(
            step_index=idx + 1,
            current_state=current_state,
            input_consumed=symbol,
            next_state=next_state,
            emitted_output=emitted,
            cumulative_input=cumulative_input,
            cumulative_output=cumulative_output,
            active_transition={
                "from_state": current_state,
                "to_state": next_state,
                "input_symbol": symbol,
                "output_symbol": emitted if machine.type == MachineType.MEALY else None
            },
            explanation=explanation
        ))

        current_state = next_state

    return SimulationResponse(
        machine_type=machine.type.value,
        input_string=input_string,
        output_string=cumulative_output,
        steps=steps,
        final_state=current_state,
        success=True,
        error=None
    )

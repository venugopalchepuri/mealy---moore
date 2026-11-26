from __future__ import annotations
from typing import Dict, List, Optional, Any
from app.models.machine import Machine, MachineType, Transition, TransitionTable, StateMetadata
from app.schemas.requests_responses import ConversionResponse, ConversionTraceStep


def generate_mealy_transition_table(machine: Machine) -> TransitionTable:
    headers = ["State"] + machine.input_alphabet
    rows = []
    
    # Pre-index transitions: (from_state, symbol) -> (to_state, output_symbol)
    trans_map = {
        (t.from_state, t.input_symbol): f"{t.to_state}/{t.output_symbol}"
        for t in machine.transitions
    }
    
    for state in machine.states:
        state_trans = {}
        for symbol in machine.input_alphabet:
            cell = trans_map.get((state, symbol), "-")
            state_trans[symbol] = cell
            
        rows.append({
            "state": state,
            "is_initial": (state == machine.initial_state),
            "output": None,
            "transitions": state_trans
        })
        
    return TransitionTable(headers=headers, rows=rows)


def convert_moore_to_mealy(moore: Machine) -> ConversionResponse:
    """
    Mathematically converts a Moore machine to an equivalent Mealy machine.
    
    Rules:
    - States and initial state remain unchanged: Q_mealy = Q_moore, q0_mealy = q0_moore.
    - For each transition A --x--> B in the Moore machine, the corresponding Mealy transition
      has output equal to the output of destination state B: A --x/output(B)--> B.
    """
    if moore.type != MachineType.MOORE:
        raise ValueError("Source machine must be a MOORE machine.")
    if not moore.state_outputs:
        raise ValueError("Moore machine must have state_outputs defined.")

    trace: List[ConversionTraceStep] = []

    # -------------------------------------------------------------
    # Step 1: Inspect Moore States and Output Mapping
    # -------------------------------------------------------------
    trace.append(ConversionTraceStep(
        step_number=1,
        title="Inspect Moore State Outputs",
        phase="ANALYSIS",
        description=(
            "In a Moore machine, output is associated directly with each state. "
            "Inspect and index the output value for every state in the machine."
        ),
        details={
            "state_outputs": moore.state_outputs,
            "total_states": len(moore.states),
            "initial_state": moore.initial_state,
            "initial_state_output": moore.state_outputs.get(moore.initial_state)
        },
        highlighted_states=moore.states
    ))

    # -------------------------------------------------------------
    # Step 2: Transition-by-Transition Output Assignment
    # -------------------------------------------------------------
    mealy_transitions: List[Transition] = []
    transition_details = []

    for t in moore.transitions:
        dest_state = t.to_state
        dest_output = moore.state_outputs.get(dest_state)
        if dest_output is None:
            raise ValueError(f"Destination state '{dest_state}' has no defined Moore output.")

        mealy_t = Transition(
            from_state=t.from_state,
            to_state=dest_state,
            input_symbol=t.input_symbol,
            output_symbol=dest_output
        )
        mealy_transitions.append(mealy_t)

        transition_details.append({
            "from_state": t.from_state,
            "input_symbol": t.input_symbol,
            "to_state": dest_state,
            "assigned_mealy_output": dest_output,
            "rule": f"Destination state '{dest_state}' produces output '{dest_output}' -> transition label becomes '{t.input_symbol}/{dest_output}'"
        })

    trace.append(ConversionTraceStep(
        step_number=2,
        title="Map Destination State Outputs to Transitions",
        phase="TRANSITION_RECONSTRUCTION",
        description=(
            "For every transition A --x--> B, assign the output of destination state B "
            "to the transition itself: A --x/output(B)--> B. The state set remains completely identical."
        ),
        details={"transition_mappings": transition_details[:25]},
        highlighted_transitions=[
            {"from_state": t.from_state, "to_state": t.to_state, "symbol": t.input_symbol}
            for t in mealy_transitions
        ]
    ))

    # -------------------------------------------------------------
    # Step 3: Build Mealy Machine and Transition Table
    # -------------------------------------------------------------
    # Preserve original positions if present
    state_meta: Dict[str, StateMetadata] = {}
    for s in moore.states:
        old_meta = (moore.state_metadata or {}).get(s)
        state_meta[s] = StateMetadata(
            id=s,
            label=s,
            output=None,
            is_initial=(s == moore.initial_state),
            x=old_meta.x if old_meta else None,
            y=old_meta.y if old_meta else None
        )

    mealy_machine = Machine(
        id=f"mealy_from_{moore.id}",
        name=f"Mealy conversion of {moore.name}",
        description=f"Generated via exact Moore-to-Mealy conversion algorithm.",
        type=MachineType.MEALY,
        states=list(moore.states),
        input_alphabet=list(moore.input_alphabet),
        output_alphabet=list(moore.output_alphabet),
        initial_state=moore.initial_state,
        transitions=mealy_transitions,
        state_outputs=None,
        state_metadata=state_meta
    )

    final_table = generate_mealy_transition_table(mealy_machine)

    trace.append(ConversionTraceStep(
        step_number=3,
        title="Construct Final Mealy Machine",
        phase="FINALIZATION",
        description=(
            f"Conversion successful! The Mealy machine retains all {len(mealy_machine.states)} states "
            f"and contains {len(mealy_transitions)} transitions with outputs embedded on edges."
        ),
        details={
            "total_states": len(mealy_machine.states),
            "total_transitions": len(mealy_transitions)
        },
        highlighted_states=mealy_machine.states
    ))

    # In Moore to Mealy, original state maps 1:1 to new state
    state_mapping = {s: [s] for s in moore.states}

    summary = (
        f"Converted Moore machine '{moore.name}' with {len(moore.states)} states into a Mealy machine. "
        f"All {len(mealy_transitions)} transitions received outputs derived from their target states."
    )

    return ConversionResponse(
        source_machine=moore,
        target_machine=mealy_machine,
        conversion_type="MOORE_TO_MEALY",
        trace=trace,
        state_mapping=state_mapping,
        unreachable_states=[],
        summary=summary,
        transition_table=final_table
    )

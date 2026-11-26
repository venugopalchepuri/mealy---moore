from __future__ import annotations
from typing import Dict, List, Set, Tuple, Optional, Any
from app.models.machine import Machine, MachineType, Transition, TransitionTable, StateMetadata
from app.schemas.requests_responses import ConversionResponse, ConversionTraceStep


def generate_moore_transition_table(machine: Machine) -> TransitionTable:
    headers = ["State", "Output"] + machine.input_alphabet
    rows = []
    
    # Pre-index transitions: (from_state, symbol) -> to_state
    trans_map = {(t.from_state, t.input_symbol): t.to_state for t in machine.transitions}
    
    for state in machine.states:
        out = machine.state_outputs.get(state, "-") if machine.state_outputs else "-"
        state_trans = {}
        for symbol in machine.input_alphabet:
            target = trans_map.get((state, symbol), "-")
            state_trans[symbol] = target
            
        rows.append({
            "state": state,
            "is_initial": (state == machine.initial_state),
            "output": out,
            "transitions": state_trans
        })
        
    return TransitionTable(headers=headers, rows=rows)


def convert_mealy_to_moore(
    mealy: Machine,
    initial_output_convention: str = "default_symbol",
    explicit_initial_output: Optional[str] = None
) -> ConversionResponse:
    """
    Mathematically converts a Mealy machine to an equivalent Moore machine.
    
    Handles:
    - State splitting based on distinct incoming transition outputs
    - States with single incoming output
    - States with no incoming transitions (unreachable or pure initial)
    - Self loops
    - Initial state convention (configurable initial output)
    - Full deterministic transition reconstruction
    - Generation of comprehensive step-by-step trace
    """
    if mealy.type != MachineType.MEALY:
        raise ValueError("Source machine must be a MEALY machine.")

    trace: List[ConversionTraceStep] = []
    
    # -------------------------------------------------------------
    # Step 1: Analyze incoming transitions and incoming outputs
    # -------------------------------------------------------------
    # incoming_map: state -> list of (from_state, symbol, output)
    incoming_map: Dict[str, List[Tuple[str, str, str]]] = {s: [] for s in mealy.states}
    for t in mealy.transitions:
        incoming_map[t.to_state].append((t.from_state, t.input_symbol, t.output_symbol or ""))

    # incoming_outputs: state -> set of distinct outputs
    incoming_outputs: Dict[str, Set[str]] = {
        s: {t[2] for t in incoming_map[s]} for s in mealy.states
    }

    # Step 1 trace
    trace.append(ConversionTraceStep(
        step_number=1,
        title="Analyze Incoming Transitions & Outputs",
        phase="ANALYSIS",
        description=(
            "Inspect every transition in the Mealy machine. For each destination state, "
            "gather all incoming transitions and identify the set of distinct output symbols produced upon entry."
        ),
        details={
            "incoming_summary": {
                s: [f"{src} --({sym}/{out})--> {s}" for src, sym, out in incoming_map[s]]
                for s in mealy.states
            },
            "incoming_output_sets": {s: sorted(list(outs)) for s, outs in incoming_outputs.items()}
        },
        highlighted_states=mealy.states,
        highlighted_transitions=[
            {"from_state": t.from_state, "to_state": t.to_state, "symbol": t.input_symbol}
            for t in mealy.transitions
        ]
    ))

    # -------------------------------------------------------------
    # Step 2: Determine initial state output convention
    # -------------------------------------------------------------
    # Determine the output symbol for the initial state before any transition occurs
    default_out = mealy.output_alphabet[0] if mealy.output_alphabet else "0"
    if explicit_initial_output and explicit_initial_output in mealy.output_alphabet:
        y_init = explicit_initial_output
    elif initial_output_convention == "first_incoming" and incoming_outputs[mealy.initial_state]:
        y_init = sorted(list(incoming_outputs[mealy.initial_state]))[0]
    else:
        y_init = default_out

    # -------------------------------------------------------------
    # Step 3: Create Moore States (State Splitting)
    # -------------------------------------------------------------
    # For each state s:
    # If s is initial state, ensure (s, y_init) exists.
    # For every distinct incoming output y in incoming_outputs[s], ensure (s, y) exists.
    # If a state has no incoming transitions and is not initial, give it default_out (unreachable).
    moore_state_map: Dict[str, List[str]] = {}  # orig_state -> list of moore state IDs
    moore_state_outputs: Dict[str, str] = {}    # moore_state_id -> output symbol
    state_to_orig_pair: Dict[str, Tuple[str, str]] = {} # moore_state_id -> (orig_state, output)
    
    split_details = {}

    for s in mealy.states:
        outs = incoming_outputs[s]
        required_outputs = set(outs)
        
        if s == mealy.initial_state:
            required_outputs.add(y_init)
            
        if not required_outputs:
            # Unreachable state with no incoming transitions
            required_outputs.add(default_out)
            
        created_states = []
        for out in sorted(list(required_outputs)):
            # Name convention:
            # If state only has 1 instance total and s is not split, can we use s_out?
            # Using clean ID `s_y` e.g. `q0_0`, `q1_1`
            moore_id = f"{s}_{out}"
            created_states.append(moore_id)
            moore_state_outputs[moore_id] = out
            state_to_orig_pair[moore_id] = (s, out)
            
        moore_state_map[s] = created_states
        split_details[s] = {
            "original_state": s,
            "incoming_outputs": sorted(list(outs)),
            "is_initial": (s == mealy.initial_state),
            "created_moore_states": [
                {"id": mid, "output": moore_state_outputs[mid]} for mid in created_states
            ],
            "split_occurred": len(created_states) > 1
        }

    initial_moore_state = f"{mealy.initial_state}_{y_init}"
    all_moore_states = [m_id for states in moore_state_map.values() for m_id in states]

    trace.append(ConversionTraceStep(
        step_number=2,
        title="State Splitting & Moore State Creation",
        phase="STATE_MAPPING",
        description=(
            f"Split states that have multiple incoming output symbols. The initial state '{mealy.initial_state}' "
            f"is assigned initial output '{y_init}' under convention '{initial_output_convention}'. "
            f"Created {len(all_moore_states)} Moore states from {len(mealy.states)} Mealy states."
        ),
        details={
            "initial_state_convention": initial_output_convention,
            "initial_moore_state": initial_moore_state,
            "initial_output": y_init,
            "split_analysis": split_details
        },
        highlighted_states=[s for s, d in split_details.items() if d["split_occurred"]]
    ))

    # -------------------------------------------------------------
    # Step 4: Reconstruct Transitions
    # -------------------------------------------------------------
    # For every Moore state (s, y) created from original state s:
    # and for every input symbol a in input_alphabet:
    # Look up Mealy transition: s --(a/out)--> next_s
    # In Moore, destination state is (next_s, out)!
    # Thus: (s, y) --a--> (next_s, out)
    mealy_trans_lookup = {
        (t.from_state, t.input_symbol): (t.to_state, t.output_symbol)
        for t in mealy.transitions
    }

    moore_transitions: List[Transition] = []
    transition_trace_details = []

    for moore_id in all_moore_states:
        orig_s, _ = state_to_orig_pair[moore_id]
        for sym in mealy.input_alphabet:
            lookup = mealy_trans_lookup.get((orig_s, sym))
            if lookup:
                next_orig, out_sym = lookup
                target_moore_id = f"{next_orig}_{out_sym}"
                moore_trans = Transition(
                    from_state=moore_id,
                    to_state=target_moore_id,
                    input_symbol=sym,
                    output_symbol=None
                )
                moore_transitions.append(moore_trans)
                transition_trace_details.append({
                    "from_moore_state": moore_id,
                    "input_symbol": sym,
                    "original_mealy_transition": f"{orig_s} --({sym}/{out_sym})--> {next_orig}",
                    "to_moore_state": target_moore_id,
                    "target_output": out_sym
                })

    trace.append(ConversionTraceStep(
        step_number=3,
        title="Reconstruct Transitions for Moore Machine",
        phase="TRANSITION_RECONSTRUCTION",
        description=(
            "For each created Moore state (q, y) and input symbol 'a', find the original Mealy transition "
            "q --(a/out)--> q'. Reconnect the transition to target the Moore state (q', out). "
            "Notice how the emitted output 'out' is now guaranteed by the destination state itself."
        ),
        details={"reconstructed_transitions": transition_trace_details[:20]},
        highlighted_states=all_moore_states
    ))

    # -------------------------------------------------------------
    # Step 5: Reachability Analysis & Optimization
    # -------------------------------------------------------------
    reachable: Set[str] = set()
    queue = [initial_moore_state]
    if initial_moore_state in all_moore_states:
        reachable.add(initial_moore_state)

    # Graph adjacency
    adj: Dict[str, List[str]] = {s: [] for s in all_moore_states}
    for t in moore_transitions:
        adj[t.from_state].append(t.to_state)

    while queue:
        curr = queue.pop(0)
        for neighbor in adj.get(curr, []):
            if neighbor not in reachable:
                reachable.add(neighbor)
                queue.append(neighbor)

    unreachable_states = sorted(list(set(all_moore_states) - reachable))

    # Calculate layout metadata for visual display
    state_meta: Dict[str, StateMetadata] = {}
    # Layout states in a clear horizontal/circular formation
    import math
    n = len(all_moore_states)
    for idx, mid in enumerate(all_moore_states):
        angle = (2 * math.pi * idx) / max(n, 1)
        radius = 180 + 30 * (n // 4)
        cx, cy = 350, 250
        x = cx + radius * math.cos(angle)
        y = cy + radius * math.sin(angle)
        
        orig_s, out_val = state_to_orig_pair[mid]
        state_meta[mid] = StateMetadata(
            id=mid,
            label=f"{orig_s}/{out_val}",
            output=out_val,
            is_initial=(mid == initial_moore_state),
            x=round(x, 1),
            y=round(y, 1)
        )

    moore_machine = Machine(
        id=f"moore_from_{mealy.id}",
        name=f"Moore conversion of {mealy.name}",
        description=f"Generated via exact Mealy-to-Moore conversion algorithm. Initial convention: {initial_output_convention}",
        type=MachineType.MOORE,
        states=all_moore_states,
        input_alphabet=mealy.input_alphabet,
        output_alphabet=mealy.output_alphabet,
        initial_state=initial_moore_state,
        transitions=moore_transitions,
        state_outputs=moore_state_outputs,
        state_metadata=state_meta
    )

    final_table = generate_moore_transition_table(moore_machine)

    trace.append(ConversionTraceStep(
        step_number=4,
        title="Final Reachability Analysis & Transition Table",
        phase="FINALIZATION",
        description=(
            f"Verification complete. Total Moore states: {len(all_moore_states)} "
            f"({len(reachable)} reachable, {len(unreachable_states)} unreachable). "
            "Generated the final Moore transition table."
        ),
        details={
            "reachable_states": sorted(list(reachable)),
            "unreachable_states": unreachable_states,
            "total_transitions": len(moore_transitions)
        },
        highlighted_states=unreachable_states if unreachable_states else [initial_moore_state]
    ))

    summary = (
        f"Converted Mealy machine '{mealy.name}' with {len(mealy.states)} states into a Moore machine "
        f"with {len(all_moore_states)} states and {len(moore_transitions)} transitions. "
        f"Initial state '{initial_moore_state}' has output '{y_init}'. "
        + (f"{len(unreachable_states)} state(s) are unreachable." if unreachable_states else "All states are reachable.")
    )

    return ConversionResponse(
        source_machine=mealy,
        target_machine=moore_machine,
        conversion_type="MEALY_TO_MOORE",
        trace=trace,
        state_mapping=moore_state_map,
        unreachable_states=unreachable_states,
        summary=summary,
        transition_table=final_table
    )

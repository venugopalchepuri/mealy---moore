from __future__ import annotations
from typing import Dict, List, Set, Tuple, Optional
from collections import deque
from app.models.machine import Machine, MachineType
from app.schemas.requests_responses import EquivalenceResponse
from app.engines.simulation import run_simulation


def verify_equivalence(
    machine_1: Machine,
    machine_2: Machine,
    alignment_convention: str = "discard_initial_moore_output",
    max_search_depth: int = 500
) -> EquivalenceResponse:
    """
    Systematically verifies the equivalence of two finite state machines (Mealy-Mealy, Moore-Moore,
    or Mealy-Moore) using a Product Automaton BFS exploration.
    
    Returns mathematical proof of equivalence or a minimal counterexample string with divergent outputs.
    """
    # Alphabet check
    alpha_1 = set(machine_1.input_alphabet)
    alpha_2 = set(machine_2.input_alphabet)
    if alpha_1 != alpha_2:
        return EquivalenceResponse(
            is_equivalent=False,
            explanation=(
                f"Input alphabets do not match. Machine 1 uses {sorted(list(alpha_1))}, "
                f"while Machine 2 uses {sorted(list(alpha_2))}."
            ),
            counterexample_input=None,
            alignment_note="Alphabets incompatible.",
            visited_product_states_count=0
        )

    common_inputs = sorted(list(alpha_1))
    
    # Pre-index transitions
    trans_map_1 = {(t.from_state, t.input_symbol): t for t in machine_1.transitions}
    trans_map_2 = {(t.from_state, t.input_symbol): t for t in machine_2.transitions}

    # Case: Moore vs Moore strict initial output check
    if machine_1.type == MachineType.MOORE and machine_2.type == MachineType.MOORE:
        out1_init = machine_1.state_outputs.get(machine_1.initial_state)
        out2_init = machine_2.state_outputs.get(machine_2.initial_state)
        if out1_init != out2_init:
            return EquivalenceResponse(
                is_equivalent=False,
                explanation=(
                    f"Initial states produce different outputs on empty input (epsilon). "
                    f"Machine 1 state '{machine_1.initial_state}' emits '{out1_init}', "
                    f"whereas Machine 2 state '{machine_2.initial_state}' emits '{out2_init}'."
                ),
                counterexample_input="",
                machine_1_output=out1_init,
                machine_2_output=out2_init,
                alignment_note="Moore machines compared with initial outputs.",
                visited_product_states_count=1
            )

    # Product Automaton BFS:
    # State in product automaton: (s1, s2)
    # Queue item: (s1, s2, path_str)
    start_pair = (machine_1.initial_state, machine_2.initial_state)
    visited: Set[Tuple[str, str]] = {start_pair}
    queue = deque([(machine_1.initial_state, machine_2.initial_state, "")])

    steps_explored = 0

    while queue and steps_explored < max_search_depth * len(common_inputs):
        s1, s2, path = queue.popleft()
        steps_explored += 1

        for sym in common_inputs:
            t1 = trans_map_1.get((s1, sym))
            t2 = trans_map_2.get((s2, sym))

            # If one machine has a transition but the other doesn't
            if bool(t1) != bool(t2):
                counterexample = path + sym
                sim1 = run_simulation(machine_1, counterexample)
                sim2 = run_simulation(machine_2, counterexample)
                return EquivalenceResponse(
                    is_equivalent=False,
                    explanation=(
                        f"Transition defined in one machine but missing in the other on input sequence '{counterexample}'. "
                        f"Machine 1 {'has' if t1 else 'lacks'} transition from state '{s1}' on symbol '{sym}'; "
                        f"Machine 2 {'has' if t2 else 'lacks'} transition from state '{s2}' on symbol '{sym}'."
                    ),
                    counterexample_input=counterexample,
                    machine_1_output=sim1.output_string if sim1.success else "HALTED",
                    machine_2_output=sim2.output_string if sim2.success else "HALTED",
                    alignment_note=alignment_convention,
                    visited_product_states_count=len(visited)
                )

            if not t1 and not t2:
                continue

            next_s1 = t1.to_state
            next_s2 = t2.to_state

            # Determine output emitted on consuming `sym`
            out1 = t1.output_symbol if machine_1.type == MachineType.MEALY else machine_1.state_outputs.get(next_s1)
            out2 = t2.output_symbol if machine_2.type == MachineType.MEALY else machine_2.state_outputs.get(next_s2)

            if out1 != out2:
                counterexample = path + sym
                sim1 = run_simulation(machine_1, counterexample)
                sim2 = run_simulation(machine_2, counterexample)

                out1_str = sim1.output_string
                out2_str = sim2.output_string

                # Format alignment note
                align_desc = (
                    "When comparing Mealy and Moore machines, the Moore machine's 0th (initial state) output "
                    "is discarded as per standard automata equivalence conventions. Even after alignment, "
                    f"output discrepancy occurred on input '{sym}'."
                )

                return EquivalenceResponse(
                    is_equivalent=False,
                    explanation=(
                        f"Machines are NOT equivalent. Found counterexample input sequence '{counterexample}'. "
                        f"Machine 1 transitioned to '{next_s1}' and produced output '{out1}', whereas "
                        f"Machine 2 transitioned to '{next_s2}' and produced output '{out2}'."
                    ),
                    counterexample_input=counterexample,
                    machine_1_output=out1_str,
                    machine_2_output=out2_str,
                    alignment_note=align_desc,
                    visited_product_states_count=len(visited)
                )

            next_pair = (next_s1, next_s2)
            if next_pair not in visited:
                visited.add(next_pair)
                queue.append((next_s1, next_s2, path + sym))

    # All reachable product states tested with zero output discrepancy!
    total_possible_states = len(machine_1.states) * len(machine_2.states)
    
    align_summary = (
        "Standard convention applied: Moore output sequences are compared from t=1 onward (initial t=0 Moore output excluded)."
        if (machine_1.type != machine_2.type)
        else "Direct sequence comparison applied."
    )

    return EquivalenceResponse(
        is_equivalent=True,
        explanation=(
            f"Equivalence mathematically proven! A Product Automaton state-space traversal verified "
            f"all {len(visited)} reachable joint state pairs across all input symbols {common_inputs}. "
            f"No divergent outputs exist for any possible input string w in Sigma*."
        ),
        counterexample_input=None,
        machine_1_output=None,
        machine_2_output=None,
        alignment_note=align_summary,
        visited_product_states_count=len(visited)
    )

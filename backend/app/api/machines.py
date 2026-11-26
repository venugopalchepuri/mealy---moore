from __future__ import annotations
from typing import Dict, List, Set
from fastapi import APIRouter
from app.models.machine import Machine, MachineType
from app.schemas.requests_responses import ValidationResponse

router = APIRouter(prefix="/machines", tags=["Machines"])


@router.post("/validate", response_model=ValidationResponse)
def validate_machine_endpoint(machine: Machine) -> ValidationResponse:
    errors: List[str] = []
    warnings: List[str] = []
    
    # Pydantic model validator already validates basic types and determinism,
    # but we will perform deep semantic and structural checks here.
    
    # 1. Reachability
    reachable: Set[str] = {machine.initial_state}
    queue = [machine.initial_state]
    adj: Dict[str, List[str]] = {s: [] for s in machine.states}
    for t in machine.transitions:
        adj[t.from_state].append(t.to_state)
        
    while queue:
        curr = queue.pop(0)
        for nxt in adj.get(curr, []):
            if nxt not in reachable:
                reachable.add(nxt)
                queue.append(nxt)
                
    unreachable = sorted(list(set(machine.states) - reachable))
    if unreachable:
        warnings.append(f"States {unreachable} cannot be reached from initial state '{machine.initial_state}'.")

    # 2. Completeness of transition function (Total function vs Partial)
    missing_transitions = []
    trans_set = {(t.from_state, t.input_symbol) for t in machine.transitions}
    for s in machine.states:
        for a in machine.input_alphabet:
            if (s, a) not in trans_set:
                missing_transitions.append({"state": s, "symbol": a})
                
    if missing_transitions:
        warnings.append(
            f"Machine has {len(missing_transitions)} undefined transition(s). "
            f"In complete standard FSMs, delta is a total function Q x Sigma -> Q."
        )

    # 3. Output Alphabet coverage
    if machine.type == MachineType.MEALY:
        used_outputs = {t.output_symbol for t in machine.transitions if t.output_symbol}
    else:
        used_outputs = set((machine.state_outputs or {}).values())

    unused_outputs = set(machine.output_alphabet) - used_outputs
    if unused_outputs:
        warnings.append(f"Output symbols {sorted(list(unused_outputs))} are defined in the alphabet but never emitted.")

    return ValidationResponse(
        is_valid=(len(errors) == 0),
        errors=errors,
        warnings=warnings,
        deterministic=True,
        total_states=len(machine.states),
        total_transitions=len(machine.transitions),
        missing_transitions=missing_transitions,
        unreachable_states=unreachable
    )

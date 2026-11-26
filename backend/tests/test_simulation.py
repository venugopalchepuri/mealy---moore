import pytest
from app.models.machine import Machine, MachineType, Transition
from app.engines.simulation import run_simulation
from app.examples.library import get_example_library


def test_mealy_simulation_parity():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_two_state"]
    
    # Input "1011"
    # q0 -1/1-> q1 -0/1-> q1 -1/0-> q0 -1/1-> q1
    # Expected output: "1101"
    res = run_simulation(mealy, "1011")
    assert res.success is True
    assert res.output_string == "1101"
    assert res.final_state == "q1"
    assert len(res.steps) == 5  # Step 0 + 4 steps


def test_moore_simulation_mod3():
    examples = {ex.id: ex for ex in get_example_library()}
    moore = examples["ex_moore_binary_mod3"]
    
    # S0 output is 1.
    # Input "1": S0 --1--> S1 (output 0). Moore output: "10"
    # Input "10": S0 --1--> S1 --0--> S2 (output 0). Moore output: "100"
    # Input "11": S0 --1--> S1 --1--> S0 (output 1). Moore output: "101"
    res = run_simulation(moore, "11")
    assert res.success is True
    assert res.output_string == "101"
    assert res.steps[0].emitted_output == "1"
    assert res.steps[0].input_consumed is None


def test_empty_string_simulation():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_two_state"]
    moore = examples["ex_moore_binary_mod3"]
    
    # Mealy with empty string produces ""
    res_mealy = run_simulation(mealy, "")
    assert res_mealy.success is True
    assert res_mealy.output_string == ""
    assert len(res_mealy.steps) == 1
    
    # Moore with empty string produces initial state's output "1"
    res_moore = run_simulation(moore, "")
    assert res_moore.success is True
    assert res_moore.output_string == "1"
    assert len(res_moore.steps) == 1


def test_invalid_symbol_rejection():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_two_state"]
    
    res = run_simulation(mealy, "0120")
    assert res.success is False
    assert "Invalid symbol '2'" in (res.error or "")


def test_missing_transition_handling():
    # Machine with an undefined transition
    incomplete = Machine(
        id="incomplete",
        name="Incomplete Machine",
        type=MachineType.MEALY,
        states=["A", "B"],
        input_alphabet=["0", "1"],
        output_alphabet=["0", "1"],
        initial_state="A",
        transitions=[
            Transition(from_state="A", to_state="B", input_symbol="0", output_symbol="0")
            # Missing transition from A on '1'
        ]
    )
    
    res = run_simulation(incomplete, "1")
    assert res.success is False
    assert "No transition defined from state 'A' on input symbol '1'" in (res.error or "")

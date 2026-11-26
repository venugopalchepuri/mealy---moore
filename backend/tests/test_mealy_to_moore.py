import pytest
from app.models.machine import Machine, MachineType, Transition
from app.engines.mealy_to_moore import convert_mealy_to_moore
from app.engines.equivalence import verify_equivalence
from app.examples.library import get_example_library


def test_basic_two_state_mealy_conversion():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_two_state"]
    
    res = convert_mealy_to_moore(mealy)
    moore = res.target_machine
    
    assert moore.type == MachineType.MOORE
    assert len(res.trace) >= 4
    # Check that initial state is valid
    assert moore.initial_state in moore.states
    # Check that the converted machine is mathematically equivalent to original
    eq_res = verify_equivalence(mealy, moore)
    assert eq_res.is_equivalent is True


def test_state_splitting_mathematical_correctness():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_state_splitting"]
    
    res = convert_mealy_to_moore(mealy)
    moore = res.target_machine
    
    # In ex_mealy_state_splitting, q1 receives incoming with output 0 and 1.
    # Therefore q1 MUST split into q1_0 and q1_1!
    split_states_q1 = res.state_mapping["q1"]
    assert len(split_states_q1) == 2
    assert "q1_0" in split_states_q1
    assert "q1_1" in split_states_q1
    
    # State q1_0 must have output '0' and q1_1 must have output '1'
    assert moore.state_outputs["q1_0"] == "0"
    assert moore.state_outputs["q1_1"] == "1"
    
    # Equivalence verification
    eq_res = verify_equivalence(mealy, moore)
    assert eq_res.is_equivalent is True


def test_multiple_incoming_outputs_twos_complement():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_twos_complement"]
    
    res = convert_mealy_to_moore(mealy)
    moore = res.target_machine
    
    # qB receives incoming with 1 (from qA) and self-loops on 0 (output 1) and 1 (output 0).
    # Thus qB has incoming outputs {0, 1} and must split into qB_0 and qB_1.
    split_states_qB = res.state_mapping["qB"]
    assert len(split_states_qB) == 2
    
    eq_res = verify_equivalence(mealy, moore)
    assert eq_res.is_equivalent is True


def test_self_loops_handling():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_sequence_detector"]
    
    res = convert_mealy_to_moore(mealy)
    moore = res.target_machine
    
    # Check that transitions exist for all input symbols from all moore states
    for s in moore.states:
        for sym in moore.input_alphabet:
            trans = [t for t in moore.transitions if t.from_state == s and t.input_symbol == sym]
            assert len(trans) == 1, f"State {s} missing or multiple transitions on symbol {sym}"
            
    eq_res = verify_equivalence(mealy, moore)
    assert eq_res.is_equivalent is True


def test_unreachable_states_identification():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_unreachable"]
    
    res = convert_mealy_to_moore(mealy)
    # The unreachable states u1 and u2 from original mealy should be reported in unreachable_states
    assert len(res.unreachable_states) > 0
    # Any u1_* and u2_* state is unreachable from initial state q0_*
    for un in res.unreachable_states:
        assert un.startswith("u1_") or un.startswith("u2_")


def test_initial_state_with_no_incoming_transitions():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_source_initial"]
    
    # Default convention
    res_default = convert_mealy_to_moore(mealy, initial_output_convention="default_symbol")
    assert res_default.target_machine.initial_state == "start_0"
    assert res_default.target_machine.state_outputs["start_0"] == "0"
    
    # Explicit convention with '1'
    res_explicit = convert_mealy_to_moore(mealy, explicit_initial_output="1")
    assert res_explicit.target_machine.initial_state == "start_1"
    assert res_explicit.target_machine.state_outputs["start_1"] == "1"
    
    # Check equivalence
    eq = verify_equivalence(mealy, res_default.target_machine)
    assert eq.is_equivalent is True


def test_multi_symbol_alphabet():
    # 3-symbol input alphabet ['a', 'b', 'c'] and 3-symbol output alphabet ['x', 'y', 'z']
    mealy = Machine(
        id="multi_sym",
        name="Multi Symbol Mealy",
        type=MachineType.MEALY,
        states=["S0", "S1"],
        input_alphabet=["a", "b", "c"],
        output_alphabet=["x", "y", "z"],
        initial_state="S0",
        transitions=[
            Transition(from_state="S0", to_state="S0", input_symbol="a", output_symbol="x"),
            Transition(from_state="S0", to_state="S1", input_symbol="b", output_symbol="y"),
            Transition(from_state="S0", to_state="S1", input_symbol="c", output_symbol="z"),
            Transition(from_state="S1", to_state="S0", input_symbol="a", output_symbol="z"),
            Transition(from_state="S1", to_state="S1", input_symbol="b", output_symbol="x"),
            Transition(from_state="S1", to_state="S0", input_symbol="c", output_symbol="y"),
        ]
    )
    
    res = convert_mealy_to_moore(mealy)
    moore = res.target_machine
    assert set(moore.input_alphabet) == {"a", "b", "c"}
    assert set(moore.output_alphabet) == {"x", "y", "z"}
    
    eq = verify_equivalence(mealy, moore)
    assert eq.is_equivalent is True

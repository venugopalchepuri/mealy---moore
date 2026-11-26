import pytest
from app.models.machine import Machine, MachineType, Transition
from app.engines.moore_to_mealy import convert_moore_to_mealy
from app.engines.equivalence import verify_equivalence
from app.examples.library import get_example_library


def test_basic_moore_binary_mod3_conversion():
    examples = {ex.id: ex for ex in get_example_library()}
    moore = examples["ex_moore_binary_mod3"]
    
    res = convert_moore_to_mealy(moore)
    mealy = res.target_machine
    
    assert mealy.type == MachineType.MEALY
    assert mealy.states == moore.states
    assert mealy.initial_state == moore.initial_state
    
    # Check that each transition has the output of destination state
    for t in mealy.transitions:
        expected_out = moore.state_outputs[t.to_state]
        assert t.output_symbol == expected_out
        
    # Check equivalence
    eq = verify_equivalence(moore, mealy)
    assert eq.is_equivalent is True


def test_traffic_signal_multi_output_moore_conversion():
    examples = {ex.id: ex for ex in get_example_library()}
    moore = examples["ex_moore_traffic_signal"]
    
    res = convert_moore_to_mealy(moore)
    mealy = res.target_machine
    
    assert mealy.output_alphabet == moore.output_alphabet
    for t in mealy.transitions:
        assert t.output_symbol == moore.state_outputs[t.to_state]
        
    eq = verify_equivalence(moore, mealy)
    assert eq.is_equivalent is True


def test_round_trip_conversion_equivalence():
    # Convert Moore -> Mealy -> Moore and check equivalence
    examples = {ex.id: ex for ex in get_example_library()}
    moore_orig = examples["ex_moore_binary_mod3"]
    
    mealy_step = convert_moore_to_mealy(moore_orig).target_machine
    from app.engines.mealy_to_moore import convert_mealy_to_moore
    moore_roundtrip = convert_mealy_to_moore(
        mealy_step,
        explicit_initial_output=moore_orig.state_outputs[moore_orig.initial_state]
    ).target_machine
    
    eq = verify_equivalence(moore_orig, moore_roundtrip)
    assert eq.is_equivalent is True

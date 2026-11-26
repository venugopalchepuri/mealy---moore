import pytest
from app.models.machine import Machine, MachineType, Transition
from app.engines.equivalence import verify_equivalence
from app.engines.mealy_to_moore import convert_mealy_to_moore
from app.examples.library import get_example_library


def test_identical_mealy_machines_are_equivalent():
    examples = {ex.id: ex for ex in get_example_library()}
    m1 = examples["ex_mealy_two_state"]
    m2 = m1.model_copy(deep=True)
    
    eq = verify_equivalence(m1, m2)
    assert eq.is_equivalent is True
    assert eq.counterexample_input is None


def test_non_equivalent_mealy_counterexample():
    examples = {ex.id: ex for ex in get_example_library()}
    m1 = examples["ex_mealy_two_state"]
    m2 = m1.model_copy(deep=True)
    # Alter one transition output: on 'q0' and symbol '1', emit '0' instead of '1'
    for t in m2.transitions:
        if t.from_state == "q0" and t.input_symbol == "1":
            t.output_symbol = "0"
            
    eq = verify_equivalence(m1, m2)
    assert eq.is_equivalent is False
    assert eq.counterexample_input is not None
    assert "1" in eq.counterexample_input
    assert eq.machine_1_output != eq.machine_2_output


def test_all_library_examples_conversion_and_equivalence():
    # Convert every Mealy example to Moore and verify equivalence
    # Convert every Moore example to Mealy and verify equivalence
    library = get_example_library()
    for m in library:
        if m.type == MachineType.MEALY:
            moore_res = convert_mealy_to_moore(m)
            eq = verify_equivalence(m, moore_res.target_machine)
            assert eq.is_equivalent is True, f"Failed equivalence for {m.name}"
        elif m.type == MachineType.MOORE:
            from app.engines.moore_to_mealy import convert_moore_to_mealy
            mealy_res = convert_moore_to_mealy(m)
            eq = verify_equivalence(m, mealy_res.target_machine)
            assert eq.is_equivalent is True, f"Failed equivalence for {m.name}"

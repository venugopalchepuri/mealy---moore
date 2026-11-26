import pytest
from app.main import health_check, root_info
from app.api.examples import list_examples_endpoint, get_example_by_id_endpoint
from app.api.conversion import convert_mealy_to_moore_endpoint, convert_moore_to_mealy_endpoint
from app.api.simulation import simulate_run_endpoint
from app.api.verification import verify_equivalence_endpoint
from app.api.machines import validate_machine_endpoint
from app.schemas.requests_responses import (
    ConversionRequest, SimulationRequest, EquivalenceRequest
)
from app.examples.library import get_example_library


def test_health_and_root_endpoints():
    health = health_check()
    assert health["status"] == "healthy"
    
    root = root_info()
    assert root["docs_url"] == "/docs"


def test_examples_endpoints():
    examples = list_examples_endpoint()
    assert len(examples) >= 8
    
    first = examples[0]
    fetched = get_example_by_id_endpoint(first.id)
    assert fetched.id == first.id


def test_validate_machine_endpoint():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_two_state"]
    
    val = validate_machine_endpoint(mealy)
    assert val.is_valid is True
    assert val.deterministic is True
    assert val.total_states == 2


def test_conversion_mealy_to_moore_endpoint():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_state_splitting"]
    
    req = ConversionRequest(
        machine=mealy,
        initial_output_convention="default_symbol"
    )
    res = convert_mealy_to_moore_endpoint(req)
    assert res.conversion_type == "MEALY_TO_MOORE"
    assert len(res.trace) >= 4
    assert res.target_machine.type.value == "MOORE"


def test_conversion_moore_to_mealy_endpoint():
    examples = {ex.id: ex for ex in get_example_library()}
    moore = examples["ex_moore_binary_mod3"]
    
    req = ConversionRequest(machine=moore)
    res = convert_moore_to_mealy_endpoint(req)
    assert res.conversion_type == "MOORE_TO_MEALY"
    assert res.target_machine.type.value == "MEALY"


def test_simulation_endpoint():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_two_state"]
    
    req = SimulationRequest(machine=mealy, input_string="101")
    res = simulate_run_endpoint(req)
    assert res.success is True
    assert res.output_string == "110"


def test_equivalence_endpoint():
    examples = {ex.id: ex for ex in get_example_library()}
    mealy = examples["ex_mealy_two_state"]
    
    from app.engines.mealy_to_moore import convert_mealy_to_moore
    moore = convert_mealy_to_moore(mealy).target_machine
    
    req = EquivalenceRequest(
        machine_1=mealy,
        machine_2=moore,
        alignment_convention="discard_initial_moore_output"
    )
    res = verify_equivalence_endpoint(req)
    assert res.is_equivalent is True

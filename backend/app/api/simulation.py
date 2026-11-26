from __future__ import annotations
from fastapi import APIRouter
from app.schemas.requests_responses import SimulationRequest, SimulationResponse
from app.engines.simulation import run_simulation

router = APIRouter(prefix="/simulation", tags=["Simulation"])


@router.post("/run", response_model=SimulationResponse)
def simulate_run_endpoint(req: SimulationRequest) -> SimulationResponse:
    return run_simulation(machine=req.machine, input_string=req.input_string)

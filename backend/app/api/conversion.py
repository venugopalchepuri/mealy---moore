from __future__ import annotations
from fastapi import APIRouter, HTTPException
from app.models.machine import MachineType
from app.schemas.requests_responses import ConversionRequest, ConversionResponse
from app.engines.mealy_to_moore import convert_mealy_to_moore
from app.engines.moore_to_mealy import convert_moore_to_mealy

router = APIRouter(prefix="/conversion", tags=["Conversion"])


@router.post("/mealy-to-moore", response_model=ConversionResponse)
def convert_mealy_to_moore_endpoint(req: ConversionRequest) -> ConversionResponse:
    if req.machine.type != MachineType.MEALY:
        raise HTTPException(status_code=400, detail="Provided machine is not a Mealy machine.")
    try:
        return convert_mealy_to_moore(
            mealy=req.machine,
            initial_output_convention=req.initial_output_convention or "default_symbol",
            explicit_initial_output=req.explicit_initial_output
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Conversion error: {str(e)}")


@router.post("/moore-to-mealy", response_model=ConversionResponse)
def convert_moore_to_mealy_endpoint(req: ConversionRequest) -> ConversionResponse:
    if req.machine.type != MachineType.MOORE:
        raise HTTPException(status_code=400, detail="Provided machine is not a Moore machine.")
    try:
        return convert_moore_to_mealy(moore=req.machine)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Conversion error: {str(e)}")

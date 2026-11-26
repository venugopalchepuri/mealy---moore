from __future__ import annotations
from fastapi import APIRouter
from app.schemas.requests_responses import EquivalenceRequest, EquivalenceResponse
from app.engines.equivalence import verify_equivalence

router = APIRouter(prefix="/verification", tags=["Verification"])


@router.post("/equivalence", response_model=EquivalenceResponse)
def verify_equivalence_endpoint(req: EquivalenceRequest) -> EquivalenceResponse:
    return verify_equivalence(
        machine_1=req.machine_1,
        machine_2=req.machine_2,
        alignment_convention=req.alignment_convention,
        max_search_depth=req.max_search_depth
    )

from __future__ import annotations
from typing import List
from fastapi import APIRouter, HTTPException
from app.models.machine import Machine
from app.examples.library import get_example_library

router = APIRouter(prefix="/examples", tags=["Examples"])


@router.get("", response_model=List[Machine])
def list_examples_endpoint() -> List[Machine]:
    return get_example_library()


@router.get("/{example_id}", response_model=Machine)
def get_example_by_id_endpoint(example_id: str) -> Machine:
    for ex in get_example_library():
        if ex.id == example_id:
            return ex
    raise HTTPException(status_code=404, detail=f"Example '{example_id}' not found.")

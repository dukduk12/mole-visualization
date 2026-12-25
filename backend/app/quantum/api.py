from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.domain.errors import InvalidStructure
from app.infrastructure.xtb_quantum import XtbQuantumCalculator
from app.quantum.application import QuantumUseCase


router = APIRouter(prefix='/api')
service = QuantumUseCase(XtbQuantumCalculator())


class QuantumInput(BaseModel):
    smiles: str = Field(min_length=1, max_length=2000)
    unpaired_electrons: int = Field(default=0, ge=0, le=4)


@router.get('/health')
def health():
    return {'status': 'ok'}


@router.post('/molecules/quantum/eligibility')
def quantum_eligibility(body: QuantumInput):
    return service.eligibility(body.smiles, body.unpaired_electrons)


@router.post('/molecules/quantum')
def quantum(body: QuantumInput):
    try:
        return service.calculate(body.smiles, body.unpaired_electrons)
    except InvalidStructure as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

import logging
from threading import Lock
from time import monotonic

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.api.notices import license_file
from app.domain.errors import InvalidStructure
from app.infrastructure.xtb_quantum import XtbQuantumCalculator
from app.quantum.application import QuantumUseCase


router = APIRouter(prefix='/api')
service = QuantumUseCase(XtbQuantumCalculator())
calculation_lock = Lock()
logger = logging.getLogger('uvicorn.error.quantum')


class QuantumInput(BaseModel):
    smiles: str = Field(min_length=1, max_length=2000)
    unpaired_electrons: int = Field(default=0, ge=0, le=4)


@router.get('/health')
def health():
    return {'status': 'ok'}


router.add_api_route('/molecules/quantum/licenses', license_file, methods=['GET'], include_in_schema=False)


@router.post('/molecules/quantum/eligibility')
def quantum_eligibility(body: QuantumInput):
    return service.eligibility(body.smiles, body.unpaired_electrons)


@router.post('/molecules/quantum')
def quantum(body: QuantumInput):
    if not calculation_lock.acquire(blocking=False):
        logger.info('quantum_rejected status=429 reason=busy')
        raise HTTPException(
            status_code=429,
            detail='Another calculation is running. Try again shortly.',
            headers={'Retry-After': '5'},
        )

    started = monotonic()
    status = 500
    try:
        result = service.calculate(body.smiles, body.unpaired_electrons)
        status = 200
        return result
    except InvalidStructure as exc:
        status = 422
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        status = 503
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    finally:
        calculation_lock.release()
        logger.info('quantum_finished status=%d duration_ms=%.0f',
                    status, (monotonic() - started) * 1000)

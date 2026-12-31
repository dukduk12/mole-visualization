from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.api.errors import run, translate_errors
from app.application.name_lookup import LookupLimitExceeded
from app.application.use_cases import MoleculeUseCases
from app.infrastructure.pubchem_names import PubChemNameLookup
from app.infrastructure.rdkit_chemistry import RdkitChemistry


router = APIRouter()
service = MoleculeUseCases(RdkitChemistry(), PubChemNameLookup())


class SmilesInput(BaseModel):
    smiles: str = Field(min_length=1, max_length=2000)


class HighlightInput(BaseModel):
    molfile: str = Field(min_length=1, max_length=200_000)
    feature: str


class AtomMappingInput(BaseModel):
    molfile: str = Field(min_length=1, max_length=200_000)
    smiles: str = Field(min_length=1, max_length=2000)


@router.post('/molecules/properties')
def properties(body: SmilesInput):
    return run(lambda: service.properties(body.smiles))


@router.post('/molecules/iupac-name')
async def iupac_name(body: SmilesInput):
    try:
        with translate_errors():
            return await service.iupac_name(body.smiles)
    except LookupLimitExceeded as exc:
        raise HTTPException(
            status_code=429,
            detail='Too many name lookup requests. Try again shortly.',
            headers={'Retry-After': str(exc.retry_after)},
        ) from exc


@router.post('/molecules/highlight')
def highlight(body: HighlightInput):
    return run(lambda: service.highlight(body.molfile, body.feature))


@router.post('/molecules/atom-mapping')
def atom_mapping(body: AtomMappingInput):
    return run(lambda: service.atom_mapping(body.molfile, body.smiles))

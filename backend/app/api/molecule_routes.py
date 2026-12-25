import os

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.api.errors import run
from app.application.use_cases import MoleculeUseCases
from app.infrastructure.postgres_repository import PostgresMoleculeRepository
from app.infrastructure.pubchem_names import PubChemNameLookup
from app.infrastructure.rdkit_chemistry import RdkitChemistry


router = APIRouter()
service = MoleculeUseCases(RdkitChemistry(), PostgresMoleculeRepository() if os.getenv('DATABASE_URL') else None,
                           PubChemNameLookup())


class SmilesInput(BaseModel):
    smiles: str = Field(min_length=1, max_length=2000)


class HighlightInput(BaseModel):
    molfile: str = Field(min_length=1, max_length=200_000)
    feature: str


class AtomMappingInput(BaseModel):
    molfile: str = Field(min_length=1, max_length=200_000)
    smiles: str = Field(min_length=1, max_length=2000)


class MoleculeInput(SmilesInput):
    name: str = Field(min_length=1, max_length=120)
    ket: str = Field(min_length=1, max_length=1_000_000)


@router.post('/molecules/properties')
def properties(body: SmilesInput):
    return run(lambda: service.properties(body.smiles))


@router.post('/molecules/iupac-name')
def iupac_name(body: SmilesInput):
    return run(lambda: service.iupac_name(body.smiles))


@router.post('/molecules/highlight')
def highlight(body: HighlightInput):
    return run(lambda: service.highlight(body.molfile, body.feature))


@router.post('/molecules/atom-mapping')
def atom_mapping(body: AtomMappingInput):
    return run(lambda: service.atom_mapping(body.molfile, body.smiles))


@router.post('/molecules', status_code=201)
def save(body: MoleculeInput):
    return run(lambda: service.save(body.name, body.smiles, body.ket))


@router.get('/molecules')
def list_molecules():
    return run(service.list)

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.api.errors import run
from app.application.use_cases import MoleculeUseCases
from app.infrastructure.pubchem_names import PubChemNameLookup
from app.infrastructure.rdkit_chemistry import RdkitChemistry
from app.infrastructure.organic_geometry import OrganicGeometry


router = APIRouter()
service = MoleculeUseCases(RdkitChemistry(), PubChemNameLookup(), OrganicGeometry())


class SmilesInput(BaseModel):
    smiles: str = Field(min_length=1, max_length=2000)


@router.post('/molecules/geometry-eligibility')
def geometry_eligibility(body: SmilesInput):
    return run(lambda: service.geometry_eligibility(body.smiles))


@router.post('/molecules/geometry-3d')
def geometry_3d(body: SmilesInput):
    return run(lambda: service.geometry_3d(body.smiles))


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
def iupac_name(body: SmilesInput):
    return run(lambda: service.iupac_name(body.smiles))


@router.post('/molecules/highlight')
def highlight(body: HighlightInput):
    return run(lambda: service.highlight(body.molfile, body.feature))


@router.post('/molecules/atom-mapping')
def atom_mapping(body: AtomMappingInput):
    return run(lambda: service.atom_mapping(body.molfile, body.smiles))

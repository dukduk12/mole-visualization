import os
from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field
from app.application.use_cases import MoleculeUseCases
from app.infrastructure.postgres_repository import PostgresMoleculeRepository
from app.infrastructure.rdkit_chemistry import InvalidStructure, RdkitChemistry
from app.infrastructure.pubchem_names import PubChemNameLookup
from app.infrastructure.xtb_quantum import XtbQuantumCalculator
from app.infrastructure.inorganic_structure import analyze_structure

router = APIRouter(prefix='/api')
service = MoleculeUseCases(RdkitChemistry(), PostgresMoleculeRepository() if os.getenv('DATABASE_URL') else None,
                           PubChemNameLookup(), XtbQuantumCalculator())


class SmilesInput(BaseModel):
    smiles: str = Field(min_length=1, max_length=2000)


class QuantumInput(SmilesInput):
    unpaired_electrons: int = Field(default=0, ge=0, le=4)


class SmirksInput(BaseModel):
    smirks: str = Field(min_length=1, max_length=4000)


class ApplyReactionInput(BaseModel):
    reactants: str = Field(min_length=1, max_length=2000)
    smirks: str | None = Field(default=None, max_length=4000)


class HighlightInput(BaseModel):
    molfile: str = Field(min_length=1, max_length=200_000)
    feature: str


class MolfileInput(BaseModel):
    molfile: str = Field(min_length=1, max_length=200_000)


class XyzInput(BaseModel):
    xyz: str = Field(min_length=1, max_length=50_000)


class InorganicStructureInput(BaseModel):
    content: str = Field(min_length=1, max_length=200_000)
    format: str
    donor_overrides: dict[str, list[int]] | None = None


class AtomMappingInput(MolfileInput):
    smiles: str = Field(min_length=1, max_length=2000)


class MoleculeInput(SmilesInput):
    name: str = Field(min_length=1, max_length=120)
    ket: str = Field(min_length=1, max_length=1_000_000)


def run(action):
    try:
        return action()
    except InvalidStructure as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get('/health')
def health():
    return {'status': 'ok'}


@router.post('/molecules/properties')
def properties(body: SmilesInput):
    return run(lambda: service.properties(body.smiles))


@router.post('/molecules/coordination-geometry')
def coordination_geometry(body: XyzInput):
    return run(lambda: service.coordination_geometry(body.xyz))


@router.post('/molecules/inorganic-structure')
def inorganic_structure(body: InorganicStructureInput):
    try:
        return analyze_structure(body.content, body.format.lower(), body.donor_overrides)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.post('/molecules/iupac-name')
def iupac_name(body: SmilesInput):
    return run(lambda: service.iupac_name(body.smiles))


@router.post('/molecules/quantum')
def quantum(body: QuantumInput):
    return run(lambda: service.quantum(body.smiles, body.unpaired_electrons))


@router.post('/molecules/highlight')
def highlight(body: HighlightInput):
    return run(lambda: service.highlight(body.molfile, body.feature))


@router.post('/molecules/atom-mapping')
def atom_mapping(body: AtomMappingInput):
    return run(lambda: service.atom_mapping(body.molfile, body.smiles))


@router.post('/reactions/validate')
def validate_reaction(body: SmirksInput):
    return run(lambda: service.validate_reaction(body.smirks))


@router.post('/reactions/preview')
def preview_reaction(body: SmirksInput):
    return run(lambda: service.preview_reaction(body.smirks))


@router.post('/reactions/apply')
def apply_reaction(body: ApplyReactionInput):
    return run(lambda: service.apply_reaction(body.reactants, body.smirks))


@router.post('/reactions/similar')
def similar_reactions(body: SmirksInput):
    return run(lambda: service.similar_reactions(body.smirks))


@router.get('/reactions/map-data')
def reaction_map_data():
    return run(service.reaction_map_data)


@router.get('/reactions/map')
def reaction_map():
    svg = run(service.reaction_map)
    # Revalidate every time: the map changes whenever the rules do.
    return Response(content=svg, media_type='image/svg+xml',
                    headers={'Cache-Control': 'no-cache',
                             'Content-Disposition': 'inline; filename="mole-studio-reaction-map.svg"'})


@router.get('/reactions/{rule_id}/image')
def reaction_image(rule_id: str):
    try:
        svg = run(lambda: service.reaction_image(rule_id))
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return Response(content=svg, media_type='image/svg+xml',
                    headers={'Cache-Control': 'public, max-age=3600'})


@router.get('/reactions/concepts')
def concepts():
    return run(service.concepts)


@router.get('/reactions/library')
def reaction_library():
    return run(service.reaction_library)


@router.post('/molecules', status_code=201)
def save(body: MoleculeInput):
    return run(lambda: service.save(body.name, body.smiles, body.ket))


@router.get('/molecules')
def list_molecules():
    return run(service.list)

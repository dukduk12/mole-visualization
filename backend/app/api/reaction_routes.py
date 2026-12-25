from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field

from app.api.errors import run
from app.application.reaction_use_cases import ReactionUseCases
from app.infrastructure.rdkit_reactions import RdkitReactions


router = APIRouter()
service = ReactionUseCases(RdkitReactions())


class SmirksInput(BaseModel):
    smirks: str = Field(min_length=1, max_length=4000)


class ApplyReactionInput(BaseModel):
    reactants: str = Field(min_length=1, max_length=2000)
    smirks: str | None = Field(default=None, max_length=4000)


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

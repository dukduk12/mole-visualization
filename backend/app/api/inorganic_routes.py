from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.api.errors import run
from app.application.inorganic_use_cases import InorganicUseCases
from app.infrastructure.coordination_geometry import coordination_geometry
from app.infrastructure.inorganic_structure import analyze_structure


router = APIRouter()
service = InorganicUseCases(coordination_geometry, analyze_structure)


class XyzInput(BaseModel):
    xyz: str = Field(min_length=1, max_length=50_000)


class InorganicStructureInput(BaseModel):
    content: str = Field(min_length=1, max_length=200_000)
    format: str
    donor_overrides: dict[str, list[int]] | None = None


@router.post('/molecules/coordination-geometry')
def geometry(body: XyzInput):
    return run(lambda: service.coordination_geometry(body.xyz))


@router.post('/molecules/inorganic-structure')
def structure(body: InorganicStructureInput):
    return run(lambda: service.analyze_structure(body.content, body.format, body.donor_overrides))

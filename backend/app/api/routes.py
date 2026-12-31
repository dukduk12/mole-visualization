from fastapi import APIRouter
from app.api.notices import license_file

from app.api.inorganic_routes import router as inorganic_router
from app.api.molecule_routes import router as molecule_router
from app.api.reaction_routes import router as reaction_router


router = APIRouter(prefix='/api')
router.include_router(molecule_router)
router.include_router(inorganic_router)
router.include_router(reaction_router)


@router.get('/health')
def health():
    return {'status': 'ok'}


router.add_api_route('/licenses', license_file, methods=['GET'], include_in_schema=False)

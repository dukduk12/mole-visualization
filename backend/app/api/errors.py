from fastapi import HTTPException

from app.domain.errors import InvalidStructure


def run(action):
    try:
        return action()
    except (InvalidStructure, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

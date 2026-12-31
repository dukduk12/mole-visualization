from contextlib import contextmanager

from fastapi import HTTPException

from app.domain.errors import InvalidStructure


@contextmanager
def translate_errors():
    try:
        yield
    except (InvalidStructure, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def run(action):
    with translate_errors():
        return action()

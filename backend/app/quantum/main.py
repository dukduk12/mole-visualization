from fastapi import FastAPI

from app.quantum.api import router


app = FastAPI(title='Mole Studio Quantum API')
app.include_router(router)

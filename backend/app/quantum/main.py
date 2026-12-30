from fastapi import FastAPI

from app.api.rate_limits import ApiRateLimits
from app.quantum.api import router


app = FastAPI(title='Mole Studio Quantum API')
app.add_middleware(ApiRateLimits)
app.include_router(router)

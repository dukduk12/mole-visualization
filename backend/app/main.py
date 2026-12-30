from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.rate_limits import ApiRateLimits
from app.api.routes import router

app = FastAPI(title='Mole Studio API')
app.add_middleware(ApiRateLimits)
app.add_middleware(CORSMiddleware, allow_origins=['http://localhost:5173'], allow_methods=['*'], allow_headers=['*'])
app.include_router(router)

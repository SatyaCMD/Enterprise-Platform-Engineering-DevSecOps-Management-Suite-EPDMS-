import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.config import settings
from backend.app.database import engine, Base, SessionLocal
from backend.app.seed import seed_db

# Import routers
from backend.app.routers import auth, catalog, devsecops, k8s, incidents, finops, aiops, security, observability, marketplace, sre, enterprise, websocket

# Initialize Database Schema
Base.metadata.create_all(bind=engine)

# Seed Database
db = SessionLocal()
try:
    seed_db(db)
finally:
    db.close()

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Enterprise Platform Engineering & DevSecOps Management Suite (EPDMS) - Control Plane Core API Gateway Service.",
    version="1.0.0"
)

@app.on_event("startup")
async def startup_event():
    import asyncio
    from backend.app.background.worker import start_background_workers
    asyncio.create_task(start_background_workers())

# CORS Rules
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(catalog.router, prefix=settings.API_V1_STR)
app.include_router(devsecops.router, prefix=settings.API_V1_STR)
app.include_router(k8s.router, prefix=settings.API_V1_STR)
app.include_router(incidents.router, prefix=settings.API_V1_STR)
app.include_router(finops.router, prefix=settings.API_V1_STR)
app.include_router(aiops.router, prefix=settings.API_V1_STR)
app.include_router(security.router, prefix=settings.API_V1_STR)
app.include_router(observability.router, prefix=settings.API_V1_STR)
app.include_router(marketplace.router, prefix=settings.API_V1_STR)
app.include_router(sre.router, prefix=settings.API_V1_STR)
app.include_router(enterprise.router, prefix=settings.API_V1_STR)
app.include_router(websocket.router, prefix=settings.API_V1_STR)

@app.get("/")
def read_root():
    return {
        "status": "online",
        "service": "EPDMS Control Plane API Gateway",
        "docs_url": "/docs",
        "api_prefix": settings.API_V1_STR
    }

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "gateway": "up",
        "auth_service": "up",
        "catalog_service": "up",
        "devsecops_service": "up",
        "kubernetes_service": "up",
        "finops_service": "up",
        "aiops_service": "up"
    }

if __name__ == "__main__":
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=8000, reload=True)

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from backend.app.database import get_db
from backend.app.schemas import CatalogServiceCreate, CatalogServiceResponse
from backend.app.routers.auth import get_current_user
from backend.app.models import User
from backend.app.services.catalog_service import CatalogServiceLayer

router = APIRouter(prefix="/catalog", tags=["Service Catalog"])

@router.get("/services", response_model=List[CatalogServiceResponse])
def get_services(db: Session = Depends(get_db)):
    return CatalogServiceLayer.list_services(db)

@router.get("/services/{service_id}", response_model=CatalogServiceResponse)
def get_service(service_id: int, db: Session = Depends(get_db)):
    svc = CatalogServiceLayer.get_service_details(db, service_id)
    if not svc:
        raise HTTPException(status_code=404, detail="Service not found")
    return svc

@router.post("/services", response_model=CatalogServiceResponse, status_code=status.HTTP_201_CREATED)
def create_service(
    service_in: CatalogServiceCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    svc = CatalogServiceLayer.create_and_bootstrap_service(db, service_in)
    if not svc:
        raise HTTPException(status_code=400, detail="Service with this name already exists")
    return svc

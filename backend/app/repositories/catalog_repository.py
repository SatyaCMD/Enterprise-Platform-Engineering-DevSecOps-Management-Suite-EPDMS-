from sqlalchemy.orm import Session
from typing import List, Optional
from backend.app.models import CatalogService, PipelineRun

class CatalogRepository:
    @staticmethod
    def get_all(db: Session) -> List[CatalogService]:
        return db.query(CatalogService).all()

    @staticmethod
    def get_by_id(db: Session, service_id: int) -> Optional[CatalogService]:
        return db.query(CatalogService).filter(CatalogService.id == service_id).first()

    @staticmethod
    def get_by_name(db: Session, name: str) -> Optional[CatalogService]:
        return db.query(CatalogService).filter(CatalogService.name == name).first()

    @staticmethod
    def create(db: Session, service: CatalogService, pipeline: PipelineRun) -> CatalogService:
        db.add(service)
        db.add(pipeline)
        db.commit()
        db.refresh(service)
        return service

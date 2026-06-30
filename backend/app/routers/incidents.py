import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional

from backend.app.database import get_db
from backend.app.models import Incident, CatalogService
from backend.app.schemas import IncidentCreate, IncidentResponse, IncidentUpdate
from backend.app.routers.auth import get_current_user
from backend.app.services.ml_models import aiops_engine
from backend.app.models import User

router = APIRouter(prefix="/incidents", tags=["Incident Management"])

@router.get("", response_model=List[IncidentResponse])
def get_incidents(db: Session = Depends(get_db)):
    return db.query(Incident).order_by(Incident.created_at.desc()).all()

@router.post("", response_model=IncidentResponse, status_code=status.HTTP_201_CREATED)
def create_incident(
    incident_in: IncidentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Auto-classify root cause on incident creation
    classification = aiops_engine.recommend_remediation(incident_in.title)
    
    new_inc = Incident(
        title=incident_in.title,
        description=incident_in.description,
        severity=incident_in.severity,
        service_name=incident_in.service_name,
        status="Open",
        assigned_to="Unassigned",
        root_cause=classification["predicted_root_cause"]
    )
    db.add(new_inc)
    
    # Update service status in catalog
    svc = db.query(CatalogService).filter(CatalogService.name == incident_in.service_name).first()
    if svc:
        if incident_in.severity == "Critical":
            svc.status = "Failing"
        else:
            svc.status = "Warning"
            
    db.commit()
    db.refresh(new_inc)
    return new_inc

@router.get("/{incident_id}", response_model=IncidentResponse)
def get_incident(incident_id: int, db: Session = Depends(get_db)):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    return inc

@router.put("/{incident_id}", response_model=IncidentResponse)
def update_incident(
    incident_id: int,
    incident_up: IncidentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    if incident_up.status is not None:
        inc.status = incident_up.status
        if incident_up.status == "Resolved":
            inc.resolved_at = datetime.datetime.utcnow()
            
            # Check if all incidents for this service are resolved, if so set service status back to Healthy
            remaining = db.query(Incident).filter(
                Incident.service_name == inc.service_name,
                Incident.status != "Resolved",
                Incident.id != incident_id
            ).count()
            if remaining == 0:
                svc = db.query(CatalogService).filter(CatalogService.name == inc.service_name).first()
                if svc:
                    svc.status = "Healthy"
                    
    if incident_up.assigned_to is not None:
        inc.assigned_to = incident_up.assigned_to
    if incident_up.root_cause is not None:
        inc.root_cause = incident_up.root_cause
    if incident_up.postmortem_report is not None:
        inc.postmortem_report = incident_up.postmortem_report

    db.commit()
    db.refresh(inc)
    return inc

@router.get("/{incident_id}/ai-remediation")
def get_ai_remediation(incident_id: int, db: Session = Depends(get_db)):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    # Invoke ML model from AIOps Engine
    prediction = aiops_engine.recommend_remediation(inc.title)
    return {
        "incident_id": inc.id,
        "title": inc.title,
        "predicted_root_cause": prediction["predicted_root_cause"],
        "confidence": prediction["confidence"],
        "remediation_steps": prediction["remediation_steps"]
    }

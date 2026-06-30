from fastapi import APIRouter, Depends, BackgroundTasks, status, HTTPException
from sqlalchemy.orm import Session
from typing import List
import json
import time

from backend.app.database import get_db
from backend.app.models import ChaosExperiment, CatalogService, AuditLog
from backend.app.schemas import ChaosExperimentResponse, ChaosExperimentCreate

router = APIRouter(prefix="/sre", tags=["SRE & Chaos Engineering Controller"])

def run_chaos_timer(experiment_id: int, service_name: str, db_session_factory):
    # Simulate a running chaos experiment (e.g. inject CPU spike / pod crash)
    # The target service status is compromised while the experiment runs,
    # and then the automated remediation recovers the service health.
    db = db_session_factory()
    try:
        time.sleep(10) # chaos runs for 10 seconds in mock simulation
        
        exp = db.query(ChaosExperiment).filter(ChaosExperiment.id == experiment_id).first()
        if not exp:
            return
            
        exp.status = "Completed"
        
        # SRE Automated Remediation recovers the service health
        svc = db.query(CatalogService).filter(CatalogService.name == service_name).first()
        if svc:
            svc.status = "Healthy"
            
        # Audit Log of automated recovery
        audit = AuditLog(
            actor="SRE Autopilot",
            action="Chaos Auto-Remediation",
            service_name=service_name,
            details=f"SRE watchdog auto-remediated chaos experiment '{exp.experiment_name}' on '{service_name}'. Promoted replica set health."
        )
        db.add(audit)
        db.commit()
    except Exception as e:
        db.rollback()
    finally:
        db.close()

@router.get("/chaos", response_model=List[ChaosExperimentResponse])
def get_chaos_experiments(db: Session = Depends(get_db)):
    return db.query(ChaosExperiment).order_by(ChaosExperiment.created_at.desc()).all()

@router.post("/chaos/inject", response_model=ChaosExperimentResponse, status_code=status.HTTP_201_CREATED)
def inject_chaos(
    experiment: ChaosExperimentCreate, 
    background_tasks: BackgroundTasks, 
    db: Session = Depends(get_db)
):
    svc = db.query(CatalogService).filter(CatalogService.name == experiment.target_service).first()
    if not svc:
        raise HTTPException(status_code=404, detail="Target service not found in catalog")
        
    # Compromise target service health
    svc.status = "Failing" if "Kill" in experiment.experiment_name or "Strangle" in experiment.experiment_name else "Warning"
    
    blast = experiment.blast_radius_json or json.dumps({
        "cpu_utilization_spike": "+25%",
        "http_latency_ms": "12ms -> 850ms",
        "active_connections": "94 -> 45",
        "verdict": "Active Chaos Injection"
    })
    
    db_exp = ChaosExperiment(
        experiment_name=experiment.experiment_name,
        status="Running",
        target_service=experiment.target_service,
        blast_radius_json=blast
    )
    db.add(db_exp)
    
    # Audit log
    audit = AuditLog(
        actor="sre",
        action="Chaos Injected",
        service_name=experiment.target_service,
        details=f"Injected chaos experiment '{experiment.experiment_name}' targeting service '{experiment.target_service}'."
    )
    db.add(audit)
    db.commit()
    db.refresh(db_exp)
    
    # Launch recovery timer task
    from backend.app.database import SessionLocal
    background_tasks.add_task(run_chaos_timer, db_exp.id, experiment.target_service, SessionLocal)
    
    return db_exp

@router.get("/runbooks/{service_name}")
def get_service_runbook(service_name: str):
    # Simulated SRE emergency recovery runbooks
    runbooks = {
        "payment-service": {
            "title": "Mitigate payment-service Latency & Connection Outages",
            "steps": [
                "1. Verify active connection count on Postgres db pools.",
                "2. scale target deployment replicas using kubectl scale deployment/payment-service --replicas=5.",
                "3. If database pool is saturated, flush idle connections using SRE auto-cleanup script.",
                "4. Check for active log anomalies pointing to OOM heap errors, increase Java heap sizes if required."
            ]
        },
        "auth-service": {
            "title": "Restore auth-service LDAP Sync Timeouts",
            "steps": [
                "1. Perform healthcheck diagnostics on the backing LDAP Directory controller.",
                "2. Route token checks to fallback JWT validator cache using the 'bypass_ldap' feature flag.",
                "3. Initiate signature secret rotation inside HashiCorp Vault drawer if cryptographic mismatch is logged."
            ]
        }
    }
    return runbooks.get(service_name, {
        "title": f"Standard Incident Runbook for {service_name}",
        "steps": [
            "1. Inspect active container crash logs inside namespace using standard Loki dashboards.",
            "2. Trigger a rollout restart of the microservice deployment: kubectl rollout restart deployment/...",
            "3. If deployment fails, trigger a GitOps rollback to the last successful release tag."
        ]
    })

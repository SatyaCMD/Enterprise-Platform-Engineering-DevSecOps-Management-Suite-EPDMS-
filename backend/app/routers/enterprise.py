from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
import datetime

from backend.app.database import get_db
from backend.app.models import AuditLog, FeatureFlag, Incident
from backend.app.schemas import AuditLogResponse, FeatureFlagResponse, FeatureFlagCreate

router = APIRouter(prefix="/enterprise", tags=["Enterprise Compliance & Governance"])

# Audit Logs
@router.get("/audit-logs", response_model=List[AuditLogResponse])
def get_audit_logs(db: Session = Depends(get_db)):
    return db.query(AuditLog).order_by(AuditLog.timestamp.desc()).all()

# Feature Flags
@router.get("/feature-flags", response_model=List[FeatureFlagResponse])
def get_feature_flags(db: Session = Depends(get_db)):
    return db.query(FeatureFlag).all()

@router.put("/feature-flags/{flag_id}", response_model=FeatureFlagResponse)
def toggle_feature_flag(flag_id: int, flag_in: FeatureFlagCreate, db: Session = Depends(get_db)):
    flag = db.query(FeatureFlag).filter(FeatureFlag.id == flag_id).first()
    if not flag:
        raise HTTPException(status_code=404, detail="Feature flag not found")
        
    old_state = flag.is_enabled
    flag.is_enabled = flag_in.is_enabled
    flag.description = flag_in.description
    
    # Audit log
    audit = AuditLog(
        actor="admin",
        action="Feature Flag Toggled",
        details=f"Toggled Feature Flag '{flag.name}' from {old_state} to {flag.is_enabled}."
    )
    db.add(audit)
    db.commit()
    db.refresh(flag)
    return flag

# Notification Center Drawer
@router.get("/notifications")
def get_notifications(db: Session = Depends(get_db)):
    # Pull recent active incidents and audit activities as notification events
    incidents = db.query(Incident).filter(Incident.status != "Resolved").limit(3).all()
    recent_logs = db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(3).all()
    
    notifications = []
    for inc in incidents:
        notifications.append({
            "id": f"notif-inc-{inc.id}",
            "type": "Incident",
            "severity": inc.severity,
            "title": inc.title,
            "timestamp": inc.created_at.isoformat(),
            "details": inc.description
        })
        
    for log in recent_logs:
        notifications.append({
            "id": f"notif-log-{log.id}",
            "type": "Audit",
            "severity": "Low",
            "title": log.action,
            "timestamp": log.timestamp.isoformat(),
            "details": log.details
        })
        
    # Sort notifications by timestamp
    notifications.sort(key=lambda x: x["timestamp"], reverse=True)
    return notifications

# Disaster Recovery (DR) & Multi-Region Status
@router.get("/dr-status")
def get_disaster_recovery_status():
    return {
        "sync_health": "Healthy",
        "primary_region": "us-east-1 (N. Virginia)",
        "secondary_region": "us-west-2 (Oregon)",
        "replication_mode": "Asynchronous (Aurora Global Database)",
        "replication_lag_ms": 14,
        "last_failover_drill": (datetime.datetime.utcnow() - datetime.timedelta(days=14)).strftime("%Y-%m-%d"),
        "failover_readiness": "100% Ready",
        "rpo_seconds": 1.2,
        "rto_minutes": 5.0,
        "backup_retention_days": 35,
        "snapshot_status": {
            "last_successful_backup": datetime.datetime.utcnow().strftime("%Y-%m-%d %H:00:00 UTC"),
            "schedule": "Daily Snapshot + Continuous Transaction Logs",
            "storage_class": "S3 Glacier Instant Retrieval"
        }
    }

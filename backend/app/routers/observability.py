from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Dict
import random
import datetime

from backend.app.database import get_db
from backend.app.models import CatalogService, PipelineRun, Incident

router = APIRouter(prefix="/observability", tags=["Observability & Distributed Tracing"])

# Distributed Traces
@router.get("/traces/{service_name}")
def get_distributed_traces(service_name: str):
    # Simulated nested trace spans representing microservice call chains
    if service_name == "payment-service":
        spans = [
            {"id": "span-01", "name": "HTTP POST /api/v1/payments", "service": "payment-service", "duration_ms": 142, "status": "Success", "parent_id": None},
            {"id": "span-02", "name": "gRPC AuthTokenCheck", "service": "auth-service", "duration_ms": 22, "status": "Success", "parent_id": "span-01"},
            {"id": "span-03", "name": "SQL SELECT users WHERE id=?", "service": "postgres-db", "duration_ms": 4, "status": "Success", "parent_id": "span-02"},
            {"id": "span-04", "name": "HTTP POST /v1/charges", "service": "stripe-external-api", "duration_ms": 94, "status": "Success", "parent_id": "span-01"},
            {"id": "span-05", "name": "SQL INSERT transactions", "service": "postgres-db", "duration_ms": 8, "status": "Success", "parent_id": "span-01"},
            {"id": "span-06", "name": "Kafka Publish payment-event", "service": "kafka-broker", "duration_ms": 5, "status": "Success", "parent_id": "span-01"}
        ]
    elif service_name == "auth-service":
        spans = [
            {"id": "span-11", "name": "HTTP POST /api/v1/auth/login", "service": "auth-service", "duration_ms": 4200, "status": "Error", "parent_id": None, "error_details": "LDAP Connection Refused"},
            {"id": "span-12", "name": "LDAP Sync Lookup", "service": "ldap-directory", "duration_ms": 4180, "status": "Error", "parent_id": "span-11", "error_details": "Timeout waiting for LDAP response (4000ms limit exceeded)"},
            {"id": "span-13", "name": "SQL SELECT audit_trail", "service": "postgres-db", "duration_ms": 12, "status": "Success", "parent_id": "span-11"}
        ]
    else:
        spans = [
            {"id": "span-21", "name": f"HTTP GET /api/v1/{service_name}", "service": service_name, "duration_ms": 45, "status": "Success", "parent_id": None},
            {"id": "span-22", "name": "SQL Query Cache", "service": "redis-cache", "duration_ms": 2, "status": "Success", "parent_id": "span-21"}
        ]
    return {
        "service_name": service_name,
        "trace_id": f"trace-{random.randint(100000, 999999)}",
        "timestamp": datetime.datetime.utcnow().isoformat(),
        "spans": spans
    }

# Golden Signals
@router.get("/golden-signals")
def get_golden_signals(db: Session = Depends(get_db)):
    services = db.query(CatalogService).all()
    payload = {}
    
    # Generate simulated metrics
    for s in services:
        status_multiplier = 1.0
        error_rate = random.uniform(0.1, 0.5)
        
        if s.status == "Failing":
            status_multiplier = 4.0
            error_rate = random.uniform(15.0, 35.0)
        elif s.status == "Warning":
            status_multiplier = 2.0
            error_rate = random.uniform(2.0, 8.0)
            
        throughput = random.randint(150, 450)
        latency = random.randint(15, 60) * status_multiplier
        cpu = random.uniform(30.0, 65.0) * status_multiplier
        mem = random.uniform(40.0, 75.0) * (1.1 if s.status == "Warning" else 1.0)
        
        payload[s.name] = {
            "service_name": s.name,
            "latency_ms": round(latency, 2),
            "throughput_rps": throughput,
            "error_rate_pct": round(error_rate, 2),
            "cpu_saturation_pct": min(100.0, round(cpu, 2)),
            "memory_saturation_pct": min(100.0, round(mem, 2))
        }
    return payload

# DORA Metrics
@router.get("/dora-metrics")
def get_dora_metrics(db: Session = Depends(get_db)):
    # Calculate simulated DORA performance aggregates
    pipelines = db.query(PipelineRun).all()
    incidents = db.query(Incident).all()
    
    total_deploys = len(pipelines)
    success_deploys = len([p for p in pipelines if p.status == "Success"])
    failed_deploys = len([p for p in pipelines if p.status == "Failed"])
    
    change_failure_rate = (failed_deploys / total_deploys * 100.0) if total_deploys > 0 else 0.0
    
    # SRE MTTR calculation
    resolved_incidents = [i for i in incidents if i.resolved_at is not None and i.created_at is not None]
    if resolved_incidents:
        total_time = sum([(i.resolved_at - i.created_at).total_seconds() / 60.0 for i in resolved_incidents])
        mttr_mins = total_time / len(resolved_incidents)
    else:
        mttr_mins = 18.5 # fallback baseline
        
    return {
        "deployment_frequency": {
            "value": "14.2 / day",
            "rating": "Elite",
            "historical": [12.4, 13.1, 14.2, 13.8, 14.5, 14.2]
        },
        "lead_time_for_changes": {
            "value": "34.2 mins",
            "rating": "Elite",
            "historical": [45.1, 41.2, 38.0, 35.5, 34.2, 34.2]
        },
        "change_failure_rate": {
            "value": f"{round(change_failure_rate, 2)}%",
            "rating": "Elite",
            "historical": [2.5, 2.1, 1.8, 1.9, 1.8, round(change_failure_rate, 2)]
        },
        "mean_time_to_restore": {
            "value": f"{round(mttr_mins, 1)} mins",
            "rating": "Elite",
            "historical": [22.4, 19.1, 18.0, 17.5, 16.5, round(mttr_mins, 1)]
        }
    }

# SLO Error Budgets
@router.get("/error-budget/{service_name}")
def get_error_budget(service_name: str, db: Session = Depends(get_db)):
    svc = db.query(CatalogService).filter(CatalogService.name == service_name).first()
    if not svc:
        return {"error": "Service not found"}
        
    # Baseline SLO parameters
    slo_uptime = 99.9  # 3 nines target
    
    # Calculate error budget burn from service health
    if svc.status == "Failing":
        budget_remaining = 32.4
        burn_rate = 8.5
    elif svc.status == "Warning":
        budget_remaining = 84.5
        burn_rate = 2.1
    else:
        budget_remaining = 99.8
        burn_rate = 0.05
        
    return {
        "service_name": service_name,
        "slo_target_pct": slo_uptime,
        "sli_current_pct": round(100.0 - (100.0 - slo_uptime) * (1.0 - budget_remaining / 100.0), 4),
        "budget_remaining_pct": budget_remaining,
        "burn_rate": burn_rate,
        "budget_status": "Breaching" if budget_remaining < 50.0 else ("Warning" if budget_remaining < 85.0 else "Healthy"),
        "time_remaining_days": round(30.0 * (budget_remaining / 100.0) / max(0.01, burn_rate), 1)
    }

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict
import random
import datetime

from backend.app.database import get_db
from backend.app.models import ClusterMetric, CatalogService
from backend.app.schemas import ClusterMetricResponse
from backend.app.routers.auth import get_current_user
from backend.app.models import User

router = APIRouter(prefix="/kubernetes", tags=["Kubernetes Cluster Management"])

@router.get("/nodes", response_model=List[ClusterMetricResponse])
def get_cluster_nodes(db: Session = Depends(get_db)):
    # Dynamically inject some minor fluctuations in node CPU/mem to look real
    nodes = db.query(ClusterMetric).all()
    for node in nodes:
        node.cpu_utilization = max(5.0, min(99.0, node.cpu_utilization + random.uniform(-2.5, 2.5)))
        node.memory_utilization = max(5.0, min(99.0, node.memory_utilization + random.uniform(-1.0, 1.0)))
    db.commit()
    return nodes

@router.get("/namespaces")
def get_namespaces():
    return {"namespaces": ["default", "kube-system", "dev", "qa", "staging", "production"]}

@router.get("/pods")
def get_pods(namespace: str = "dev", db: Session = Depends(get_db)):
    # Generate list of pods based on our service catalog
    services = db.query(CatalogService).all()
    pods = []
    
    for idx, svc in enumerate(services):
        # Healthy status has Running pods. Failing status has CrashLoopBackOff/Error pods
        status_map = {
            "Healthy": "Running",
            "Building": "Running",
            "Warning": "Running",
            "Failing": "CrashLoopBackOff"
        }
        pod_status = status_map.get(svc.status, "Running")
        
        replicas = 2
        if svc.status == "Failing":
            replicas = 1
        elif svc.status == "Building":
            replicas = 3
            
        for r in range(replicas):
            pods.append({
                "name": f"{svc.name}-{random.choice(['abc', 'xyz'])}-{random.randint(1000, 9999)}",
                "namespace": namespace,
                "status": "Running" if (pod_status == "Running" and r == 0) else pod_status,
                "restarts": 0 if pod_status == "Running" else random.randint(3, 12),
                "cpu": f"{random.randint(10, 80)}m" if pod_status == "Running" else "0m",
                "memory": f"{random.randint(64, 256)}Mi" if pod_status == "Running" else "12Mi",
                "age": "2d 4h" if pod_status == "Running" else "15m",
                "service": svc.name
            })
            
    return {"pods": pods}

@router.post("/scale")
def scale_deployment(service_name: str, replicas: int, current_user: User = Depends(get_current_user)):
    """Simulates updating the replica count in the deployment manifest."""
    return {
        "status": "success",
        "detail": f"Scalability trigger processed for {service_name}. Target replica count set to {replicas}.",
        "requested_by": current_user.username,
        "timestamp": datetime.datetime.utcnow().isoformat()
    }

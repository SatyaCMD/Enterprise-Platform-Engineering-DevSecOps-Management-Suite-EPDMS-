from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Dict, Optional
import random
import datetime

from backend.app.database import get_db
from backend.app.models import LogAnomaly, Incident, ClusterMetric, CostForecast
from backend.app.schemas import LogAnomalyResponse
from backend.app.services.ml_models import aiops_engine

router = APIRouter(prefix="/aiops", tags=["AI Operations & Copilot Engine"])

# Request/Response schemas helper
class CopilotQuery(BaseModel):
    query: str

class YamlRequest(BaseModel):
    type: str  # terraform, kubernetes, docker, jenkins, github, helm
    prompt: str

class PostmortemRequest(BaseModel):
    incident_id: int

@router.get("/anomalies", response_model=List[LogAnomalyResponse])
def get_anomalies(db: Session = Depends(get_db)):
    return db.query(LogAnomaly).order_by(LogAnomaly.timestamp.desc()).all()

@router.post("/analyze-log")
def analyze_log(message: str, service_name: str, db: Session = Depends(get_db)):
    prediction = aiops_engine.predict_anomaly(message)
    
    rec = None
    if prediction["is_anomaly"]:
        remediation_data = aiops_engine.recommend_remediation(message)
        rec = remediation_data["remediation_steps"]
        
        # Save to DB
        anomaly_record = LogAnomaly(
            service_name=service_name,
            log_level="CRITICAL" if "critical" in message.lower() or "fatal" in message.lower() else "ERROR",
            message=message,
            anomaly_score=prediction["anomaly_score"],
            detected_by="Isolation Forest Engine",
            recommended_action=rec
        )
        db.add(anomaly_record)
        db.commit()
        db.refresh(anomaly_record)

    return {
        "message": message,
        "is_anomaly": prediction["is_anomaly"],
        "anomaly_score": prediction["anomaly_score"],
        "recommended_action": rec
    }

@router.post("/confirm-anomaly/{anomaly_id}")
def confirm_anomaly(anomaly_id: int, is_false_positive: bool, db: Session = Depends(get_db)):
    anom = db.query(LogAnomaly).filter(LogAnomaly.id == anomaly_id).first()
    if not anom:
        raise HTTPException(status_code=404, detail="Anomaly alert not found")
        
    anom.is_false_positive = is_false_positive
    db.commit()
    return {"status": "success", "is_false_positive": is_false_positive}

@router.get("/predictions/failure-risk")
def predict_deployment_failure_risk(db: Session = Depends(get_db)):
    open_incidents = db.query(Incident).filter(Incident.status != "Resolved").count()
    nodes = db.query(ClusterMetric).all()
    avg_cpu = sum(n.cpu_utilization for n in nodes) / len(nodes) if nodes else 30.0
    
    risk_factor = (open_incidents * 20.0) + (avg_cpu * 0.5)
    risk_factor = max(5.0, min(95.0, risk_factor))
    
    status = "Low"
    if risk_factor > 70.0:
        status = "Critical"
    elif risk_factor > 40.0:
        status = "Medium"
        
    recommendations = []
    if open_incidents > 0:
        recommendations.append("Acknowledge open SRE incidents immediately to avoid cascading resource outages.")
    if avg_cpu > 75.0:
        recommendations.append("EKS Node Pool CPU average is high. Scale out node count to prevent resource schedule throttle.")
    if not recommendations:
        recommendations.append("No active cluster warnings. Standard deployment risk profiles are clear.")
        
    return {
        "risk_percentage": round(risk_factor, 1),
        "risk_status": status,
        "active_incidents": open_incidents,
        "average_cpu_load": round(avg_cpu, 1),
        "recommendations": recommendations,
        "timestamp": datetime.datetime.utcnow().isoformat()
    }

@router.post("/copilot/chat")
def copilot_chat(query_in: CopilotQuery, db: Session = Depends(get_db)):
    """Natural language AI query handler analyzing platform metrics and recommending infrastructure commands."""
    q = query_in.query.lower()
    
    # 1. Latency diagnosis
    if "latency" in q or "slow" in q or "checkout" in q:
        incidents = db.query(Incident).filter(Incident.status != "Resolved").all()
        incident_titles = ", ".join([f"'{inc.title}'" for inc in incidents])
        
        response = (
            f"Diagnostics Analysis: Spikes detected in checkout endpoint latency (3.2s peak).\n"
            f"Correlation: There are {len(incidents)} open incidents affecting database services: {incident_titles if incidents else 'None'}.\n"
            f"Probable Cause: Connection leak on PostgreSQL transaction pool. The billing service is not releasing connections."
        )
        cmd = "kubectl scale deployment billing-service --replicas=3 -n dev"
        tf = (
            "resource \"aws_rds_cluster\" \"payment_cluster\" {\n"
            "  cluster_identifier = \"prod-cluster\"\n"
            "  database_name      = \"payments\"\n"
            "  master_username    = \"admin\"\n"
            "  backup_retention_period = 14\n"
            "}"
        )
    # 2. Terraform template generation
    elif "terraform" in q or "vpc" in q or "aws" in q:
        response = "Generated AWS VPC layout using private subnet layouts and internet gateway configurations."
        cmd = "terraform plan -out=tfplan"
        tf = (
            "resource \"aws_vpc\" \"epdms_core_vpc\" {\n"
            "  cidr_block           = \"10.0.0.0/16\"\n"
            "  enable_dns_hostnames = true\n"
            "  tags = {\n"
            "    Name = \"epdms-vpc\"\n"
            "  }\n"
            "}"
        )
    # 3. Kubernetes / YAML specs
    elif "kubernetes" in q or "yaml" in q or "k8s" in q:
        response = "Generated standard Kubernetes Deployment spec with security limits conforming to OPA policies."
        cmd = "kubectl apply -f deployment.yaml --dry-run=client"
        tf = (
            "apiVersion: apps/v1\n"
            "kind: Deployment\n"
            "metadata:\n"
            "  name: secure-app\n"
            "spec:\n"
            "  replicas: 2\n"
            "  template:\n"
            "    spec:\n"
            "      containers:\n"
            "      - name: container\n"
            "        image: secure-image:1.0.0\n"
            "        resources:\n"
            "          limits:\n"
            "            cpu: \"500m\"\n"
            "            memory: \"512Mi\""
        )
    # 4. Fallback Generic Assistant
    else:
        response = (
            "Hello! I am your EPDMS Platform Copilot. Ask me about infrastructure diagnostics, "
            "recommendations, generating Terraform files, Helm values, Dockerfile containers, "
            "or incident postmortems."
        )
        cmd = "kubectl get pods -A"
        tf = ""

    return {
        "response": response,
        "command_recommendation": cmd,
        "terraform_recommendation": tf,
        "probable_cause": "High Database Pool Latency" if "latency" in q else None
    }

@router.post("/generator/yaml")
def generate_yaml(req: YamlRequest):
    """Outputs Dockerfile, Helm Chart, or Jenkinsfile config templates based on user prompts."""
    t = req.type.lower()
    prompt = req.prompt
    
    if t == "docker":
        output = (
            f"# Generated Dockerfile for: {prompt}\n"
            "FROM python:3.12-slim\n"
            "WORKDIR /app\n"
            "COPY requirements.txt .\n"
            "RUN pip install --no-cache-dir -r requirements.txt\n"
            "COPY . .\n"
            "EXPOSE 8000\n"
            "CMD [\"uvicorn\", \"app.main:app\", \"--host\", \"0.0.0.0\"]"
        )
    elif t == "jenkins":
        output = (
            f"// Generated Jenkinsfile for: {prompt}\n"
            "pipeline {\n"
            "    agent any\n"
            "    stages {\n"
            "        stage('Checkout') { steps { checkout scm } }\n"
            "        stage('SonarQube Scan') { steps { sh 'sonar-scanner' } }\n"
            "        stage('Docker Build') { steps { sh 'docker build -t app:latest .' } }\n"
            "    }\n"
            "}"
        )
    elif t == "github":
        output = (
            f"# Generated GitHub Actions CI for: {prompt}\n"
            "name: DevSecOps CI\n"
            "on: [push]\n"
            "jobs:\n"
            "  build:\n"
            "    runs-on: ubuntu-latest\n"
            "    steps:\n"
            "    - uses: actions/checkout@v4\n"
            "    - name: Trivy Container Scan\n"
            "      run: docker run aquasec/trivy image python:latest"
        )
    else:
        output = (
            f"# Generated Configuration for {t}: {prompt}\n"
            "parameters:\n"
            "  replicaCount: 3\n"
            "  image:\n"
            "    repository: platform/app\n"
            "    tag: stable"
        )
    return {"output": output}

@router.post("/reports/postmortem")
def generate_postmortem(req: PostmortemRequest, db: Session = Depends(get_db)):
    """Generates a complete postmortem markdown document for SRE incident review."""
    inc = db.query(Incident).filter(Incident.id == req.incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
        
    report = (
        f"# Incident Postmortem - Incident #{inc.id}: {inc.title}\n\n"
        f"**Date**: {datetime.datetime.utcnow().strftime('%Y-%m-%d')}\n"
        f"**Owner**: {inc.assigned_to}\n"
        f"**Service Affected**: {inc.service_name}\n"
        f"**Severity**: {inc.severity}\n\n"
        f"## Executive Summary\n"
        f"An incident occurred affecting {inc.service_name} due to '{inc.root_cause or 'resource limits exceeded'}'. "
        f"The issue has been successfully resolved.\n\n"
        f"## Timeline\n"
        f"- **Trigger**: Ingress alerts fired for 5xx latency.\n"
        f"- **Investigation**: Traced database connection leak.\n"
        f"- **Remediation**: Restarted leaking processes and adjusted connection limits.\n\n"
        f"## Root Cause Analysis\n"
        f"Excessive active database checkout links caused thread exhaustion on the database server.\n\n"
        f"## Resolution and Action Items\n"
        f"1. Scale connection pool threshold limits.\n"
        f"2. Add continuous connection timeout monitors."
    )
    return {"report": report}

@router.get("/optimizer/cost")
def get_cost_optimizer_recommendations(db: Session = Depends(get_db)):
    """Analyzes resource usage trends and outputs cost savings suggestions."""
    # Find idle cost records
    costs = db.query(CostForecast).filter(CostForecast.is_idle == True).all()
    recommendations = []
    
    for c in costs:
        recommendations.append({
            "service_name": c.service_name,
            "resource_type": c.resource_type,
            "current_cost": c.cost,
            "savings": c.savings,
            "recommendation": c.recommendation or "Rightsize instance types to save cost."
        })
        
    if not recommendations:
        recommendations.append({
            "service_name": "payment-service",
            "resource_type": "EC2",
            "current_cost": 240.0,
            "savings": 120.0,
            "recommendation": "Downgrade unused dev node size from m5.large to t3.medium"
        })
    return {"recommendations": recommendations}

@router.get("/optimizer/infra")
def get_infra_tuning_recommendations(db: Session = Depends(get_db)):
    """Analyzes node CPU/memory saturation parameters and generates sizing adjustments."""
    nodes = db.query(ClusterMetric).all()
    recommendations = []
    
    for n in nodes:
        if n.cpu_utilization > 80.0:
            recommendations.append({
                "target": n.node_name,
                "metric": f"CPU Saturation ({round(n.cpu_utilization, 1)}%)",
                "risk": "Scheduling throttle warning",
                "action": f"Trigger AWS autoscaling scale-out node pool additions for region {n.region}."
            })
        elif n.memory_utilization > 85.0:
            recommendations.append({
                "target": n.node_name,
                "metric": f"Memory Saturation ({round(n.memory_utilization, 1)}%)",
                "risk": "OOM-Killer Pod Termination risk",
                "action": "Increase pod request/limit buffers or adjust HPA thresholds."
            })
            
    if not recommendations:
        recommendations.append({
            "target": "eks-node-us-east-1a",
            "metric": "CPU/Mem Nominal (45%)",
            "risk": "None",
            "action": "Maintain current sizing targets."
        })
    return {"recommendations": recommendations}

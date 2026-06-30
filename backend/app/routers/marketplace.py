from fastapi import APIRouter, Depends, BackgroundTasks, status
from sqlalchemy.orm import Session
from typing import List
import json
import time
import datetime

from backend.app.database import get_db
from backend.app.models import WorkflowRun, AuditLog
from backend.app.schemas import WorkflowRunResponse

router = APIRouter(prefix="/marketplace", tags=["Self-Service Platform Marketplace"])

def run_provisioning_steps(workflow_id: int, resource_name: str, db_session_factory):
    from backend.app.websocket.manager import ws_manager
    # Simulate step-by-step infrastructure provisioning lifecycle
    steps = ["GitOps Spec Generated", "Terraform VPC Allocating", "Resource Bootstrapping", "Security Rules Applied", "Istio Virtual Service Injected", "Completed"]
    details = {
        "resource_name": resource_name,
        "current_step": steps[0],
        "progress_pct": 10,
        "logs": ["Starting environment workspace setup..."]
    }
    
    def emit_ws_workflow(run_obj):
        ws_manager.broadcast_sync("workflow", {
            "id": run_obj.id,
            "workflow_name": run_obj.workflow_name,
            "status": run_obj.status,
            "created_at": run_obj.created_at.isoformat() if run_obj.created_at else None,
            "details": details
        })

    # We open a separate session to update background job details safely
    db = db_session_factory()
    try:
        run = db.query(WorkflowRun).filter(WorkflowRun.id == workflow_id).first()
        if not run:
            return
            
        emit_ws_workflow(run)

        for i, step in enumerate(steps[:-1]):
            time.sleep(3) # simulate delay
            details["current_step"] = step
            details["progress_pct"] = int((i + 1) / len(steps) * 100)
            details["logs"].append(f"INFO - Step '{step}' executed successfully.")
            run.run_details_json = json.dumps(details)
            db.commit()
            emit_ws_workflow(run)
            
        # Final complete
        time.sleep(2)
        run.status = "Completed"
        details["current_step"] = steps[-1]
        details["progress_pct"] = 100
        details["logs"].append(f"SUCCESS - Provisioning complete. DNS endpoint resolved.")
        details["connection_endpoint"] = f"{resource_name}.internal.cluster.local"
        run.run_details_json = json.dumps(details)
        db.commit()
        emit_ws_workflow(run)

        # Notify success
        ws_manager.broadcast_sync("notification", {
            "id": f"notif-workflow-{run.id}",
            "type": "Scaling Event",
            "severity": "Info",
            "title": "Infrastructure Provisioned",
            "timestamp": datetime.datetime.utcnow().isoformat(),
            "details": f"Self-service resource '{resource_name}' provisioned successfully."
        })

    except Exception as e:
        run = db.query(WorkflowRun).filter(WorkflowRun.id == workflow_id).first()
        if run:
            run.status = "Failed"
            details["logs"].append(f"ERROR - Provisioning failed: {str(e)}")
            run.run_details_json = json.dumps(details)
            db.commit()
            emit_ws_workflow(run)
            
            # Notify error
            ws_manager.broadcast_sync("notification", {
                "id": f"notif-workflow-fail-{run.id}",
                "type": "Incident Created",
                "severity": "High",
                "title": "Infrastructure Provisioning Failed",
                "timestamp": datetime.datetime.utcnow().isoformat(),
                "details": f"Failed to provision resource '{resource_name}': {str(e)}"
            })
    finally:
        db.close()

@router.get("/workflows", response_model=List[WorkflowRunResponse])
def get_workflows(db: Session = Depends(get_db)):
    return db.query(WorkflowRun).order_by(WorkflowRun.created_at.desc()).all()

@router.post("/workflows/db", response_model=WorkflowRunResponse, status_code=status.HTTP_201_CREATED)
def provision_database(
    name: str, 
    engine: str, 
    env: str, 
    tenant: str,
    background_tasks: BackgroundTasks, 
    db: Session = Depends(get_db)
):
    details = {
        "resource_name": name,
        "engine": engine,
        "env": env,
        "tenant": tenant,
        "current_step": "Initializing",
        "progress_pct": 0,
        "logs": ["Received database scaffolding request. Queue scheduled."]
    }
    
    run = WorkflowRun(
        workflow_name=f"Self-Service Database Provisioning ({engine})",
        status="Running",
        run_details_json=json.dumps(details)
    )
    db.add(run)
    
    # Audit log
    audit = AuditLog(
        actor="developer",
        action="DB Scaffolding Requested",
        service_name=name,
        details=f"Scaffolded self-service {engine} Database instance '{name}' in env '{env}'."
    )
    db.add(audit)
    db.commit()
    db.refresh(run)
    
    # Run async background task
    from backend.app.database import SessionLocal
    background_tasks.add_task(run_provisioning_steps, run.id, name, SessionLocal)
    
    return run

@router.post("/workflows/cache", response_model=WorkflowRunResponse, status_code=status.HTTP_201_CREATED)
def provision_cache(
    name: str, 
    env: str, 
    tenant: str,
    background_tasks: BackgroundTasks, 
    db: Session = Depends(get_db)
):
    details = {
        "resource_name": name,
        "engine": "Redis Enterprise Cluster",
        "env": env,
        "tenant": tenant,
        "current_step": "Initializing",
        "progress_pct": 0,
        "logs": ["Received Redis scaffolding request. Queue scheduled."]
    }
    
    run = WorkflowRun(
        workflow_name="Self-Service Redis Cache Provisioning",
        status="Running",
        run_details_json=json.dumps(details)
    )
    db.add(run)
    
    audit = AuditLog(
        actor="developer",
        action="Cache Scaffolding Requested",
        service_name=name,
        details=f"Scaffolded self-service Redis Cache cluster '{name}' in env '{env}'."
    )
    db.add(audit)
    db.commit()
    db.refresh(run)
    
    from backend.app.database import SessionLocal
    background_tasks.add_task(run_provisioning_steps, run.id, name, SessionLocal)
    
    return run

@router.post("/workflows/broker", response_model=WorkflowRunResponse, status_code=status.HTTP_201_CREATED)
def provision_broker(
    name: str, 
    partitions: int, 
    env: str, 
    tenant: str,
    background_tasks: BackgroundTasks, 
    db: Session = Depends(get_db)
):
    details = {
        "resource_name": name,
        "engine": "Apache Kafka Topic",
        "env": env,
        "partitions": partitions,
        "tenant": tenant,
        "current_step": "Initializing",
        "progress_pct": 0,
        "logs": ["Received Kafka Topic scaffolding request. Queue scheduled."]
    }
    
    run = WorkflowRun(
        workflow_name="Self-Service Kafka Topic Provisioning",
        status="Running",
        run_details_json=json.dumps(details)
    )
    db.add(run)
    
    audit = AuditLog(
        actor="developer",
        action="Broker Scaffolding Requested",
        service_name=name,
        details=f"Scaffolded self-service Kafka topic '{name}' with {partitions} partitions in env '{env}'."
    )
    db.add(audit)
    db.commit()
    db.refresh(run)
    
    from backend.app.database import SessionLocal
    background_tasks.add_task(run_provisioning_steps, run.id, name, SessionLocal)
    
    return run

from backend.app.models import PluginConfig
from backend.app.schemas import PluginConfigResponse, PluginConfigUpdate

@router.get("/plugins", response_model=List[PluginConfigResponse])
def get_plugins(db: Session = Depends(get_db)):
    """Fetches list of available system plugins, auto-seeding if empty."""
    existing = db.query(PluginConfig).first()
    if not existing:
        plugins = [
            PluginConfig(category="CI/CD", name="GitHub Integrator", version="2.4.1", is_installed=True, is_enabled=True, config_json='{"repo_sync_interval": 30}', health_status="Healthy", documentation="Sync EPDMS templates and retrieve Git repository events automatically."),
            PluginConfig(category="Security", name="SonarQube Code Scan", version="1.8.0", is_installed=True, is_enabled=True, config_json='{"quality_gate": "PASSED"}', health_status="Healthy", documentation="Statics analysis and quality gates scanner configuration."),
            PluginConfig(category="Notification", name="Slack Alerts Gateway", version="3.1.0", is_installed=False, is_enabled=False, config_json='{"webhook_url": ""}', health_status="Healthy", documentation="Route critical SRE alerts and pipeline log notifications directly to Slack."),
            PluginConfig(category="Monitoring", name="Prometheus Engine", version="2.45.0", is_installed=True, is_enabled=True, config_json='{"scrape_interval": 15}', health_status="Healthy", documentation="Poll Golden Signals metrics and cluster utilization parameters."),
            PluginConfig(category="Cloud", name="AWS Workspace Link", version="1.12.0", is_installed=True, is_enabled=True, config_json='{"region": "us-east-1"}', health_status="Healthy", documentation="Manage Elastic Kubernetes Services (EKS) and RDS node scaling pools.")
        ]
        for p in plugins:
            db.add(p)
        db.commit()
    
    return db.query(PluginConfig).all()

@router.put("/plugins/{plugin_id}", response_model=PluginConfigResponse)
def update_plugin(plugin_id: int, plugin_in: PluginConfigUpdate, db: Session = Depends(get_db)):
    """Configures plugin attributes and enabling status."""
    plugin = db.query(PluginConfig).filter(PluginConfig.id == plugin_id).first()
    if not plugin:
        raise HTTPException(status_code=404, detail="Plugin configuration not found")
        
    if plugin_in.is_installed is not None:
        plugin.is_installed = plugin_in.is_installed
    if plugin_in.is_enabled is not None:
        plugin.is_enabled = plugin_in.is_enabled
    if plugin_in.config_json is not None:
        plugin.config_json = plugin_in.config_json
    if plugin_in.health_status is not None:
        plugin.health_status = plugin_in.health_status
        
    audit = AuditLog(
        actor="admin",
        action="Plugin Configured",
        details=f"Updated plugin status: '{plugin.name}' (Enabled: {plugin.is_enabled}, Installed: {plugin.is_installed})"
    )
    db.add(audit)
    db.commit()
    db.refresh(plugin)
    return plugin

import time
import json
import random
import datetime
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, status
from sqlalchemy.orm import Session
from typing import List, Dict

from backend.app.database import get_db
from backend.app.models import PipelineRun, CatalogService
from backend.app.schemas import PipelineRunResponse
from backend.app.routers.auth import get_current_user
from backend.app.models import User

router = APIRouter(prefix="/devsecops", tags=["DevSecOps Pipelines"])

# Helper to run pipeline simulation in background
def simulate_pipeline_run(pipeline_id: int, db_session_maker):
    from backend.app.websocket.manager import ws_manager
    db: Session = db_session_maker()
    try:
        pipeline = db.query(PipelineRun).filter(PipelineRun.id == pipeline_id).first()
        if not pipeline:
            return

        pipeline.status = "Running"
        steps = {
            "checkout": "Running",
            "sonar_scan": "Pending",
            "trivy_scan": "Pending",
            "unit_tests": "Pending",
            "docker_build": "Pending",
            "kubernetes_deploy": "Pending"
        }
        pipeline.steps_json = json.dumps(steps)
        db.commit()

        def emit_update(step_name=None, logs_list=None):
            ws_manager.broadcast_sync("pipeline", {
                "id": pipeline.id,
                "service_name": pipeline.service_name,
                "branch": pipeline.branch,
                "commit_hash": pipeline.commit_hash,
                "status": pipeline.status,
                "steps": steps,
                "finished_at": pipeline.finished_at
            })
            if step_name and logs_list:
                ws_manager.broadcast_sync("pipeline_logs", {
                    "pipeline_id": pipeline.id,
                    "step": step_name,
                    "logs": logs_list
                })

        emit_update("checkout", [
            f"Checking out repository https://github.internal/epdms/{pipeline.service_name} on branch {pipeline.branch}",
            f"Using git credentials: vault-git-token-key-id",
            f"Fetch HEAD at commit {pipeline.commit_hash}"
        ])

        # Step 1: Checkout (2s)
        time.sleep(2)
        steps["checkout"] = "Success"
        steps["sonar_scan"] = "Running"
        pipeline.steps_json = json.dumps(steps)
        db.commit()
        emit_update("checkout", ["Checkout completed. Workspace verified."])

        # Step 2: Sonar Scan (3s)
        emit_update("sonar_scan", [
            f"SonarQube scanner execution launched",
            f"INFO: Analyzing code syntax for {pipeline.service_name}"
        ])
        time.sleep(3)
        if pipeline.triggered_by == "Failed Test Trigger":
            steps["sonar_scan"] = "Failed"
            pipeline.status = "Failed"
            pipeline.steps_json = json.dumps(steps)
            db.commit()
            emit_update("sonar_scan", ["INFO: Quality Gate result: FAILED (Code Coverage: 54.2% < 80%)"])
            return
            
        steps["sonar_scan"] = "Success"
        steps["trivy_scan"] = "Running"
        pipeline.steps_json = json.dumps(steps)
        db.commit()
        emit_update("sonar_scan", [
            "INFO: Quality Gate result: PASSED",
            "INFO: Code Coverage: 92.4% (Threshold: 80%)"
        ])

        # Step 3: Trivy Scan (3s)
        emit_update("trivy_scan", [
            f"Trivy scanner active (database updated: 2026-06-26)",
            f"Scanning base container: python:3.12-slim"
        ])
        time.sleep(3)
        steps["trivy_scan"] = "Success"
        steps["unit_tests"] = "Running"
        pipeline.steps_json = json.dumps(steps)
        db.commit()
        emit_update("trivy_scan", [
            "Critical: 0, High: 2, Medium: 14, Low: 42",
            "Image compliance status: VERIFIED"
        ])

        # Step 4: Unit Tests (3s)
        emit_update("unit_tests", [
            "Launching test runner inside docker-runtime environment",
            "pytest running on /app/tests"
        ])
        time.sleep(3)
        steps["unit_tests"] = "Success"
        steps["docker_build"] = "Running"
        pipeline.steps_json = json.dumps(steps)
        db.commit()
        emit_update("unit_tests", [
            "test_auth.py: test_jwt_generation ... PASSED",
            "test_catalog.py: test_service_bootstrapping ... PASSED",
            "=================== 2 passed in 1.45 seconds ==================="
        ])

        # Step 5: Docker Build (4s)
        emit_update("docker_build", [
            "Building Docker container image for architecture: amd64",
            "Sending build context to Docker daemon 42.4kB"
        ])
        time.sleep(4)
        steps["docker_build"] = "Success"
        steps["kubernetes_deploy"] = "Running"
        pipeline.steps_json = json.dumps(steps)
        db.commit()
        emit_update("docker_build", [
            f"Successfully built container epdms/{pipeline.service_name}:{pipeline.commit_hash}",
            f"Pushing image to AWS ECR: 12345678.dkr.ecr.us-east-1.amazonaws.com/epdms/{pipeline.service_name}:{pipeline.commit_hash}"
        ])

        # Step 6: Deploy (3s)
        emit_update("kubernetes_deploy", [
            "GitOps repository Sync triggered on ArgoCD agent",
            f"Updating target manifest for deployment/{pipeline.service_name} with tag {pipeline.commit_hash}"
        ])
        time.sleep(3)
        steps["kubernetes_deploy"] = "Success"
        pipeline.status = "Success"
        pipeline.steps_json = json.dumps(steps)
        pipeline.finished_at = datetime.datetime.utcnow()
        
        # Update service status to Healthy
        svc = db.query(CatalogService).filter(CatalogService.name == pipeline.service_name).first()
        if svc:
            svc.status = "Healthy"
            
        db.commit()
        emit_update("kubernetes_deploy", [
            "deployment.apps configured",
            "Sync status: InSync, Health: Healthy"
        ])
        
        # Dispatch incident alert if anything failed (simulated or real)
        ws_manager.broadcast_sync("notification", {
            "id": f"notif-pipeline-{pipeline.id}",
            "type": "Pipeline Finished",
            "severity": "Info",
            "title": f"Pipeline Run #{pipeline.id} Success",
            "timestamp": datetime.datetime.utcnow().isoformat(),
            "details": f"Service '{pipeline.service_name}' build/deploy pipeline has finished successfully."
        })
        
    except Exception as e:
        print(f"Error simulating pipeline: {e}")
    finally:
        db.close()

@router.get("/pipelines", response_model=List[PipelineRunResponse])
def get_pipelines(db: Session = Depends(get_db)):
    return db.query(PipelineRun).order_by(PipelineRun.created_at.desc()).all()

@router.get("/pipelines/{pipeline_id}", response_model=PipelineRunResponse)
def get_pipeline(pipeline_id: int, db: Session = Depends(get_db)):
    pipeline = db.query(PipelineRun).filter(PipelineRun.id == pipeline_id).first()
    if not pipeline:
        raise HTTPException(status_code=404, detail="Pipeline not found")
    return pipeline

@router.post("/trigger", response_model=PipelineRunResponse)
def trigger_pipeline(
    service_name: str,
    branch: str = "main",
    background_tasks: BackgroundTasks = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Create Pipeline run record
    commit_hash = "".join(random.choices("0123456789abcdef", k=8))
    
    new_run = PipelineRun(
        service_name=service_name,
        branch=branch,
        commit_hash=commit_hash,
        status="Pending",
        triggered_by=current_user.username,
        steps_json=json.dumps({
            "checkout": "Pending",
            "sonar_scan": "Pending",
            "trivy_scan": "Pending",
            "unit_tests": "Pending",
            "docker_build": "Pending",
            "kubernetes_deploy": "Pending"
        })
    )
    db.add(new_run)
    db.commit()
    db.refresh(new_run)

    # Update Catalog Service status
    svc = db.query(CatalogService).filter(CatalogService.name == service_name).first()
    if svc:
        svc.status = "Building"
        db.commit()

    # Pass session maker to thread
    from backend.app.database import SessionLocal
    background_tasks.add_task(simulate_pipeline_run, new_run.id, SessionLocal)

    return new_run

@router.post("/rollback/{service_name}", response_model=PipelineRunResponse)
def trigger_rollback(
    service_name: str,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Find last successful pipeline run
    last_success = db.query(PipelineRun)\
        .filter(PipelineRun.service_name == service_name, PipelineRun.status == "Success")\
        .order_by(PipelineRun.created_at.desc())\
        .first()

    commit_revert = last_success.commit_hash if last_success else "revert-00"
    
    new_run = PipelineRun(
        service_name=service_name,
        branch="main",
        commit_hash=f"{commit_revert}-revert",
        status="Pending",
        triggered_by=f"Rollback by {current_user.username}",
        steps_json=json.dumps({
            "checkout": "Pending",
            "sonar_scan": "Pending",
            "trivy_scan": "Pending",
            "unit_tests": "Pending",
            "docker_build": "Pending",
            "kubernetes_deploy": "Pending"
        })
    )
    db.add(new_run)
    db.commit()
    db.refresh(new_run)

    from backend.app.database import SessionLocal
    background_tasks.add_task(simulate_pipeline_run, new_run.id, SessionLocal)

    return new_run

@router.get("/logs/{pipeline_id}/{step}")
def get_pipeline_step_logs(pipeline_id: int, step: str, db: Session = Depends(get_db)):
    pipeline = db.query(PipelineRun).filter(PipelineRun.id == pipeline_id).first()
    if not pipeline:
        raise HTTPException(status_code=404, detail="Pipeline not found")

    # Generate log templates dynamically depending on step
    logs = {
        "checkout": [
            f"Checking out repository https://github.internal/epdms/{pipeline.service_name} on branch {pipeline.branch}",
            f"Using git credentials: vault-git-token-key-id",
            f"Fetch HEAD at commit {pipeline.commit_hash}",
            f"Successful checkout. Workspace ready."
        ],
        "sonar_scan": [
            f"SonarQube scanner execution launched",
            f"INFO: Analyzing code syntax for {pipeline.service_name}",
            f"INFO: Quality Gate result: PASSED",
            f"INFO: Major Code Smells: 0, Vulnerabilities: 0, Bugs: 0",
            f"INFO: Code Coverage: 92.4% (Threshold: 80%)",
            f"INFO: Analysis report successfully published to https://sonarqube.epdms.internal/report/{pipeline.commit_hash}"
        ],
        "trivy_scan": [
            f"Trivy scanner active (database updated: 2026-06-26)",
            f"Scanning base container: python:3.12-slim",
            f"Critical: 0, High: 2, Medium: 14, Low: 42",
            f"Validating compliance threshold (Max allowed Critical: 0, High: 5)",
            f"Image compliance status: VERIFIED",
            f"Security scan completed."
        ],
        "unit_tests": [
            f"Launching test runner inside docker-runtime environment",
            f"pytest running on /app/tests",
            f"test_auth.py: test_jwt_generation ... PASSED",
            f"test_catalog.py: test_service_bootstrapping ... PASSED",
            f"test_pipelines.py: test_pipeline_states ... PASSED",
            f"=================== 3 passed in 1.45 seconds ==================="
        ],
        "docker_build": [
            f"Building Docker container image for architecture: amd64",
            f"Sending build context to Docker daemon 42.4kB",
            f"Step 1/5 : FROM python:3.12-slim",
            f" ---> 8f2d5e31d45",
            f"Step 2/5 : WORKDIR /app",
            f" ---> Using cache",
            f"Step 3/5 : COPY requirements.txt .",
            f"Step 4/5 : RUN pip install -r requirements.txt",
            f" ---> Running in container b0da24151b",
            f"Successfully built container epdms/{pipeline.service_name}:{pipeline.commit_hash}",
            f"Pushing image to AWS ECR: 12345678.dkr.ecr.us-east-1.amazonaws.com/epdms/{pipeline.service_name}:{pipeline.commit_hash}",
            f"Pushed image successfully."
        ],
        "kubernetes_deploy": [
            f"GitOps repository Sync triggered on ArgoCD agent",
            f"Updating target manifest for deployment/{pipeline.service_name} with tag {pipeline.commit_hash}",
            f"Executing: kubectl apply -f k8s/deployment.yaml -n dev",
            f"deployment.apps/{pipeline.service_name} configured",
            f"service/{pipeline.service_name} configured",
            f"Waiting for deployment rollout to complete...",
            f"Deployment rollout status: 2/2 replicas ready (available 20s ago)",
            f"Sync status: InSync, Health: Healthy"
        ]
    }

    step_logs = logs.get(step, [f"No logs recorded for step: {step}"])
    return {"logs": step_logs}

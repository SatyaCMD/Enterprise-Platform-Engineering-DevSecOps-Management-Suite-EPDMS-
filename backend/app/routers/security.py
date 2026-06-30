from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
import json
import datetime

from backend.app.database import get_db
from backend.app.models import VaultSecret, OpaPolicy, SbomPackage, AuditLog
from backend.app.schemas import VaultSecretResponse, VaultSecretCreate, OpaPolicyResponse, OpaPolicyCreate, SbomPackageResponse

router = APIRouter(prefix="/security", tags=["Security & Compliance Orchestrator"])

# Vault Secrets
@router.get("/secrets", response_model=List[VaultSecretResponse])
def get_secrets(db: Session = Depends(get_db)):
    return db.query(VaultSecret).all()

@router.post("/secrets", response_model=VaultSecretResponse, status_code=status.HTTP_201_CREATED)
def create_secret(secret: VaultSecretCreate, db: Session = Depends(get_db)):
    db_secret = VaultSecret(
        name=secret.name,
        key_path=secret.key_path,
        secret_metadata=secret.secret_metadata or json.dumps({
            "key_version": 1,
            "last_rotated": datetime.datetime.utcnow().strftime("%Y-%m-%d"),
            "engine": "kv-v2",
            "status": "Active"
        })
    )
    db.add(db_secret)
    
    # Audit log
    audit = AuditLog(
        actor="admin",
        action="Vault Secret Created",
        details=f"Created Vault secret metadata entry: '{secret.name}' at path '{secret.key_path}'"
    )
    db.add(audit)
    
    db.commit()
    db.refresh(db_secret)
    return db_secret

@router.delete("/secrets/{secret_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_secret(secret_id: int, db: Session = Depends(get_db)):
    db_secret = db.query(VaultSecret).filter(VaultSecret.id == secret_id).first()
    if not db_secret:
        raise HTTPException(status_code=404, detail="Secret not found")
    
    # Audit log
    audit = AuditLog(
        actor="admin",
        action="Vault Secret Deleted",
        details=f"Deleted Vault secret metadata entry: '{db_secret.name}' at path '{db_secret.key_path}'"
    )
    db.add(audit)
    
    db.delete(db_secret)
    db.commit()
    return None

@router.post("/secrets/{secret_id}/rotate", response_model=VaultSecretResponse)
def rotate_secret(secret_id: int, db: Session = Depends(get_db)):
    db_secret = db.query(VaultSecret).filter(VaultSecret.id == secret_id).first()
    if not db_secret:
        raise HTTPException(status_code=404, detail="Secret not found")
        
    try:
        meta = json.loads(db_secret.secret_metadata)
    except Exception:
        meta = {}
        
    meta["key_version"] = meta.get("key_version", 1) + 1
    meta["last_rotated"] = datetime.datetime.utcnow().strftime("%Y-%m-%d")
    meta["status"] = "Active"
    db_secret.secret_metadata = json.dumps(meta)
    
    # Audit log
    audit = AuditLog(
        actor="admin",
        action="Vault Secret Rotated",
        service_name="auth-service",
        details=f"Rotated key secret '{db_secret.name}' inside HashiCorp Vault. New version: {meta['key_version']}."
    )
    db.add(audit)
    db.commit()
    db.refresh(db_secret)
    return db_secret

# OPA Policies
@router.get("/policies", response_model=List[OpaPolicyResponse])
def get_policies(db: Session = Depends(get_db)):
    return db.query(OpaPolicy).all()

@router.post("/policies", response_model=OpaPolicyResponse, status_code=status.HTTP_201_CREATED)
def create_policy(policy: OpaPolicyCreate, db: Session = Depends(get_db)):
    db_policy = OpaPolicy(
        name=policy.name,
        rego_code=policy.rego_code,
        description=policy.description,
        status=policy.status or "Compliant"
    )
    db.add(db_policy)
    
    # Audit log
    audit = AuditLog(
        actor="secops",
        action="OPA Policy Added",
        details=f"Configured new Open Policy Agent Rego compliance check: '{policy.name}'."
    )
    db.add(audit)
    
    db.commit()
    db.refresh(db_policy)
    return db_policy

# SBOM & Trivy Vulnerability Scans
@router.get("/sbom/{service_name}", response_model=List[SbomPackageResponse])
def get_service_sbom(service_name: str, db: Session = Depends(get_db)):
    return db.query(SbomPackage).filter(SbomPackage.service_name == service_name).all()

@router.get("/vulnerabilities")
def get_vulnerabilities_summary(db: Session = Depends(get_db)):
    # Aggregated Trivy vulnerability summary
    packages = db.query(SbomPackage).all()
    vuln_dict = {}
    for p in packages:
        if p.service_name not in vuln_dict:
            vuln_dict[p.service_name] = {
                "critical": 0,
                "high": 0,
                "medium": 0,
                "low": 0,
                "vulnerable_packages": []
            }
        
        if p.vulnerability_count > 0:
            vuln_dict[p.service_name]["vulnerable_packages"].append({
                "package": p.package_name,
                "version": p.version,
                "license": p.license,
                "vulns": p.vulnerability_count
            })
            
            # Simulated distribution of severity
            if p.vulnerability_count >= 3:
                vuln_dict[p.service_name]["critical"] += 1
                vuln_dict[p.service_name]["high"] += p.vulnerability_count - 1
            else:
                vuln_dict[p.service_name]["high"] += 1
                vuln_dict[p.service_name]["medium"] += p.vulnerability_count - 1
                
    # Flatten structure for response
    payload = []
    for svc, metrics in vuln_dict.items():
        total = metrics["critical"] + metrics["high"] + metrics["medium"] + metrics["low"]
        payload.append({
            "service_name": svc,
            "total_vulnerabilities": total,
            "critical": metrics["critical"],
            "high": metrics["high"],
            "medium": metrics["medium"],
            "low": metrics["low"],
            "packages": metrics["vulnerable_packages"]
        })
    return payload

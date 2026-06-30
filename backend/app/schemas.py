from pydantic import BaseModel, EmailStr
from typing import Optional, List, Dict, Any
from datetime import datetime

# Token Schemas
class Token(BaseModel):
    access_token: str
    refresh_token: Optional[str] = None
    token_type: str
    role: str
    username: str
    expires_in: Optional[int] = 3600

class TokenData(BaseModel):
    username: Optional[str] = None
    role: Optional[str] = None

# User Schemas
class UserBase(BaseModel):
    username: str
    email: EmailStr
    role: str
    department: str
    team: str

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    username: str
    password: str
    remember_me: Optional[bool] = False
    device_info: Optional[str] = "Web Browser"
    ip_address: Optional[str] = "127.0.0.1"

class UserResponse(UserBase):
    id: int
    is_mfa_enabled: bool
    created_at: datetime

    model_config = {"from_attributes": True}

# Catalog Service Schemas
class CatalogServiceBase(BaseModel):
    name: str
    description: Optional[str] = None
    owner_team: str
    tier: str
    language: str
    type: str

class CatalogServiceCreate(CatalogServiceBase):
    pass

class CatalogServiceResponse(CatalogServiceBase):
    id: int
    status: str
    repository_url: Optional[str] = None
    dockerfile_path: Optional[str] = None
    k8s_manifest_path: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}

# Pipeline Run Schemas
class PipelineRunBase(BaseModel):
    service_name: str
    branch: str
    commit_hash: str
    triggered_by: str

class PipelineRunResponse(PipelineRunBase):
    id: int
    status: str
    steps_json: Optional[str] = None
    created_at: datetime
    finished_at: Optional[datetime] = None

    model_config = {"from_attributes": True}

# Incident Schemas
class IncidentBase(BaseModel):
    title: str
    description: Optional[str] = None
    severity: str
    service_name: str
    status: str
    assigned_to: str

class IncidentCreate(BaseModel):
    title: str
    description: Optional[str] = None
    severity: str
    service_name: str

class IncidentUpdate(BaseModel):
    status: Optional[str] = None
    assigned_to: Optional[str] = None
    root_cause: Optional[str] = None
    postmortem_report: Optional[str] = None

class IncidentResponse(IncidentBase):
    id: int
    created_at: datetime
    resolved_at: Optional[datetime] = None
    root_cause: Optional[str] = None
    postmortem_report: Optional[str] = None

    model_config = {"from_attributes": True}

# Cluster Metrics Schemas
class ClusterMetricResponse(BaseModel):
    id: int
    node_name: str
    cpu_utilization: float
    memory_utilization: float
    pod_count: int
    status: str
    region: str
    instance_type: str
    updated_at: datetime

    model_config = {"from_attributes": True}

# Cost & FinOps Schemas
class CostForecastResponse(BaseModel):
    id: int
    date_str: str
    service_name: str
    resource_type: str
    cost: float
    forecast_cost: float
    is_idle: bool
    recommendation: Optional[str] = None
    savings: float

    model_config = {"from_attributes": True}

# AIOps & Log Anomaly Schemas
class LogAnomalyResponse(BaseModel):
    id: int
    timestamp: datetime
    service_name: str
    log_level: str
    message: str
    anomaly_score: float
    detected_by: str
    recommended_action: Optional[str] = None
    is_false_positive: bool
    model_config = {"from_attributes": True}

class OrganizationResponse(BaseModel):
    id: int
    name: str
    created_at: datetime
    model_config = {"from_attributes": True}

class TeamResponse(BaseModel):
    id: int
    name: str
    organization_id: int
    created_at: datetime
    model_config = {"from_attributes": True}

class ProjectResponse(BaseModel):
    id: int
    name: str
    team_id: int
    created_at: datetime
    model_config = {"from_attributes": True}

class VaultSecretCreate(BaseModel):
    name: str
    key_path: str
    secret_metadata: Optional[str] = None

class VaultSecretResponse(BaseModel):
    id: int
    name: str
    key_path: str
    secret_metadata: Optional[str] = None
    created_at: datetime
    model_config = {"from_attributes": True}

class OpaPolicyCreate(BaseModel):
    name: str
    rego_code: str
    description: Optional[str] = None
    status: Optional[str] = "Compliant"

class OpaPolicyResponse(BaseModel):
    id: int
    name: str
    rego_code: str
    description: Optional[str] = None
    status: str
    created_at: datetime
    model_config = {"from_attributes": True}

class SbomPackageResponse(BaseModel):
    id: int
    service_name: str
    package_name: str
    version: str
    license: str
    vulnerability_count: int
    created_at: datetime
    model_config = {"from_attributes": True}

class ChaosExperimentCreate(BaseModel):
    experiment_name: str
    target_service: str
    blast_radius_json: Optional[str] = None

class ChaosExperimentResponse(BaseModel):
    id: int
    experiment_name: str
    status: str
    target_service: str
    blast_radius_json: Optional[str] = None
    created_at: datetime
    model_config = {"from_attributes": True}

class AuditLogResponse(BaseModel):
    id: int
    timestamp: datetime
    actor: str
    action: str
    ip_address: str
    service_name: Optional[str] = None
    details: Optional[str] = None
    model_config = {"from_attributes": True}

class FeatureFlagCreate(BaseModel):
    name: str
    description: Optional[str] = None
    is_enabled: bool

class FeatureFlagResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    is_enabled: bool
    created_at: datetime
    model_config = {"from_attributes": True}

class WorkflowRunResponse(BaseModel):
    id: int
    workflow_name: str
    status: str
    run_details_json: Optional[str] = None
    created_at: datetime
    model_config = {"from_attributes": True}

# Token Refresh Schema
class TokenRefreshRequest(BaseModel):
    refresh_token: str

# MFA verification schemas
class MfaVerifyRequest(BaseModel):
    code: str
    username: str

# Login History Response
class LoginHistoryResponse(BaseModel):
    id: int
    username: str
    ip_address: str
    device_info: str
    status: str
    timestamp: datetime
    model_config = {"from_attributes": True}

# Session Response
class UserSessionResponse(BaseModel):
    id: int
    username: str
    session_token: str
    device_info: str
    ip_address: str
    is_active: bool
    remember_me: bool
    created_at: datetime
    expires_at: datetime
    model_config = {"from_attributes": True}

# Plugin Schema
class PluginConfigResponse(BaseModel):
    id: int
    category: str
    name: str
    version: str
    is_installed: bool
    is_enabled: bool
    config_json: str
    health_status: str
    documentation: Optional[str] = None
    model_config = {"from_attributes": True}

class PluginConfigUpdate(BaseModel):
    is_installed: Optional[bool] = None
    is_enabled: Optional[bool] = None
    config_json: Optional[str] = None
    health_status: Optional[str] = None

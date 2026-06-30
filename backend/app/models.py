import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Float, Text
from backend.app.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default="Developer")  # Super Admin, Platform Admin, DevOps Engineer, SRE Engineer, Developer, QA Engineer, Project Manager, Security Engineer, Viewer
    department = Column(String, default="Engineering")
    team = Column(String, default="Core Dev")
    is_mfa_enabled = Column(Boolean, default=False)
    mfa_secret = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    
    # Enterprise Auth Additions
    failed_login_attempts = Column(Integer, default=0)
    lockout_until = Column(DateTime, nullable=True)
    password_changed_at = Column(DateTime, default=datetime.datetime.utcnow)
    refresh_token = Column(String, nullable=True)

class CatalogService(Base):
    __tablename__ = "catalog_services"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    owner_team = Column(String, nullable=False)
    tier = Column(String, default="Tier 2")  # Tier 1 (Critical), Tier 2 (Standard), Tier 3 (Support)
    language = Column(String, default="Python")  # Python, TypeScript, Java, Go
    type = Column(String, default="Microservice")  # Microservice, Frontend, Library, Job
    status = Column(String, default="Healthy")  # Healthy, Building, Failing, Warning
    repository_url = Column(String, nullable=True)
    dockerfile_path = Column(String, nullable=True)
    k8s_manifest_path = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class PipelineRun(Base):
    __tablename__ = "pipeline_runs"

    id = Column(Integer, primary_key=True, index=True)
    service_name = Column(String, index=True, nullable=False)
    branch = Column(String, default="main")
    commit_hash = Column(String, nullable=False)
    status = Column(String, default="Pending")  # Pending, Running, Success, Failed
    triggered_by = Column(String, default="Git Push")
    steps_json = Column(Text, nullable=True)  # JSON string containing step details (SonarQube, Trivy, Unit Tests, Build, Deploy, etc.)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    finished_at = Column(DateTime, nullable=True)

class Incident(Base):
    __tablename__ = "incidents"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    severity = Column(String, default="Medium")  # Critical, High, Medium, Low
    status = Column(String, default="Open")  # Open, Investigating, Acknowledged, Resolved
    assigned_to = Column(String, default="Unassigned")
    service_name = Column(String, index=True, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    resolved_at = Column(DateTime, nullable=True)
    root_cause = Column(String, nullable=True)
    postmortem_report = Column(Text, nullable=True)

class ClusterMetric(Base):
    __tablename__ = "cluster_metrics"

    id = Column(Integer, primary_key=True, index=True)
    node_name = Column(String, unique=True, index=True, nullable=False)
    cpu_utilization = Column(Float, default=0.0)  # percentage
    memory_utilization = Column(Float, default=0.0)  # percentage
    pod_count = Column(Integer, default=0)
    status = Column(String, default="Ready")  # Ready, NotReady, SchedulingDisabled
    region = Column(String, default="us-east-1")
    instance_type = Column(String, default="m5.xlarge")
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

class CostForecast(Base):
    __tablename__ = "cost_forecasts"

    id = Column(Integer, primary_key=True, index=True)
    date_str = Column(String, nullable=False)  # YYYY-MM
    service_name = Column(String, nullable=False)
    resource_type = Column(String, nullable=False)  # EC2, EKS, RDS, S3, DataTransfer
    cost = Column(Float, default=0.0)
    forecast_cost = Column(Float, default=0.0)
    is_idle = Column(Boolean, default=False)
    recommendation = Column(String, nullable=True)
    savings = Column(Float, default=0.0)

class LogAnomaly(Base):
    __tablename__ = "log_anomalies"

    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    service_name = Column(String, index=True, nullable=False)
    log_level = Column(String, default="ERROR")
    message = Column(Text, nullable=False)
    anomaly_score = Column(Float, default=0.0)
    detected_by = Column(String, default="Isolation Forest Engine")
    recommended_action = Column(String, nullable=True)
    is_false_positive = Column(Boolean, default=False)

class Organization(Base):
    __tablename__ = "organizations"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class Team(Base):
    __tablename__ = "teams"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    organization_id = Column(Integer, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class Project(Base):
    __tablename__ = "projects"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    team_id = Column(Integer, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class VaultSecret(Base):
    __tablename__ = "vault_secrets"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    key_path = Column(String, nullable=False)
    secret_metadata = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class OpaPolicy(Base):
    __tablename__ = "opa_policies"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    rego_code = Column(Text, nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String, default="Compliant")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class SbomPackage(Base):
    __tablename__ = "sbom_packages"
    id = Column(Integer, primary_key=True, index=True)
    service_name = Column(String, index=True, nullable=False)
    package_name = Column(String, nullable=False)
    version = Column(String, nullable=False)
    license = Column(String, default="MIT")
    vulnerability_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class ChaosExperiment(Base):
    __tablename__ = "chaos_experiments"
    id = Column(Integer, primary_key=True, index=True)
    experiment_name = Column(String, nullable=False)
    status = Column(String, default="Running")
    target_service = Column(String, nullable=False)
    blast_radius_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, index=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    actor = Column(String, nullable=False)
    action = Column(String, nullable=False)
    ip_address = Column(String, default="127.0.0.1")
    service_name = Column(String, nullable=True)
    details = Column(Text, nullable=True)

class FeatureFlag(Base):
    __tablename__ = "feature_flags"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    is_enabled = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class WorkflowRun(Base):
    __tablename__ = "workflow_runs"
    id = Column(Integer, primary_key=True, index=True)
    workflow_name = Column(String, nullable=False)
    status = Column(String, default="Running")
    run_details_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class LoginHistory(Base):
    __tablename__ = "login_histories"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, index=True, nullable=False)
    ip_address = Column(String, nullable=False, default="127.0.0.1")
    device_info = Column(String, nullable=False)
    status = Column(String, nullable=False)  # Success, Failed, Locked Out
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

class UserSession(Base):
    __tablename__ = "user_sessions"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, index=True, nullable=False)
    session_token = Column(String, unique=True, index=True, nullable=False)
    device_info = Column(String, nullable=False)
    ip_address = Column(String, nullable=False, default="127.0.0.1")
    is_active = Column(Boolean, default=True)
    remember_me = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    expires_at = Column(DateTime, nullable=False)

class PluginConfig(Base):
    __tablename__ = "plugin_configs"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(String, nullable=False)
    name = Column(String, unique=True, index=True, nullable=False)
    version = Column(String, default="1.0.0")
    is_installed = Column(Boolean, default=False)
    is_enabled = Column(Boolean, default=False)
    config_json = Column(Text, default="{}")
    health_status = Column(String, default="Healthy")
    documentation = Column(Text, nullable=True)


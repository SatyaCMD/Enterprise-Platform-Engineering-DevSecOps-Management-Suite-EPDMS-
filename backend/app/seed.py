import datetime
from sqlalchemy.orm import Session
from backend.app.core.security import get_password_hash
from backend.app.models import (
    User, CatalogService, PipelineRun, Incident, ClusterMetric, CostForecast, LogAnomaly,
    Organization, Team, Project, VaultSecret, OpaPolicy, SbomPackage, ChaosExperiment,
    AuditLog, FeatureFlag, WorkflowRun
)

def seed_db(db: Session):
    # Check if database is already seeded
    if db.query(User).first() is not None:
        return

    print("Seeding EPDMS database...")

    # 1. Users
    users = [
        User(
            username="admin",
            email="platform-admin@epdms.internal",
            hashed_password=get_password_hash("admin123"),
            role="Platform Admin",
            department="Platform Engineering",
            team="Platform Core",
            is_mfa_enabled=True,
            mfa_secret="JBSWY3DPEHPK3PXP"
        ),
        User(
            username="sre",
            email="sre-lead@epdms.internal",
            hashed_password=get_password_hash("sre123"),
            role="SRE Engineer",
            department="Operations & SRE",
            team="SRE Observability",
            is_mfa_enabled=False
        ),
        User(
            username="developer",
            email="senior-dev@epdms.internal",
            hashed_password=get_password_hash("dev123"),
            role="Developer",
            department="Core Product",
            team="Transaction Eng",
            is_mfa_enabled=False
        ),
        User(
            username="secops",
            email="security-sec@epdms.internal",
            hashed_password=get_password_hash("sec123"),
            role="Security Engineer",
            department="Cyber Security",
            team="DevSecOps-Infra",
            is_mfa_enabled=False
        )
    ]
    for u in users:
        db.add(u)

    # 2. Service Catalog
    services = [
        CatalogService(
            name="payment-service",
            description="High-throughput transactional payment gateway microservice routing credit card charges and ACH transfers.",
            owner_team="Transaction Eng",
            tier="Tier 1",
            language="Java",
            type="Microservice",
            status="Healthy",
            repository_url="https://github.internal/epdms/payment-service",
            dockerfile_path="./Dockerfile",
            k8s_manifest_path="./k8s/deployment.yaml"
        ),
        CatalogService(
            name="auth-service",
            description="Enterprise authentication server validating JWT tokens, supporting multi-factor auth and LDAP active directory synchronization.",
            owner_team="Security Eng",
            tier="Tier 1",
            language="Python",
            type="Microservice",
            status="Healthy",
            repository_url="https://github.internal/epdms/auth-service",
            dockerfile_path="./Dockerfile",
            k8s_manifest_path="./k8s/deployment.yaml"
        ),
        CatalogService(
            name="billing-service",
            description="Subscription billing engine generating monthly statements, processing invoices, and running cron reconciliations.",
            owner_team="Transaction Eng",
            tier="Tier 2",
            language="Python",
            type="Microservice",
            status="Warning",
            repository_url="https://github.internal/epdms/billing-service",
            dockerfile_path="./Dockerfile",
            k8s_manifest_path="./k8s/deployment.yaml"
        ),
        CatalogService(
            name="analytics-dashboard",
            description="React frontend dashboard visualising platform engineering metrics, lead time, deployment frequency and cluster metrics.",
            owner_team="Platform Core",
            tier="Tier 3",
            language="TypeScript",
            type="Frontend",
            status="Healthy",
            repository_url="https://github.internal/epdms/analytics-dashboard",
            dockerfile_path="./docker/nginx.Dockerfile",
            k8s_manifest_path="./k8s/service.yaml"
        ),
        CatalogService(
            name="notification-worker",
            description="Event-driven message dispatch microservice parsing Kafka events to trigger SMS, Slack, and email notifications.",
            owner_team="Core Dev",
            tier="Tier 2",
            language="Go",
            type="Job",
            status="Failing",
            repository_url="https://github.internal/epdms/notification-worker",
            dockerfile_path="./Dockerfile",
            k8s_manifest_path="./k8s/cronjob.yaml"
        )
    ]
    for s in services:
        db.add(s)

    # 3. Pipeline Runs
    pipelines = [
        PipelineRun(
            service_name="payment-service",
            branch="main",
            commit_hash="8f3c1d9b",
            status="Success",
            triggered_by="Git Push",
            steps_json='{"checkout":"Success","sonar_scan":"Success","trivy_scan":"Success","unit_tests":"Success","docker_build":"Success","kubernetes_deploy":"Success"}',
            created_at=datetime.datetime.utcnow() - datetime.timedelta(hours=2),
            finished_at=datetime.datetime.utcnow() - datetime.timedelta(hours=1, minutes=45)
        ),
        PipelineRun(
            service_name="billing-service",
            branch="feature/invoicing",
            commit_hash="a1b2c3d4",
            status="Failed",
            triggered_by="Pull Request",
            steps_json='{"checkout":"Success","sonar_scan":"Success","trivy_scan":"Failed","unit_tests":"Success","docker_build":"Pending","kubernetes_deploy":"Pending"}',
            created_at=datetime.datetime.utcnow() - datetime.timedelta(hours=4),
            finished_at=datetime.datetime.utcnow() - datetime.timedelta(hours=3, minutes=50)
        ),
        PipelineRun(
            service_name="auth-service",
            branch="main",
            commit_hash="7e6d5c4b",
            status="Success",
            triggered_by="Git Push",
            steps_json='{"checkout":"Success","sonar_scan":"Success","trivy_scan":"Success","unit_tests":"Success","docker_build":"Success","kubernetes_deploy":"Success"}',
            created_at=datetime.datetime.utcnow() - datetime.timedelta(days=1),
            finished_at=datetime.datetime.utcnow() - datetime.timedelta(days=1, hours=23)
        )
    ]
    for p in pipelines:
        db.add(p)

    # 4. Incidents
    incidents = [
        Incident(
            title="PostgreSQL Database Connection Pool Exhausted",
            description="The transaction service reached its Max Database Connection Limit of 100. New connection requests are queuing up and returning 500 errors to users.",
            severity="Critical",
            status="Investigating",
            assigned_to="sre",
            service_name="payment-service",
            created_at=datetime.datetime.utcnow() - datetime.timedelta(minutes=45)
        ),
        Incident(
            title="High Response Latency on Authentication API",
            description="Average token validation latency spiked to 4.5 seconds due to a slow response from the simulated LDAP endpoint. SLO error budget is depleted by 12%.",
            severity="High",
            status="Open",
            assigned_to="Unassigned",
            service_name="auth-service",
            created_at=datetime.datetime.utcnow() - datetime.timedelta(hours=1)
        ),
        Incident(
            title="Trivy Scan Failed: Critical Security vulnerability",
            description="A Docker base image vulnerability (CVE-2024-12345) was detected in the billing service microservice pipeline, halting deployment to staging.",
            severity="Medium",
            status="Acknowledged",
            assigned_to="secops",
            service_name="billing-service",
            created_at=datetime.datetime.utcnow() - datetime.timedelta(hours=3)
        ),
        Incident(
            title="Kafka Message Offset Lag Spiked on notify-topic",
            description="The consumer group notification-worker is lagging behind by 150k messages due to a memory deadlock in notification-worker. Restarting pods failed to clear deadlock.",
            severity="High",
            status="Resolved",
            assigned_to="sre",
            service_name="notification-worker",
            created_at=datetime.datetime.utcnow() - datetime.timedelta(days=2),
            resolved_at=datetime.datetime.utcnow() - datetime.timedelta(days=1, hours=22),
            root_cause="OOM deadlock caused by large payload size in email trigger queue.",
            postmortem_report="## Root Cause\nThe worker node crashed due to memory exhaustion while reading single payloads larger than 50MB.\n\n## Action Items\n- Add max body size checks to notification endpoint.\n- Implement pagination for bulk user messaging."
        )
    ]
    for inc in incidents:
        db.add(inc)

    # 5. Kubernetes Cluster Metrics
    nodes = [
        ClusterMetric(
            node_name="eks-node-us-east-1a-01",
            cpu_utilization=64.2,
            memory_utilization=78.5,
            pod_count=24,
            status="Ready",
            region="us-east-1a",
            instance_type="m5.2xlarge"
        ),
        ClusterMetric(
            node_name="eks-node-us-east-1b-02",
            cpu_utilization=42.1,
            memory_utilization=51.9,
            pod_count=19,
            status="Ready",
            region="us-east-1b",
            instance_type="m5.2xlarge"
        ),
        ClusterMetric(
            node_name="eks-node-us-east-1c-03",
            cpu_utilization=89.5,
            memory_utilization=91.2,
            pod_count=32,
            status="Ready",  # Warning high load but ready
            region="us-east-1c",
            instance_type="m5.2xlarge"
        ),
        ClusterMetric(
            node_name="eks-node-us-east-1a-04",
            cpu_utilization=10.0,
            memory_utilization=12.4,
            pod_count=4,
            status="Ready",
            region="us-east-1a",
            instance_type="c5.xlarge"
        )
    ]
    for node in nodes:
        db.add(node)

    # 6. FinOps Cloud Costs (past 6 months)
    cost_data = [
        # YYYY-MM
        ("2026-01", "payment-service", "EKS", 450.0, 0.0, False, "None", 0.0),
        ("2026-01", "payment-service", "RDS", 800.0, 0.0, False, "None", 0.0),
        ("2026-02", "payment-service", "EKS", 460.0, 0.0, False, "None", 0.0),
        ("2026-02", "payment-service", "RDS", 800.0, 0.0, False, "None", 0.0),
        ("2026-03", "payment-service", "EKS", 480.0, 0.0, False, "None", 0.0),
        ("2026-03", "payment-service", "RDS", 820.0, 0.0, False, "None", 0.0),
        ("2026-04", "payment-service", "EKS", 510.0, 0.0, False, "None", 0.0),
        ("2026-04", "payment-service", "RDS", 850.0, 0.0, False, "None", 0.0),
        ("2026-05", "payment-service", "EKS", 530.0, 0.0, False, "None", 0.0),
        ("2026-05", "payment-service", "RDS", 850.0, 0.0, False, "None", 0.0),
        ("2026-06", "payment-service", "EKS", 560.0, 580.0, False, "None", 0.0),
        ("2026-06", "payment-service", "RDS", 850.0, 850.0, False, "None", 0.0),
        
        ("2026-05", "billing-service", "EC2", 240.0, 0.0, True, "Rightsize: Downgrade from m5.large to t3.medium", 120.0),
        ("2026-06", "billing-service", "EC2", 240.0, 240.0, True, "Rightsize: Downgrade from m5.large to t3.medium", 120.0),
        
        ("2026-05", "notification-worker", "EKS", 150.0, 0.0, False, "None", 0.0),
        ("2026-06", "notification-worker", "EKS", 160.0, 175.0, False, "None", 0.0),
        
        ("2026-05", "auth-service", "EKS", 300.0, 0.0, False, "None", 0.0),
        ("2026-06", "auth-service", "EKS", 310.0, 320.0, False, "None", 0.0)
    ]
    for date_str, service, res_type, cost, forecast, idle, rec, savings in cost_data:
        db.add(CostForecast(
            date_str=date_str,
            service_name=service,
            resource_type=res_type,
            cost=cost,
            forecast_cost=forecast,
            is_idle=idle,
            recommendation=rec,
            savings=savings
        ))

    # 7. Log Anomalies
    anomalies = [
        LogAnomaly(
            timestamp=datetime.datetime.utcnow() - datetime.timedelta(minutes=15),
            service_name="payment-service",
            log_level="CRITICAL",
            message="CRITICAL - OutOfMemoryError: Java heap space in payment-service thread 42. PermGen full.",
            anomaly_score=0.92,
            detected_by="Isolation Forest Engine",
            recommended_action="Scale up deployment replica count and increase heap memory limits in Helm chart values.yaml by 20%.",
            is_false_positive=False
        ),
        LogAnomaly(
            timestamp=datetime.datetime.utcnow() - datetime.timedelta(hours=2),
            service_name="auth-service",
            log_level="ERROR",
            message="ERROR - Failed to validate OAuth signature. Signature expired at timestamp 17823923. Key rotation required.",
            anomaly_score=0.74,
            detected_by="Isolation Forest Engine",
            recommended_action="Sync NTP clocks on authorization backend and trigger HashiCorp Vault key rotation sequence.",
            is_false_positive=False
        )
    ]
    for anom in anomalies:
        db.add(anom)

    # 8. Organizations, Teams, Projects (Multi-tenancy)
    org = Organization(name="Enterprise Banking Corp")
    db.add(org)
    db.flush() # get id

    t1 = Team(name="Transaction Eng", organization_id=org.id)
    t2 = Team(name="Security Eng", organization_id=org.id)
    t3 = Team(name="Platform Core", organization_id=org.id)
    db.add_all([t1, t2, t3])
    db.flush()

    p1 = Project(name="Retail Core Payments", team_id=t1.id)
    p2 = Project(name="Zero Trust Guard", team_id=t2.id)
    p3 = Project(name="IDP Control Plane Console", team_id=t3.id)
    db.add_all([p1, p2, p3])

    # 9. Vault Secrets
    secrets = [
        VaultSecret(name="database-passwords", key_path="secret/data/production/database", secret_metadata='{"key_version": 2, "last_rotated": "2026-06-20", "engine": "kv-v2", "status": "Active"}'),
        VaultSecret(name="jwt-private-key", key_path="secret/data/production/jwt", secret_metadata='{"key_version": 1, "last_rotated": "2026-04-12", "engine": "kv-v2", "status": "Active"}'),
        VaultSecret(name="ldap-service-account", key_path="secret/data/infrastructure/ldap", secret_metadata='{"key_version": 4, "last_rotated": "2026-05-30", "engine": "kv-v2", "status": "Warning: Rotation Overdue"}')
    ]
    db.add_all(secrets)

    # 10. OPA Policies
    policies = [
        OpaPolicy(
            name="require-resource-limits",
            rego_code='package kubernetes.admission\ndeny[msg] {\n  input.request.kind.kind == "Deployment"\n  not input.request.object.spec.template.spec.containers[_].resources.limits\n  msg := "CPU/Memory resource limits are required for all containers."\n}',
            description="Enforce that all running containers in Kubernetes Deployments define limit resource constraints.",
            status="Compliant"
        ),
        OpaPolicy(
            name="prevent-root-containers",
            rego_code='package kubernetes.admission\ndeny[msg] {\n  input.request.kind.kind == "Deployment"\n  input.request.object.spec.template.spec.containers[_].securityContext.runAsNonRoot == false\n  msg := "Running containers as root is forbidden under corporate security policies."\n}',
            description="Prevent deployments from running containers that explicitly demand root privileges.",
            status="Violating"
        ),
        OpaPolicy(
            name="ensure-istio-injection",
            rego_code='package kubernetes.admission\ndeny[msg] {\n  input.request.kind.kind == "Namespace"\n  not input.request.object.metadata.labels["istio-injection"] == "enabled"\n  msg := "New namespaces must configure istio-injection: enabled for service mesh compliance."\n}',
            description="Guarantee that all newly created namespaces have Istio service mesh injection enabled by default.",
            status="Compliant"
        )
    ]
    db.add_all(policies)

    # 11. SBOM Packages
    sbom = [
        SbomPackage(service_name="payment-service", package_name="spring-core", version="6.1.2", license="Apache 2.0", vulnerability_count=0),
        SbomPackage(service_name="payment-service", package_name="jackson-databind", version="2.16.0", license="Apache 2.0", vulnerability_count=1),
        SbomPackage(service_name="auth-service", package_name="fastapi", version="0.110.0", license="MIT", vulnerability_count=0),
        SbomPackage(service_name="auth-service", package_name="cryptography", version="42.0.5", license="BSD-3-Clause", vulnerability_count=0),
        SbomPackage(service_name="billing-service", package_name="django", version="4.2.1", license="BSD-3-Clause", vulnerability_count=3),
        SbomPackage(service_name="billing-service", package_name="urllib3", version="1.26.15", license="MIT", vulnerability_count=2)
    ]
    db.add_all(sbom)

    # 12. Chaos Experiments
    chaos = [
        ChaosExperiment(
            experiment_name="Pod Termination Stress",
            status="Completed",
            target_service="payment-service",
            blast_radius_json='{"cpu_utilization_spike": "+14%", "http_latency_ms": "12ms -> 85ms", "active_connections": "94 -> 92", "verdict": "SLA Preserved: Healthy"}'
        ),
        ChaosExperiment(
            experiment_name="Ingress Network Latency Delay",
            status="Failed",
            target_service="auth-service",
            blast_radius_json='{"cpu_utilization_spike": "+35%", "http_latency_ms": "14ms -> 2450ms", "active_connections": "100 -> 34", "verdict": "SLA Breached: High Latency Warning"}'
        ),
        ChaosExperiment(
            experiment_name="PostgreSQL Connection Strangle",
            status="Running",
            target_service="payment-service",
            blast_radius_json='{"cpu_utilization_spike": "+8%", "http_latency_ms": "12ms -> 120ms", "active_connections": "94 -> 12", "verdict": "Running: Active Connection Starvation"}'
        )
    ]
    db.add_all(chaos)

    # 13. Audit Logs
    audit = [
        AuditLog(actor="admin", action="Vault Secret Rotated", ip_address="192.168.1.10", service_name="auth-service", details="Rotated key secret 'database-passwords' inside HashiCorp Vault. New version: 2."),
        AuditLog(actor="sre", action="Chaos Injection Triggered", ip_address="192.168.1.15", service_name="payment-service", details="Triggered Chaos Experiment 'Pod Termination Stress' on us-east-1a cluster node."),
        AuditLog(actor="developer", action="Infrastructure Provisioned", ip_address="192.168.1.22", service_name="payment-service", details="Successfully provisioned self-service PostgreSQL Database instance: 'payment-db-prod' via Terraform worker."),
        AuditLog(actor="secops", action="OPA Security Policy Created", ip_address="192.168.1.34", service_name="auth-service", details="Wrote new Rego admission policy 'prevent-root-containers' checking container context."),
        AuditLog(actor="admin", action="Feature Flag Toggled", ip_address="192.168.1.10", service_name="analytics-dashboard", details="Changed status of feature flag 'enable-canary-rollout' from False to True.")
    ]
    db.add_all(audit)

    # 14. Feature Flags
    flags = [
        FeatureFlag(name="enable-canary-rollout", description="Toggle Canary deployment strategies in ArgoCD controllers.", is_enabled=True),
        FeatureFlag(name="enable-ai-remediation", description="Toggle LLM-assisted root cause analysis and auto-remediation triggers.", is_enabled=True),
        FeatureFlag(name="enable-chaos-testing", description="Toggle SRE chaos injection console capability.", is_enabled=False)
    ]
    db.add_all(flags)

    # 15. Self-Service Workflows
    workflows = [
        WorkflowRun(
            workflow_name="Self-Service DB Scaffolding",
            status="Completed",
            run_details_json='{"resource_name": "postgres-payment-db", "env": "dev", "engine": "PostgreSQL 16", "status": "Provisioned", "connection_endpoint": "postgres-svc.dev.svc.cluster.local:5432", "tenant": "Retail Banking"}'
        ),
        WorkflowRun(
            workflow_name="Self-Service Kafka Queue Scaffolding",
            status="Running",
            run_details_json='{"resource_name": "kafka-billing-events", "env": "staging", "partitions": 3, "status": "Creating Topics", "connection_endpoint": "kafka-cluster.staging.svc.cluster.local:9092", "tenant": "Transaction Eng"}'
        )
    ]
    db.add_all(workflows)

    db.commit()
    print("Database seeding completed.")


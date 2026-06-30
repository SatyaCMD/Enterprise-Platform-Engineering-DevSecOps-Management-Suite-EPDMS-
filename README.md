# Enterprise Platform Engineering & DevSecOps Management Suite (EPDMS)

[![FastAPI Control Plane](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React TypeScript Client](https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev)
[![AWS Cloud Infrastructure](https://img.shields.io/badge/AWS-232F3E?style=for-the-badge&logo=amazon-aws&logoColor=white)](https://aws.amazon.com)
[![Kubernetes Cluster Orchestrator](https://img.shields.io/badge/Kubernetes-326CE5?style=for-the-badge&logo=kubernetes&logoColor=white)](https://kubernetes.io)
[![Terraform IaC](https://img.shields.io/badge/Terraform-7B42BC?style=for-the-badge&logo=terraform&logoColor=white)](https://terraform.io)
[![ArgoCD GitOps Sync](https://img.shields.io/badge/ArgoCD-F3F4F6?style=for-the-badge&logo=argo&logoColor=black)](https://argoproj.github.io/cd/)
[![Scikit-Learn ML Engines](https://img.shields.io/badge/Scikit--Learn-F7931E?style=for-the-badge&logo=scikit-learn&logoColor=white)](https://scikit-learn.org)

**EPDMS** is a production-ready, cloud-native, enterprise-grade **Internal Developer Platform (IDP)** designed for platform engineering, site reliability engineering (SRE), cost optimization (FinOps), and automated machine learning operations (AIOps). It serves as a unified control plane for software developers, DevSecOps teams, and cloud architects in large-scale technical environments.

---

## 🛠 Core Tech Stack

### Frontend & Client Dashboard
- **Library/Framework**: React 18, TypeScript, Vite
- **Styling UI Theme**: Vanilla Tailwind CSS (curated Slate/Indigo/Emerald theme)
- **Icons Toolkit**: Lucide-React
- **UI Animations**: Canvas-Confetti (micro-interaction framework)

### Backend Control Plane API Gateway
- **Web Engine**: FastAPI (Python 3.12/3.13)
- **Database ORM**: SQLAlchemy 2.0 (PostgreSQL & SQLite cross-compatible)
- **Schemas Validation**: Pydantic v2
- **Auth Tokens**: Jose JWT crypt-library
- **Telemetry Engines**: Pure-Python regression math + Scikit-Learn ML classifiers

### Infrastructure, CI/CD & GitOps
- **IaC Automation**: Terraform (AWS VPC, EKS Cluster, RDS Postgres, IAM sub-groups, S3 buckets)
- **Container Orchestration**: Docker, Docker Compose, Kubernetes manifests, Helm values configuration
- **CI Pipelines**: Declarative `Jenkinsfile` (SonarQube, Trivy container scans) & GitHub Actions YAML
- **Continuous Deployment**: ArgoCD App GitOps state synchronization specs

---

## 🚀 Architectural Design

EPDMS enforces **Domain-Driven Design (DDD)** and clean code principles, separating logic parameters cleanly into microservices domains:

```mermaid
graph TD
    UserClient[React EPDMS UI Portal] -->|HTTPS REST / JWT Auth| APIGateway[FastAPI Central Control Plane Gateway]
    
    subgraph Control Plane Core domains
        APIGateway --> AuthSvc[Authentication & MFA Service]
        APIGateway --> CatalogSvc[Backstage-Style Catalog Scaffolder]
        APIGateway --> PipelineSvc[DevSecOps Pipeline Engine]
        APIGateway --> ClusterSvc[Kubernetes Cluster Operator]
        APIGateway --> IncidentSvc[SRE Incident Desk]
        APIGateway --> FinOpsSvc[FinOps Billing Forecast Service]
        APIGateway --> AIOpsSvc[AIOps Log Anomaly Engine]
    end
    
    subgraph Storage & Broker Context
        AuthSvc & CatalogSvc & PipelineSvc & ClusterSvc & IncidentSvc & FinOpsSvc & AIOpsSvc --> PostgreSQL[(PostgreSQL / SQLite Sandbox)]
    end
```

---

## 💎 Features Overview

### 1. Self-Service Developer Catalog (Backstage Clone)
Allows developers to scaffold new microservices using language-specific templates (Python, TypeScript, Go, Java). When a service is bootstrapped, it:
- Generates a local repository path under the `bootstrap/` workspace.
- Initializes a high-quality `Dockerfile`, Kubernetes `deployment.yaml`, and a GitHub Actions workflow.
- Registers metadata parameters inside the EPDMS catalog database.

### 2. DevSecOps Build Monitor (Terminal Logs Viewer)
Displays full logs history for pipelines. Clicking on steps (Checkout, SonarQube, Trivy, Unit Tests, Docker Build, Deploy) streams realistic pipeline logs to an interactive terminal console. Supports automatic background state transitions and GitOps rollbacks.

### 3. SRE Incident Desk & SLA Tracking
Tracks unresolved alerts categorized by severity (Critical, High, Medium, Low). Links directly to the AIOps regression engine—clicking **Run AI Diagnosis** runs a classifier on incident headers to determine the root cause (e.g. DB Connection Leak) and suggests remediation steps. Supports postmortem document uploads.

### 4. Kubernetes EKS Cluster Console
Monitors EKS nodes capacity (CPU, RAM utilization) and lists namespace pod statuses. Integrates a Scale Deployment drawer—letting operators drag replicas count sliders to adjust pod counts dynamically.

### 5. FinOps Cost Controller
Exposes cloud invoice breakdowns (EKS compute, RDS databases, S3 storage). Uses a mathematical Linear Regression slope projection to render forecasted cost parameters for the next 3 months, highlighting rightsizing recommendations for idle instances.

### 6. AIOps Diagnostics Terminal
An interactive log parsing console. Input raw container log lines or select presets (OOM errors, thread pool exhaustion, normal API requests) to run them through our Isolation Forest outlier model, returning a computed anomaly score and recommended actions.

### 7. DORA Engineering Metrics Dashboard
Visualizes software delivery velocity and stability using key metrics (Deployment Frequency, Lead Time, Change Failure Rate, and MTTR). Features custom responsive SVG area charts, sparkline trends, and AI-powered recommendations with automated remediation hooks.

### 8. Plugin Integration Marketplace
A centralized manager enabling platform admins and developers to install, enable, and configure third-party developer integrations (GitHub, SonarQube, Slack, Prometheus, AWS Workspace Link) with dynamic JSON variables and real-time status updates.

### 9. Vault Secret Rotation Control
Provides administrative capabilities to trigger key version rotation inside HashiCorp Vault. Updates rotation timestamps and records secure immutable logs to the audit ledger.

### 10. WebSocket Streaming Hub
Replaces HTTP polling with real-time WebSocket connection managers that stream live Kubernetes container logs, background provisioning wizard steps, build results, and CPU/memory telemetries.

---

## 💻 Running the Platform Locally

### Method A: Running Natively on Your Host

1. **Verify Python & Node Environments**:
   Ensure you have Python 3.12+ and Node.js v20+ installed on your host system.

2. **Start the Control Plane Backend API**:
   ```bash
   cd backend
   pip install fastapi uvicorn sqlalchemy pydantic pydantic-settings "python-jose[cryptography]" pandas numpy websockets python-multipart pytest httpx
   $env:PYTHONPATH=".."
   python app/main.py
   ```
   *The database schema initializes automatically as a local SQLite `epdms.db` database and seeds admin/SRE sandbox telemetry data.*

3. **Start the React Frontend Client**:
   ```bash
   cd ../frontend
   npm install
   npm run dev
   # If the workspace path contains an ampersand (&), npm run dev will fail on Windows. Run this instead:
   # node node_modules/vite/bin/vite.js
   ```
   Open the browser interface at [http://localhost:5173](http://localhost:5173).
   
   *Note: If the FastAPI backend is offline, the React UI gracefully launches in **Sandbox Simulation Mode**, allowing complete interaction using built-in mock databases.*

### Method B: Unified Multi-Container Docker Compose
Deploy EPDMS onto a complete sandbox local stack including PostgreSQL database nodes and Redis caches:
```bash
docker-compose up --build
```
- EPDMS Console: [http://localhost:3000](http://localhost:3000)
- Swagger API Docs: [http://localhost:8000/docs](http://localhost:8000/docs)

---

## 🔑 Sandbox Credentials
Use these preloaded credentials to log into the EPDMS platform and test role-based access control (RBAC):

| Role Type | Username | Password | Department / Team |
|---|---|---|---|
| **Platform Admin** | `admin` | `admin123` | Platform Engineering / Platform Core |
| **SRE Engineer** | `sre` | `sre123` | Operations & SRE / SRE Observability |
| **Developer** | `developer` | `dev123` | Core Product / Transaction Eng |

---

## 🧪 Testing Report

EPDMS contains automated integration test coverage verifying REST routing API health, token generation, Isolation Forest log anomaly engines, and SRE incident classifiers:

```bash
# Execute pytest checks natively
cd backend
python -m pytest app/tests/
```

**Pytest Execution Logs Output:**
```
============================= test session starts =============================
platform win32 -- Python 3.13.7, pytest-9.1.1, pluggy-1.6.0
collected 4 items

backend/app/tests/test_api.py ....                                       [100%]

======================== 4 passed in 2.08s ========================
```

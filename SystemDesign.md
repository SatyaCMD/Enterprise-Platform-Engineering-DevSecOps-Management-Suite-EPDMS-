# EPDMS Enterprise Platform System Design Document

This document describes the architectural layout, core subsystems, security design, and clean code patterns governing the Enterprise Platform Engineering & DevSecOps Management Suite (EPDMS).

---

## 1. Clean Architecture & Code Directory Pattern

EPDMS enforces a strict separation of concerns following standard Domain-Driven Design (DDD) and Clean Architecture patterns:

```mermaid
graph TD
    UI[React Dashboard Shell] -->|WebSocket / HTTPS API| Router[FastAPI Routers: backend/app/routers/]
    Router -->|deconstructs request schemas| Controller[Controllers: backend/app/controllers/]
    Controller -->|coordinates business rules| Service[Services: backend/app/services/]
    Service -->|performs CRUD calls| Repository[Repositories: backend/app/repositories/]
    Service -->|publishes events| WS[WebSocket Manager: backend/app/websocket/]
    Repository -->|queries models| DB[(SQL Database / SQLite)]
```

- **Routers (`backend/app/routers/`)**: Acts as a thin API gateway controller mapping network routing and URL signatures. It verifies user permissions and handles request schemas validation.
- **Controllers (`backend/app/controllers/`)**: Decouples network/HTTP concerns from business logic. It unpacks dependencies and routes logic to services.
- **Services (`backend/app/services/`)**: Orchestrates core business algorithms, external API interactions, multi-step transaction pipelines, and background tasks.
- **Repositories (`backend/app/repositories/`)**: Encapsulates DB-specific queries, isolating the database engine from the rest of the application.
- **Models (`backend/app/models.py`)**: Declares persistent database entities using SQLAlchemy ORM syntax.

---

## 2. Advanced Security & RBAC Configuration

Authentication and session state management are structured to support corporate LDAP directory checks, OAuth2 integrations, and Multi-Factor Authentication (MFA) requirements.

### Role-Based Access Control (RBAC) Permissive Matrix

| System Resource | Platform Admin | SRE Engineer | Software Developer | Guest |
|---|---|---|---|---|
| **Overview Dashboard** | Read / Write | Read | Read | Read |
| **DORA Metrics Page** | Read / Write | Read | Read | None |
| **Developer Catalog** | Read / Write | Read | Read / Scaffold | None |
| **Self-Service Marketplace** | Read / Write | Read | Read / Deploy | None |
| **Vault Secrets Map** | Read / Write / Rotate | None | None | None |
| **OPA Rego Policies** | Read / Write | Read | None | None |
| **Kubernetes Clusters** | Read / Scale | Read / Scale | Read | None |
| **AIOps Copilot NLP** | Read / Write | Read / Diagnose | Read / Write | None |
| **Immutable Audit Logs** | Read | None | None | None |

### Key Session & Lockout Safeguards
- **JWT Rotation & Refresh**: JWT access tokens have a short time-to-live (e.g. 15 minutes). Users are issued a secure refresh token to request rotation without re-authenticating.
- **Failed Login Lockout**: Accounts are locked out for 15 minutes after 5 consecutive failed login attempts.
- **MFA Flow**: If user has MFA enabled, logins require a secondary Time-based One-time Password (TOTP) token handshake.

---

## 3. Real-Time Streaming Subsystems (WebSockets)

To prevent client browser HTTP polling overhead, EPDMS coordinates real-time data pushes through a unified WebSocket Connection Manager:

```mermaid
sequenceDiagram
    participant UI as React Client Dashboard
    participant WS as WebSocket Router (/ws)
    participant MGR as Connection Manager
    participant BKG as Background Telemetry Worker

    UI->>WS: Connect WebSocket (ws://...)
    WS->>MGR: Authenticate Token & Register Socket
    Note over MGR: Connection Active list initialized
    loop Every 3 Seconds
        BKG->>MGR: Broadcast node metrics / pod statuses
        MGR->>UI: Stream updates (JSON payload)
    end
    Note over UI: UI updates metrics cards seamlessly
```

- **Topic Broadcasting**: Events (metrics, logs, incidents, workflows) are serialized and broadcast to all authenticated connections.
- **Sync Fallback**: If a background thread or synchronous script needs to notify users, it utilizes the thread-safe `broadcast_sync` hook.

---

## 4. DORA Telemetry Metrics calculation

DORA metrics track the speed and stability of engineering teams:
- **Deployment Frequency**: The number of successful `PipelineRun` runs per day.
- **Lead Time for Changes**: The average duration (in minutes) for commits to reach production via GitOps pipelines.
- **Change Failure Rate**: The ratio of failed deployments to total deployment runs.
- **Mean Time to Restore (MTTR)**: The average time taken to transition active `Incident` records to `Resolved` status.

---

## 5. Software Plugins Extensibility

The Platform Marketplace allows operators to install, enable, and customize third-party developer integrations. Supported plugins include:
1. **GitHub Integrator**: Synchronizes developer templates and triggers CI actions.
2. **SonarQube Code Scan**: Enforces Quality Gates and coverage checks on commit hooks.
3. **Slack Alerts Gateway**: Routes incident and escalation alerts to ChatOps channels.
4. **Prometheus Engine**: Collects telemetry signals from Kubernetes deployments.
5. **AWS Workspace Link**: Provisions and scales public cloud instances dynamically.

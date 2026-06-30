// EPDMS Frontend API client - Pure production layer (No mock data fallback)
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1";

export interface User {
  id: number;
  username: string;
  email: string;
  role: string;
  department: string;
  team: string;
  is_mfa_enabled: boolean;
  created_at: string;
}

export interface CatalogService {
  id: number;
  name: string;
  description: string;
  owner_team: string;
  tier: string;
  language: string;
  type: string;
  status: 'Healthy' | 'Building' | 'Failing' | 'Warning';
  repository_url: string;
  dockerfile_path: string;
  k8s_manifest_path: string;
  created_at: string;
}

export interface PipelineRun {
  id: number;
  service_name: string;
  branch: string;
  commit_hash: string;
  status: 'Pending' | 'Running' | 'Success' | 'Failed';
  triggered_by: string;
  steps_json: string; // JSON string of step status
  created_at: string;
  finished_at?: string;
}

export interface Incident {
  id: number;
  title: string;
  description: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  status: 'Open' | 'Investigating' | 'Acknowledged' | 'Resolved';
  assigned_to: string;
  service_name: string;
  created_at: string;
  resolved_at?: string;
  root_cause?: string;
  postmortem_report?: string;
}

export interface ClusterNode {
  id: number;
  node_name: string;
  cpu_utilization: number;
  memory_utilization: number;
  pod_count: number;
  status: string;
  region: string;
  instance_type: string;
  updated_at: string;
}

export interface CostRecord {
  id: number;
  date_str: string;
  service_name: string;
  resource_type: string;
  cost: number;
  forecast_cost: number;
  is_idle: boolean;
  recommendation?: string;
  savings: number;
}

export interface AnomalyAlert {
  id: number;
  timestamp: string;
  service_name: string;
  log_level: string;
  message: string;
  anomaly_score: number;
  detected_by: string;
  recommended_action?: string;
  is_false_positive: boolean;
}

export interface Organization {
  id: number;
  name: string;
  created_at: string;
}

export interface Team {
  id: number;
  name: string;
  organization_id: number;
  created_at: string;
}

export interface Project {
  id: number;
  name: string;
  team_id: number;
  created_at: string;
}

export interface VaultSecret {
  id: number;
  name: string;
  key_path: string;
  secret_metadata: string;
  created_at: string;
}

export interface OpaPolicy {
  id: number;
  name: string;
  rego_code: string;
  description: string;
  status: 'Compliant' | 'Violating';
  created_at: string;
}

export interface SbomPackage {
  id: number;
  service_name: string;
  package_name: string;
  version: string;
  license: string;
  vulnerability_count: number;
  created_at: string;
}

export interface ChaosExperiment {
  id: number;
  experiment_name: string;
  status: 'Running' | 'Completed' | 'Failed';
  target_service: string;
  blast_radius_json: string;
  created_at: string;
}

export interface AuditLog {
  id: number;
  timestamp: string;
  actor: string;
  action: string;
  ip_address: string;
  service_name?: string;
  details?: string;
}

export interface FeatureFlag {
  id: number;
  name: string;
  description?: string;
  is_enabled: boolean;
  created_at: string;
}

export interface WorkflowRun {
  id: number;
  workflow_name: string;
  status: 'Running' | 'Completed' | 'Failed';
  run_details_json: string;
  created_at: string;
}

// Token helper
export const getAuthToken = () => localStorage.getItem("epdms_token");
export const setAuthToken = (token: string, username: string, role: string) => {
  localStorage.setItem("epdms_token", token);
  localStorage.setItem("epdms_username", username);
  localStorage.setItem("epdms_role", role);
};
export const clearAuth = () => {
  localStorage.removeItem("epdms_token");
  localStorage.removeItem("epdms_username");
  localStorage.removeItem("epdms_role");
};

// Sandbox mode is deprecated for production. Always returns false.
export const getIsSandboxMode = () => false;

async function request(path: string, options: RequestInit = {}) {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Unknown API error" }));
    throw new Error(err.detail || "Request failed");
  }
  return await res.json();
}

// API Gateway Calls
export const api = {
  // Authentication
  login: async (username: string, password: string): Promise<any> => {
    const body = new URLSearchParams();
    body.append("username", username);
    body.append("password", password);
    return await request("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body
    });
  },

  // Service Catalog
  getServices: async (): Promise<CatalogService[]> => {
    return await request("/catalog/services");
  },
  
  createService: async (data: any): Promise<CatalogService> => {
    return await request("/catalog/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
  },

  // DevSecOps
  getPipelines: async (): Promise<PipelineRun[]> => {
    return await request("/devsecops/pipelines");
  },
  
  triggerPipeline: async (serviceName: string, branch: string = "main"): Promise<PipelineRun> => {
    return await request(`/devsecops/trigger?service_name=${serviceName}&branch=${branch}`, {
      method: "POST"
    });
  },

  rollbackPipeline: async (serviceName: string): Promise<PipelineRun> => {
    return await request(`/devsecops/rollback/${serviceName}`, {
      method: "POST"
    });
  },
  
  getPipelineLogs: async (pipelineId: number, step: string): Promise<{ logs: string[] }> => {
    return await request(`/devsecops/logs/${pipelineId}/${step}`);
  },

  // Kubernetes
  getNodes: async (): Promise<ClusterNode[]> => {
    return await request("/kubernetes/nodes");
  },
  
  getPods: async (): Promise<any[]> => {
    const res = await request("/kubernetes/pods");
    return res.pods;
  },

  scaleDeployment: async (serviceName: string, replicas: number): Promise<any> => {
    return await request(`/kubernetes/scale?service_name=${serviceName}&replicas=${replicas}`, {
      method: "POST"
    });
  },

  // SRE Incidents
  getIncidents: async (): Promise<Incident[]> => {
    return await request("/incidents");
  },
  
  createIncident: async (data: { title: string; description: string; severity: string; service_name: string }): Promise<Incident> => {
    return await request("/incidents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
  },
  
  updateIncident: async (incidentId: number, data: any): Promise<Incident> => {
    return await request(`/incidents/${incidentId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
  },
  
  getAiRemediation: async (incidentId: number): Promise<any> => {
    return await request(`/incidents/${incidentId}/ai-remediation`);
  },

  // FinOps Cost Management
  getCosts: async (): Promise<CostRecord[]> => {
    return await request("/finops/costs");
  },
  
  getCostForecast: async (serviceName: string): Promise<any> => {
    return await request(`/finops/forecast?service_name=${serviceName}`);
  },

  // AIOps Anomaly and Logging
  getAnomalies: async (): Promise<AnomalyAlert[]> => {
    return await request("/aiops/anomalies");
  },
  
  analyzeLog: async (message: string, serviceName: string): Promise<any> => {
    return await request(`/aiops/analyze-log?message=${encodeURIComponent(message)}&service_name=${serviceName}`, {
      method: "POST"
    });
  },
  
  confirmAnomaly: async (anomalyId: number, isFalsePositive: boolean): Promise<any> => {
    return await request(`/aiops/confirm-anomaly/${anomalyId}?is_false_positive=${isFalsePositive}`, {
      method: "POST"
    });
  },
  
  getFailureRiskPrediction: async (): Promise<any> => {
    return await request("/aiops/predictions/failure-risk");
  },

  getAiCopilotResponse: async (query: string): Promise<any> => {
    return await request("/aiops/copilot/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query })
    });
  },

  generateAiYaml: async (type: string, prompt: string): Promise<any> => {
    return await request("/aiops/generator/yaml", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, prompt })
    });
  },

  generatePostmortem: async (incidentId: number): Promise<any> => {
    return await request(`/aiops/reports/postmortem?incident_id=${incidentId}`, {
      method: "POST"
    });
  },

  // Security & Compliance
  getSecrets: async (): Promise<VaultSecret[]> => {
    return await request("/security/secrets");
  },
  createSecret: async (data: any): Promise<VaultSecret> => {
    return await request("/security/secrets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
  },
  deleteSecret: async (id: number): Promise<void> => {
    await request(`/security/secrets/${id}`, {
      method: "DELETE"
    });
  },
  rotateSecret: async (id: number): Promise<VaultSecret> => {
    return await request(`/security/secrets/${id}/rotate`, {
      method: "POST"
    });
  },
  getPolicies: async (): Promise<OpaPolicy[]> => {
    return await request("/security/policies");
  },
  createPolicy: async (data: any): Promise<OpaPolicy> => {
    return await request("/security/policies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
  },
  getSbom: async (serviceName: string): Promise<SbomPackage[]> => {
    return await request(`/security/sbom/${serviceName}`);
  },
  getVulnerabilities: async (): Promise<any[]> => {
    return await request("/security/vulnerabilities");
  },

  // Observability & Distributed Tracing
  getTraces: async (serviceName: string): Promise<any> => {
    return await request(`/observability/traces/${serviceName}`);
  },
  getGoldenSignals: async (): Promise<Record<string, any>> => {
    return await request("/observability/golden-signals");
  },
  getDoraMetrics: async (): Promise<any> => {
    return await request("/observability/dora-metrics");
  },
  getErrorBudget: async (serviceName: string): Promise<any> => {
    return await request(`/observability/error-budget/${serviceName}`);
  },

  // Self-Service Provisioning Workflows
  getWorkflows: async (): Promise<WorkflowRun[]> => {
    return await request("/marketplace/workflows");
  },
  provisionDb: async (data: any): Promise<WorkflowRun> => {
    const params = new URLSearchParams(data);
    return await request(`/marketplace/workflows/db?${params.toString()}`, {
      method: "POST"
    });
  },
  provisionCache: async (data: any): Promise<WorkflowRun> => {
    const params = new URLSearchParams(data);
    return await request(`/marketplace/workflows/cache?${params.toString()}`, {
      method: "POST"
    });
  },
  provisionBroker: async (data: any): Promise<WorkflowRun> => {
    const params = new URLSearchParams(data);
    return await request(`/marketplace/workflows/broker?${params.toString()}`, {
      method: "POST"
    });
  },

  // Chaos & SRE Operations
  getChaosExperiments: async (): Promise<ChaosExperiment[]> => {
    return await request("/sre/chaos");
  },
  injectChaos: async (data: any): Promise<ChaosExperiment> => {
    return await request("/sre/chaos/inject", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
  },
  getRunbook: async (serviceName: string): Promise<any> => {
    return await request(`/sre/runbooks/${serviceName}`);
  },

  // Enterprise Console, Audit, Feature Flags
  getAuditLogs: async (): Promise<AuditLog[]> => {
    return await request("/enterprise/audit-logs");
  },
  getFeatureFlags: async (): Promise<FeatureFlag[]> => {
    return await request("/enterprise/feature-flags");
  },
  toggleFeatureFlag: async (id: number, isEnabled: boolean, description: string): Promise<FeatureFlag> => {
    return await request(`/enterprise/feature-flags/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_enabled: isEnabled, description, name: "" })
    });
  },
  getNotifications: async (): Promise<any[]> => {
    return await request("/enterprise/notifications");
  },
  getDrStatus: async (): Promise<any> => {
    return await request("/enterprise/dr-status");
  },
  getPlugins: async (): Promise<any[]> => {
    return await request("/marketplace/plugins");
  },
  updatePlugin: async (id: number, payload: { is_installed?: boolean, is_enabled?: boolean, config_json?: string, health_status?: string }): Promise<any> => {
    return await request(`/marketplace/plugins/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  }
};

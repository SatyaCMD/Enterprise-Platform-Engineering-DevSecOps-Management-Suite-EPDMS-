import React, { useEffect, useState } from "react";
import { 
  Plus, Server, GitFork, ChevronRight, Layers, Code, 
  Users, CheckCircle2, ShieldAlert, Sparkles, Folder, ExternalLink,
  ArrowRight, ArrowLeft, Database, HardDrive, RefreshCw, Terminal, X, Cpu,
  Settings, ToggleLeft, ToggleRight
} from "lucide-react";
import confetti from "canvas-confetti";
import { api, type CatalogService, type WorkflowRun } from "../api";
import { useWebSocket } from "../contexts/WebSocketContext";
import { useToast } from "../contexts/ToastContext";

import ServiceGraph from "../components/ServiceGraph";

interface DeveloperPortalProps {
  initialPortalTab?: "catalog" | "dependencies" | "marketplace";
}

export default function DeveloperPortal({ initialPortalTab }: DeveloperPortalProps) {
  const toast = useToast();
  const [portalTab, setPortalTab] = useState<"catalog" | "dependencies" | "marketplace">(initialPortalTab || "catalog");
  const { subscribe } = useWebSocket();

  useEffect(() => {
    if (initialPortalTab) {
      setPortalTab(initialPortalTab);
    }
  }, [initialPortalTab]);
  const [services, setServices] = useState<CatalogService[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedService, setSelectedService] = useState<CatalogService | null>(null);
  
  // Scaffolding Form State
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [ownerTeam, setOwnerTeam] = useState("Core Dev");
  const [tier, setTier] = useState("Tier 2");
  const [language, setLanguage] = useState("Python");
  const [type, setType] = useState("Microservice");
  const [submitting, setSubmitting] = useState(false);

  // Marketplace Provisioning Form State
  const [selectedTemplate, setSelectedTemplate] = useState<"postgres" | "redis" | "kafka">("postgres");
  const [resName, setResName] = useState("");
  const [resEnv, setResEnv] = useState("dev");
  const [resVersion, setResVersion] = useState("PostgreSQL 16");
  const [resPartitions, setResPartitions] = useState("3");
  const [workflows, setWorkflows] = useState<WorkflowRun[]>([]);
  const [provisioning, setProvisioning] = useState(false);
  const [activeWorkflowLogs, setActiveWorkflowLogs] = useState<any | null>(null);

  // Plugin Marketplace State
  const [marketTab, setMarketTab] = useState<"provision" | "plugins">("provision");
  const [plugins, setPlugins] = useState<any[]>([]);
  const [configuringPlugin, setConfiguringPlugin] = useState<any | null>(null);
  const [pluginConfigVal, setPluginConfigVal] = useState("");

  useEffect(() => {
    async function loadServices() {
      try {
        const data = await api.getServices();
        setServices(data);
        if (data.length > 0) setSelectedService(data[0]);
      } catch (err) {
        console.error("Error loading services", err);
      } finally {
        setLoading(false);
      }
    }
    loadServices();
  }, []);

  // Subscribe to real-time WebSocket workflow updates
  useEffect(() => {
    if (portalTab === "marketplace") {
      loadWorkflows();
    }
    const unsubscribe = subscribe("workflow", (updatedWf: any) => {
      setWorkflows(prev => {
        const formatted = {
          ...updatedWf,
          run_details_json: updatedWf.run_details_json || (updatedWf.details ? JSON.stringify(updatedWf.details) : "{}")
        };
        const idx = prev.findIndex(w => w.id === formatted.id);
        if (idx !== -1) {
          const updated = [...prev];
          updated[idx] = formatted;
          return updated;
        } else {
          return [formatted, ...prev];
        }
      });
      
      setActiveWorkflowLogs((currentActive: any) => {
        if (currentActive && currentActive.id === updatedWf.id) {
          return {
            ...updatedWf,
            run_details_json: updatedWf.run_details_json || (updatedWf.details ? JSON.stringify(updatedWf.details) : "{}")
          };
        }
        return currentActive;
      });
    });
    return () => unsubscribe();
  }, [portalTab, subscribe]);

  async function loadWorkflows() {
    try {
      const data = await api.getWorkflows();
      setWorkflows(data);
      
      // If we are looking at logs, keep them updated
      if (activeWorkflowLogs) {
        const active = data.find(w => w.id === activeWorkflowLogs.id);
        if (active) setActiveWorkflowLogs(active);
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function loadPlugins() {
    try {
      const data = await api.getPlugins();
      setPlugins(data);
    } catch (e) {
      console.error(e);
    }
  }

  // Load plugins on mount when in marketplace
  useEffect(() => {
    if (portalTab === "marketplace") {
      loadPlugins();
    }
  }, [portalTab]);

  const handleTogglePluginEnable = async (pluginId: number, currentEnabled: boolean) => {
    try {
      const res = await api.updatePlugin(pluginId, { is_enabled: !currentEnabled });
      setPlugins(prev => prev.map(p => p.id === pluginId ? res : p));
      toast.success(`Plugin '${res.name}' ${!currentEnabled ? "enabled" : "disabled"} successfully.`);
    } catch (e) {
      toast.error("Failed to toggle plugin status");
    }
  };

  const handleTogglePluginInstall = async (pluginId: number, currentInstalled: boolean) => {
    try {
      const res = await api.updatePlugin(pluginId, { is_installed: !currentInstalled, is_enabled: !currentInstalled });
      setPlugins(prev => prev.map(p => p.id === pluginId ? res : p));
      toast.success(`Plugin '${res.name}' ${!currentInstalled ? "installed" : "uninstalled"} successfully.`);
    } catch (e) {
      toast.error("Failed to change plugin installation");
    }
  };

  const handleSavePluginConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configuringPlugin) return;
    try {
      JSON.parse(pluginConfigVal);
      const res = await api.updatePlugin(configuringPlugin.id, { config_json: pluginConfigVal });
      setPlugins(prev => prev.map(p => p.id === configuringPlugin.id ? res : p));
      toast.success(`Configuration for plugin '${res.name}' updated.`);
      setConfiguringPlugin(null);
    } catch (e) {
      toast.error("Invalid JSON configuration. Please check your syntax.");
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    
    // Clean name: alphanumeric + hyphens
    const cleanName = name.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
    
    try {
      const result = await api.createService({
        name: cleanName,
        description,
        owner_team: ownerTeam,
        tier,
        language,
        type
      });
      
      setServices(prev => [...prev, result]);
      setSelectedService(result);
      setShowModal(false);
      
      // Trigger success celebration micro-animation!
      confetti({
        particleCount: 120,
        spread: 70,
        origin: { y: 0.6 }
      });
      toast.success(`Successfully bootstrapped microservice '${cleanName}'!`);
      
      // Reset form
      setName("");
      setDescription("");
    } catch (err: any) {
      toast.error("Failed to bootstrap service: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resName) return;
    setProvisioning(true);
    
    const cleanName = resName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
    const tenant = localStorage.getItem("epdms_team") || "Platform Core";
    
    try {
      let run;
      if (selectedTemplate === "postgres") {
        run = await api.provisionDb({ name: cleanName, env: resEnv, engine: resVersion, tenant });
      } else if (selectedTemplate === "redis") {
        run = await api.provisionCache({ name: cleanName, env: resEnv, tenant });
      } else {
        run = await api.provisionBroker({ name: cleanName, env: resEnv, partitions: Number(resPartitions), tenant });
      }
      
      setWorkflows(prev => [run, ...prev]);
      setResName("");
      confetti({
        particleCount: 80,
        spread: 50,
        origin: { y: 0.8 }
      });
      toast.success(`Launched provisioning run for resource '${cleanName}' successfully.`);
    } catch (err: any) {
      toast.error("Failed to launch provisioning run: " + err.message);
    } finally {
      setProvisioning(false);
    }
  };

  // Mock Dependency Relations
  const getDependencies = (svcName: string) => {
    const upstreamMap: Record<string, string[]> = {
      "payment-service": ["analytics-dashboard", "billing-service"],
      "auth-service": ["payment-service", "analytics-dashboard"],
      "billing-service": ["analytics-dashboard"],
      "analytics-dashboard": [],
      "notification-worker": ["billing-service", "payment-service"]
    };

    const downstreamMap: Record<string, string[]> = {
      "payment-service": ["auth-service", "postgres-payment-db", "notification-worker"],
      "auth-service": ["postgres-auth-db", "ldap-server"],
      "billing-service": ["payment-service", "notification-worker", "redis-billing-cache"],
      "analytics-dashboard": ["payment-service", "auth-service", "billing-service"],
      "notification-worker": ["kafka-notification-topic"]
    };

    return {
      upstream: upstreamMap[svcName] || [],
      downstream: downstreamMap[svcName] || []
    };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-500/30 border-t-indigo-600 animate-spin"></div>
          <span className="text-slate-400 text-sm font-semibold">Indexing service catalog registry...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 h-full flex flex-col animate-fade-in pb-8">
      
      {/* Header and Portal Subtabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">Developer Portal</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Self-service catalog bootstrapping, dependency maps, and infrastructure marketplace.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/60 dark:border-slate-800">
            <button
              onClick={() => setPortalTab("catalog")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                portalTab === "catalog"
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Catalog Components
            </button>
            <button
              onClick={() => setPortalTab("dependencies")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                portalTab === "dependencies"
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Service Dependency Map
            </button>
            <button
              onClick={() => setPortalTab("marketplace")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                portalTab === "marketplace"
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Provisioning Marketplace
            </button>
          </div>

          {portalTab === "catalog" && (
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/10 transition-colors cursor-pointer"
            >
              <Plus className="w-4.5 h-4.5" />
              Create Software Component
            </button>
          )}
        </div>
      </div>

      {/* Main View rendering based on portalTab */}
      {portalTab === "catalog" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0 flex-grow">
          {/* Left Side: Services List */}
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 shrink-0">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Components ({services.length})</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto flex-grow max-h-[600px] lg:max-h-none">
              {services.map((svc) => (
                <button
                  key={svc.id}
                  onClick={() => setSelectedService(svc)}
                  className={`w-full p-4 text-left flex items-center justify-between border-l-4 transition-all cursor-pointer ${
                    selectedService?.id === svc.id 
                      ? "bg-indigo-500/5 border-l-indigo-500 dark:bg-indigo-500/5" 
                      : "border-l-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="space-y-1 pr-4">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-800 dark:text-slate-200">{svc.name}</span>
                      <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {svc.type}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-1">{svc.description}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`w-2 h-2 rounded-full ${
                      svc.status === "Healthy" ? "bg-emerald-500" :
                      svc.status === "Building" ? "bg-indigo-500 animate-pulse" :
                      svc.status === "Warning" ? "bg-amber-500" : "bg-red-500"
                    }`}></span>
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right Side: Component Details */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 overflow-y-auto max-h-[600px] lg:max-h-none space-y-6">
            {selectedService ? (
              <div className="space-y-6">
                
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <h2 className="text-2xl font-extrabold text-slate-800 dark:text-white tracking-tight">{selectedService.name}</h2>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        selectedService.status === "Healthy" ? "bg-emerald-500/10 text-emerald-500" :
                        selectedService.status === "Building" ? "bg-indigo-500/10 text-indigo-500" :
                        selectedService.status === "Warning" ? "bg-amber-500/10 text-amber-500" : "bg-red-500/10 text-red-500"
                      }`}>
                        {selectedService.status}
                      </span>
                    </div>
                    <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">{selectedService.description}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold">
                      <Code className="w-3.5 h-3.5" />
                      {selectedService.language}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold">
                      <Layers className="w-3.5 h-3.5" />
                      {selectedService.tier}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> Owner Team
                    </span>
                    <div className="text-sm font-bold text-slate-800 dark:text-white">{selectedService.owner_team}</div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Repository URL
                    </span>
                    <a
                      href={selectedService.repository_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-bold text-indigo-500 hover:text-indigo-400 flex items-center gap-1 cursor-pointer"
                    >
                      {selectedService.repository_url.replace("https://", "")}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="font-extrabold text-slate-800 dark:text-white text-sm uppercase tracking-wide flex items-center gap-2">
                    <Folder className="w-4.5 h-4.5 text-slate-400" /> Auto-Generated IaC & Build Files
                  </h3>
                  
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    <div className="p-3.5 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/30">
                      <span className="font-medium text-slate-500 dark:text-slate-400">Dockerfile</span>
                      <span className="font-mono text-indigo-500 dark:text-indigo-400 bg-indigo-500/5 px-2 py-0.5 rounded">
                        {selectedService.dockerfile_path}
                      </span>
                    </div>
                    <div className="p-3.5 flex justify-between items-center">
                      <span className="font-medium text-slate-500 dark:text-slate-400">Kubernetes Manifest</span>
                      <span className="font-mono text-indigo-500 dark:text-indigo-400 bg-indigo-500/5 px-2 py-0.5 rounded">
                        {selectedService.k8s_manifest_path}
                      </span>
                    </div>
                    <div className="p-3.5 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/30">
                      <span className="font-medium text-slate-500 dark:text-slate-400">GitOps Pipeline Config</span>
                      <span className="font-mono text-indigo-500 dark:text-indigo-400 bg-indigo-500/5 px-2 py-0.5 rounded">
                        .github/workflows/ci.yml
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  🚀 <strong>Backstage IDP Automation:</strong> This service was provisioned using the software catalog scaffolding wizard. All source codes, build configurations, and Kubernetes manifest specs are stored in the local monorepo workspaces and synced automatically to Git, triggering immediate DevSecOps testing.
                </div>

              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <Server className="w-16 h-16 stroke-1 mb-3" />
                <span>Select a catalog component to view design details.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dependency Map Tab */}
      {portalTab === "dependencies" && (
        <ServiceGraph />
      )}

      {/* Provisioning Marketplace Tab */}
      {portalTab === "marketplace" && (
        <div className="space-y-6">
          {/* Sub-tab selection */}
          <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200/60 dark:border-slate-850 max-w-xs">
            <button
              onClick={() => setMarketTab("provision")}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-black uppercase tracking-wide transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                marketTab === "provision"
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Cloud Provision
            </button>
            <button
              onClick={() => setMarketTab("plugins")}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-black uppercase tracking-wide transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                marketTab === "plugins"
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              System Plugins
            </button>
          </div>

          {marketTab === "provision" ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Scaffolding Request Form (Left 5 Columns) */}
              <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 flex flex-col justify-between">
                <div>
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
                    <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Self-Service Provisioning marketplace</h3>
                    <p className="text-xs text-slate-400">Queue one-click pipelines to deploy dedicated cluster databases, caches, or event brokers.</p>
                  </div>

                  {/* Template Selectors */}
                  <div className="grid grid-cols-3 gap-2.5 mb-6">
                    <button
                      type="button"
                      onClick={() => setSelectedTemplate("postgres")}
                      className={`p-3 rounded-xl border text-xs font-extrabold transition-all cursor-pointer flex flex-col items-center gap-1.5 text-center ${
                        selectedTemplate === "postgres"
                          ? "border-indigo-500 bg-indigo-500/5 text-indigo-600 dark:text-white"
                          : "border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-500"
                      }`}
                    >
                      <Database className="w-5 h-5 shrink-0" />
                      PostgreSQL
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedTemplate("redis")}
                      className={`p-3 rounded-xl border text-xs font-extrabold transition-all cursor-pointer flex flex-col items-center gap-1.5 text-center ${
                        selectedTemplate === "redis"
                          ? "border-indigo-500 bg-indigo-500/5 text-indigo-600 dark:text-white"
                          : "border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-500"
                      }`}
                    >
                      <HardDrive className="w-5 h-5 shrink-0" />
                      Redis Cache
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedTemplate("kafka")}
                      className={`p-3 rounded-xl border text-xs font-extrabold transition-all cursor-pointer flex flex-col items-center gap-1.5 text-center ${
                        selectedTemplate === "kafka"
                          ? "border-indigo-500 bg-indigo-500/5 text-indigo-600 dark:text-white"
                          : "border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-500"
                      }`}
                    >
                      <Layers className="w-5 h-5 shrink-0" />
                      Kafka Topic
                    </button>
                  </div>

                  {/* Dynamic Form */}
                  <form onSubmit={handleProvision} className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Resource Name</label>
                      <input
                        type="text"
                        required
                        placeholder={
                          selectedTemplate === "postgres" ? "e.g. order-db" :
                          selectedTemplate === "redis" ? "e.g. session-cache" : "e.g. transaction-events"
                        }
                        value={resName}
                        onChange={(e) => setResName(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none text-slate-850 dark:text-slate-200"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Deployment Target</label>
                        <select
                          value={resEnv}
                          onChange={(e) => setResEnv(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-xs font-bold focus:outline-none text-slate-800 dark:text-white"
                        >
                          <option value="dev">Dev Sandbox</option>
                          <option value="staging">Staging Integration</option>
                          <option value="prod">Production Cluster</option>
                        </select>
                      </div>

                      {selectedTemplate === "postgres" && (
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Engine Version</label>
                          <select
                            value={resVersion}
                            onChange={(e) => setResVersion(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-xs font-bold focus:outline-none text-slate-850 dark:text-slate-250"
                          >
                            <option>PostgreSQL 16</option>
                            <option>PostgreSQL 15</option>
                            <option>PostgreSQL 14</option>
                          </select>
                        </div>
                      )}

                      {selectedTemplate === "kafka" && (
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Partitions Count</label>
                          <select
                            value={resPartitions}
                            onChange={(e) => setResPartitions(e.target.value)}
                            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-xs font-bold focus:outline-none text-slate-850 dark:text-slate-250"
                          >
                            <option>3</option>
                            <option>6</option>
                            <option>12</option>
                          </select>
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={provisioning}
                      className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs tracking-wider uppercase shadow-lg shadow-indigo-600/10 cursor-pointer"
                    >
                      {provisioning ? "Triggering Workflows..." : "Provision AWS Cloud Resource"}
                    </button>
                  </form>
                </div>
                
                <div className="mt-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-[10px] text-slate-450 leading-relaxed">
                  🛡️ Infrastructure provisioning runs run via dedicated Terraform cloud tasks. Compliance gates will run OPA verify routines prior to build initiation.
                </div>
              </div>

              {/* Active Workflows Status Tracker (Right 7 Columns) */}
              <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 flex flex-col">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
                  <div>
                    <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Provisioning pipelines</h3>
                    <p className="text-xs text-slate-400">Live progress outputs of pending infrastructure templates.</p>
                  </div>
                </div>

                <div className="space-y-4 flex-grow overflow-y-auto max-h-[400px]">
                  {workflows.length === 0 ? (
                    <div className="py-12 text-center text-slate-400 text-xs font-medium">
                      No active resource workflows configured.
                    </div>
                  ) : (
                    workflows.map(w => {
                      const details = JSON.parse(w.run_details_json);
                      return (
                        <div 
                          key={w.id} 
                          className="p-4 rounded-xl border border-slate-100 dark:border-slate-805 bg-slate-50/20 dark:bg-slate-950/20 flex flex-col gap-3"
                        >
                          <div className="flex items-start justify-between">
                            <div className="space-y-0.5">
                              <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200">{w.workflow_name}</h4>
                              <div className="flex items-center gap-2 text-[9px] text-slate-400 font-semibold uppercase">
                                <span>Resource: {details.resource_name}</span>
                                <span>•</span>
                                <span>Target: {details.env}</span>
                              </div>
                            </div>

                            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                              w.status === "Completed" ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" :
                              w.status === "Running" ? "bg-indigo-500/15 text-indigo-500 border border-indigo-500/20 animate-pulse" : "bg-slate-150 text-slate-500"
                            }`}>
                              {w.status}
                            </span>
                          </div>

                          {/* Progress bar */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-[9px] text-slate-400 font-semibold">
                              <span>STEP: {details.current_step || "Allocating Resource"}</span>
                              <span>{details.progress_pct || 0}%</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-150 dark:bg-slate-800 rounded overflow-hidden">
                              <div 
                                style={{ width: `${details.progress_pct || 0}%` }}
                                className="h-full bg-indigo-500 rounded transition-all duration-300"
                              ></div>
                            </div>
                          </div>

                          {/* Logs Drawer trigger */}
                          {details.logs && details.logs.length > 0 && (
                            <button
                              onClick={() => setActiveWorkflowLogs(w)}
                              className="self-start text-[10px] font-bold text-indigo-500 hover:text-indigo-400 cursor-pointer flex items-center gap-1"
                            >
                              <Terminal className="w-3.5 h-3.5" />
                              View Provision Logs
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
              {plugins.length === 0 ? (
                <div className="col-span-full py-12 text-center text-slate-400 text-xs font-medium">
                  Loading available integration plugins...
                </div>
              ) : (
                plugins.map(p => (
                  <div 
                    key={p.id} 
                    className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-350 dark:hover:border-slate-700 shadow-sm relative overflow-hidden flex flex-col justify-between transition-all"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="space-y-0.5">
                          <span className="px-1.5 py-0.5 bg-indigo-500/10 text-indigo-500 text-[8px] font-black uppercase rounded tracking-wider">
                            {p.category}
                          </span>
                          <h4 className="font-extrabold text-sm text-slate-800 dark:text-white mt-1">
                            {p.name}
                          </h4>
                          <span className="text-[9px] text-slate-400 font-medium">Version {p.version}</span>
                        </div>

                        {/* Health Status Indicator */}
                        {p.is_installed && p.is_enabled && (
                          <span className="flex items-center gap-1 text-[9px] font-bold text-emerald-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                            {p.health_status}
                          </span>
                        )}
                      </div>

                      <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed min-h-[40px]">
                        {p.documentation}
                      </p>

                      {p.is_installed && (
                        <div className="bg-slate-50 dark:bg-slate-950 p-2.5 rounded-xl border border-slate-100 dark:border-slate-850 flex items-center justify-between text-[9px] font-semibold text-slate-400">
                          <span>Configuration Active</span>
                          <button
                            onClick={() => {
                              setConfiguringPlugin(p);
                              setPluginConfigVal(p.config_json);
                            }}
                            className="text-indigo-500 hover:text-indigo-400 font-black uppercase cursor-pointer"
                          >
                            Edit Variables
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-5 border-t border-slate-100 dark:border-slate-850 mt-5">
                      <button
                        onClick={() => handleTogglePluginInstall(p.id, p.is_installed)}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                          p.is_installed
                            ? "bg-red-500/10 hover:bg-red-500/15 text-red-500 border border-red-500/20"
                            : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/10"
                        }`}
                      >
                        {p.is_installed ? "Uninstall" : "Install Plugin"}
                      </button>

                      {p.is_installed && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-bold text-slate-400">Enabled:</span>
                          <button
                            onClick={() => handleTogglePluginEnable(p.id, p.is_enabled)}
                            className="cursor-pointer text-slate-400 hover:text-indigo-500"
                          >
                            {p.is_enabled ? (
                              <ToggleRight className="w-8 h-8 text-indigo-500" />
                            ) : (
                              <ToggleLeft className="w-8 h-8 text-slate-350 dark:text-slate-700" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Scaffolding Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-fade-in">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950">
              <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-500" />
                Scaffold New Microservice
              </h2>
              <p className="text-xs text-slate-400 mt-1">Generates git workspace repository, Dockerfile, Helm charts & CI config.</p>
            </div>

            <form onSubmit={handleCreateService} className="p-6 space-y-4">
              
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Component Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. order-service"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none text-slate-800 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Description</label>
                <textarea
                  placeholder="Summarize the utility of this microservice..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm h-20 focus:outline-none text-slate-800 dark:text-white resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none text-slate-800 dark:text-white"
                  >
                    <option>Python</option>
                    <option>TypeScript</option>
                    <option>Go</option>
                    <option>Java</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Component Type</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none text-slate-800 dark:text-white"
                  >
                    <option>Microservice</option>
                    <option>Frontend</option>
                    <option>Library</option>
                    <option>Job</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Owner Team</label>
                  <select
                    value={ownerTeam}
                    onChange={(e) => setOwnerTeam(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none text-slate-805 dark:text-slate-205"
                  >
                    <option>Core Dev</option>
                    <option>Transaction Eng</option>
                    <option>Security Eng</option>
                    <option>Platform Core</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Service Tier</label>
                  <select
                    value={tier}
                    onChange={(e) => setTier(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none text-slate-805 dark:text-slate-205"
                  >
                    <option>Tier 1</option>
                    <option>Tier 2</option>
                    <option>Tier 3</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-205 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-bold text-slate-500 dark:text-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/10 cursor-pointer"
                >
                  {submitting ? "Scaffolding Template..." : "Bootstrap Component"}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Provisioning Logs Terminal Overlay */}
      {activeWorkflowLogs && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-950 border border-slate-850 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col overflow-hidden text-emerald-400 font-mono text-xs">
            <div className="p-4 border-b border-slate-900 bg-slate-900/60 flex items-center justify-between text-slate-400 shrink-0 font-sans">
              <div className="flex items-center gap-2">
                <Terminal className="w-4.5 h-4.5 text-emerald-450" />
                <span className="font-extrabold text-xs text-white">Terraform Scaffolding Exec Log</span>
              </div>
              <button 
                onClick={() => setActiveWorkflowLogs(null)}
                className="p-1 rounded-lg hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Terminal Body */}
            <div className="p-6 overflow-y-auto max-h-[400px] min-h-[250px] space-y-2 flex flex-col justify-end">
              <div className="text-slate-500 text-[10px] pb-2">Initializing EPDMS Cloud Engine at {new Date(activeWorkflowLogs.created_at).toLocaleString()}</div>
              {JSON.parse(activeWorkflowLogs.run_details_json).logs?.map((l: string, idx: number) => (
                <div key={idx} className="leading-relaxed">
                  <span className="text-indigo-400 select-none">tf-worker$ </span>
                  {l}
                </div>
              ))}
              <div className="w-1.5 h-4 bg-emerald-400 animate-pulse mt-1"></div>
            </div>

            <div className="p-4 border-t border-slate-900 bg-slate-900/20 text-right text-slate-500 text-[10px] font-sans">
              Deployment State: {activeWorkflowLogs.status}
            </div>
          </div>
        </div>
      )}

      {/* Plugin Configuration Modal */}
      {configuringPlugin && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-fade-in">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950">
              <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <Settings className="w-5 h-5 text-indigo-500" />
                Configure {configuringPlugin.name}
              </h2>
              <p className="text-xs text-slate-400 mt-1">Update JSON-formatted variables for this system integration.</p>
            </div>

            <form onSubmit={handleSavePluginConfig} className="p-6 space-y-4 text-left">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Configuration JSON</label>
                <textarea
                  required
                  rows={6}
                  value={pluginConfigVal}
                  onChange={(e) => setPluginConfigVal(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-xs font-mono focus:outline-none text-slate-800 dark:text-white resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setConfiguringPlugin(null)}
                  className="px-4 py-2 rounded-xl border border-slate-250 dark:border-slate-800 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer text-slate-500"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs cursor-pointer shadow-md"
                >
                  Save Integration Config
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

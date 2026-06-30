import React, { useEffect, useState } from "react";
import { 
  GitBranch, Clock, AlertTriangle, Activity, 
  Cpu, Terminal, HardDrive, DollarSign, ArrowUpRight, ArrowDownRight, Bot, 
  Flame, Server, TrendingUp, Percent, Gauge, Shield, Users, CheckCircle2, ListCollapse,
  Sparkles
} from "lucide-react";
import { api, type CatalogService, type PipelineRun, type Incident } from "../api";

interface DashboardProps {
  initialTab?: "overview" | "observability";
}

export default function Dashboard({ initialTab }: DashboardProps) {
  const [subTab, setSubTab] = useState<"overview" | "observability">(initialTab || "overview");
  const [services, setServices] = useState<CatalogService[]>([]);
  const [pipelines, setPipelines] = useState<PipelineRun[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [risk, setRisk] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // User Role context
  const role = localStorage.getItem("epdms_role") || "Developer";

  // Observability specific state
  const [selectedSvcName, setSelectedSvcName] = useState<string>("payment-service");
  const [goldenSignals, setGoldenSignals] = useState<Record<string, any>>({});
  const [errorBudget, setErrorBudget] = useState<any>(null);
  const [loadingObs, setLoadingObs] = useState(false);

  useEffect(() => {
    if (initialTab) {
      setSubTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    async function fetchData() {
      try {
        const [svcs, pipes, incs, riskData] = await Promise.all([
          api.getServices(),
          api.getPipelines(),
          api.getIncidents(),
          api.getFailureRiskPrediction()
        ]);
        setServices(svcs);
        setPipelines(pipes);
        setIncidents(incs.filter(i => i.status !== "Resolved"));
        setRisk(riskData);
        if (svcs.length > 0) {
          setSelectedSvcName(svcs[0].name);
        }
      } catch (err) {
        console.error("Error loading dashboard data", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  useEffect(() => {
    if (subTab === "observability" && selectedSvcName) {
      fetchObservabilityData();
    }
  }, [subTab, selectedSvcName]);

  async function fetchObservabilityData() {
    setLoadingObs(true);
    try {
      const [signals, budget] = await Promise.all([
        api.getGoldenSignals(),
        api.getErrorBudget(selectedSvcName)
      ]);
      setGoldenSignals(signals);
      setErrorBudget(budget);
    } catch (e) {
      console.error("Error fetching observability signals", e);
    } finally {
      setLoadingObs(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-500/30 border-t-indigo-600 animate-spin"></div>
          <span className="text-slate-400 text-sm font-semibold">Gathering telemetry metrics...</span>
        </div>
      </div>
    );
  }

  // Define widgets depending on role
  const renderRoleWidgets = () => {
    if (role === "Platform Admin") {
      const adminKPIs = [
        { title: "Total Developers", value: "42 Devs", icon: Users, color: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20", sub: "Enterprise Banking Corp" },
        { title: "Total Clusters", value: "3 Active", icon: HardDrive, color: "bg-blue-500/10 text-blue-500 border-blue-500/20", sub: "EKS us-east-1 / us-west-2" },
        { title: "Running Pods", value: "180 Pods", icon: Server, color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", sub: "Nominal replica sizes" },
        { title: "Deployments", value: "8 Active", icon: GitBranch, color: "bg-teal-500/10 text-teal-500 border-teal-500/20", sub: "ArgoCD synced" },
        { title: "Pipeline Success %", value: "98.4%", icon: CheckCircle2, color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", sub: "Past 100 builds" },
        { title: "Cloud Cost", value: "$14,280 / mo", icon: DollarSign, color: "bg-amber-500/10 text-amber-500 border-amber-500/20", sub: "FinOps budget active" },
        { title: "Open Incidents", value: `${incidents.length} Alerts`, icon: AlertTriangle, color: "bg-red-500/10 text-red-500 border-red-500/20", sub: "SRE Acknowledged" },
        { title: "Security Score", value: "94 / 100", icon: Shield, color: "bg-purple-500/10 text-purple-500 border-purple-500/20", sub: "0 critical CVEs" },
        { title: "Compliance Score", value: "98%", icon: Shield, color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", sub: "OPA policies checked" }
      ];

      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {adminKPIs.map((kpi, idx) => (
            <div key={idx} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{kpi.title}</span>
                <div className={`p-1.5 rounded-lg border ${kpi.color}`}>
                  <kpi.icon className="w-4.5 h-4.5" />
                </div>
              </div>
              <div>
                <h4 className="text-2xl font-black text-slate-800 dark:text-white">{kpi.value}</h4>
                <span className="text-[9px] text-slate-400 block pt-1 font-semibold">{kpi.sub}</span>
              </div>
            </div>
          ))}
        </div>
      );
    } else if (role === "SRE Engineer") {
      const sreKPIs = [
        { title: "CPU Saturation", value: "68.2%", icon: Cpu, color: "bg-amber-500/10 text-amber-500 border-amber-500/20", sub: "p95 threshold limit check" },
        { title: "Memory Saturation", value: "72.5%", icon: HardDrive, color: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20", sub: "Buffer allocations ready" },
        { title: "Average Latency", value: "42 ms", icon: Clock, color: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20", sub: "Uptime p99 checks nominal" },
        { title: "Throughput Traffic", value: "850 rps", icon: TrendingUp, color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", sub: "Ingress connections" },
        { title: "Error Rates", value: "0.12%", icon: Percent, color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", sub: "Uptime 5xx check" },
        { title: "Open SRE Alerts", value: `${incidents.length} Alerts`, icon: AlertTriangle, color: "bg-red-500/10 text-red-500 border-red-500/20", sub: "Active ticket checks" },
        { title: "Pod Health", value: "98% Ready", icon: CheckCircle2, color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", sub: "k8s deployments healthy" },
        { title: "Service Health", value: "Nominal", icon: Server, color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", sub: "All mesh systems green" },
        { title: "Mean Time to Repair", value: "16.5 mins", icon: Activity, color: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20", sub: "Auto-remediation active" },
        { title: "SLO Compliance", value: "99.9% Target", icon: Shield, color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", sub: "Error budget remaining" }
      ];

      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sreKPIs.map((kpi, idx) => (
            <div key={idx} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{kpi.title}</span>
                <div className={`p-1.5 rounded-lg border ${kpi.color}`}>
                  <kpi.icon className="w-4.5 h-4.5" />
                </div>
              </div>
              <div>
                <h4 className="text-2xl font-black text-slate-800 dark:text-white">{kpi.value}</h4>
                <span className="text-[9px] text-slate-400 block pt-1 font-semibold">{kpi.sub}</span>
              </div>
            </div>
          ))}
        </div>
      );
    } else { // Developer
      const devKPIs = [
        { title: "My Projects", value: `${services.length} Services`, icon: Server, color: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20", sub: "Registered in catalog" },
        { title: "Recent Builds", value: `${pipelines.length} Runs`, icon: GitBranch, color: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20", sub: "Staging integration builds" },
        { title: "Pipeline Status", value: "Success", icon: CheckCircle2, color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", sub: "Latest tag commit checks" },
        { title: "Deployments", value: "2 Active", icon: HardDrive, color: "bg-teal-500/10 text-teal-500 border-teal-500/20", sub: "EKS dev cluster deployments" },
        { title: "Assigned SRE Tasks", value: "1 Pending", icon: AlertTriangle, color: "bg-amber-500/10 text-amber-500 border-amber-500/20", sub: "RCA details review required" },
        { title: "Code Quality", value: "A Grade", icon: Sparkles, color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", sub: "SonarQube gate metrics passed" },
        { title: "Unit Test Coverage", value: "84.5%", icon: Percent, color: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20", sub: "Jest + PyTest suites check" },
        { title: "Security Scan CVEs", value: "0 Critical", icon: Shield, color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20", sub: "Trivy containers check passed" },
        { title: "Resource Usage", value: "128m CPU", icon: Cpu, color: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20", sub: "Memory allocation: 256Mi" }
      ];

      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {devKPIs.map((kpi, idx) => (
            <div key={idx} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{kpi.title}</span>
                <div className={`p-1.5 rounded-lg border ${kpi.color}`}>
                  <kpi.icon className="w-4.5 h-4.5" />
                </div>
              </div>
              <div>
                <h4 className="text-2xl font-black text-slate-800 dark:text-white">{kpi.value}</h4>
                <span className="text-[9px] text-slate-400 block pt-1 font-semibold">{kpi.sub}</span>
              </div>
            </div>
          ))}
        </div>
      );
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">
              {role === "Platform Admin" ? "Platform Control Center" : role === "SRE Engineer" ? "SRE Command Hub" : "Developer Dashboard"}
            </h1>
            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase border ${
              role === "Platform Admin" ? "bg-indigo-500/15 text-indigo-500 border-indigo-500/20" :
              role === "SRE Engineer" ? "bg-amber-500/15 text-amber-500 border-amber-500/20" : "bg-emerald-500/15 text-emerald-500 border-emerald-500/20"
            }`}>
              {role} View
            </span>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            {role === "Platform Admin" ? "Admin telemetry console and platform configurations gateway." :
             role === "SRE Engineer" ? "Production stability controls, golden signals, and automated runbooks dashboard." :
             "Microservice blueprints scaffolding templates and build pipelines."}
          </p>
        </div>
        
        {/* Navigation Tabs (Only show for Platform Admin & SRE) */}
        {role !== "Developer" && (
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/60 dark:border-slate-805 self-start md:self-auto">
            <button
              onClick={() => setSubTab("overview")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                subTab === "overview"
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Overview Metrics
            </button>
            <button
              onClick={() => setSubTab("observability")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                subTab === "observability"
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Distributed Observability
            </button>
          </div>
        )}
      </div>

      {subTab === "overview" ? (
        <>
          {/* Dynamic role-based widgets grid */}
          {renderRoleWidgets()}

          {/* Main Grid: AI Health and Pipelines */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            
            {/* Left Column: AIOps Risk and Recent Open Incidents */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* AI Risk Score Card */}
              {risk && (
                <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-500/10 via-purple-500/5 to-transparent border border-indigo-500/20 shadow-sm relative overflow-hidden">
                  <div className="absolute right-[-20px] top-[-20px] text-indigo-500/5 rotate-12">
                    <Bot className="w-40 h-40" />
                  </div>
                  <div className="flex items-start gap-4">
                    <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-500 border border-indigo-500/25 shrink-0">
                      <Bot className="w-6 h-6 animate-pulse" />
                    </div>
                    <div className="space-y-3 w-full">
                      <div className="flex justify-between items-center">
                        <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                          AIOps Deployment Risk Forecast
                        </h3>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          risk.risk_status === "Critical" ? "bg-red-500/15 text-red-500" :
                          risk.risk_status === "Medium" ? "bg-amber-500/15 text-amber-500" : "bg-emerald-500/15 text-emerald-500"
                        }`}>
                          {risk.risk_status} Risk ({risk.risk_percentage}%)
                        </span>
                      </div>
                      
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Real-time deployment failure prediction model parsing active SRE error logs, latency spikes, database connection counts, and recent git history.
                      </p>

                      <div className="space-y-1.5 pt-1">
                        <h4 className="text-xs font-bold uppercase text-slate-400 tracking-wider">AI Recommendations</h4>
                        <ul className="space-y-1">
                          {risk.recommendations.map((rec: string, idx: number) => (
                            <li key={idx} className="text-xs text-slate-700 dark:text-slate-350 flex items-start gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0 mt-1.5"></span>
                              {rec}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Active Incidents Alert Desk */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h3 className="font-extrabold text-slate-800 dark:text-white">Active SRE Alerts</h3>
                    <p className="text-xs text-slate-400">Unresolved incidents impacting platform availability.</p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-red-500/10 text-red-500 text-xs font-bold">
                    {incidents.length} Critical Events
                  </span>
                </div>
                
                <div className="p-2 divide-y divide-slate-100 dark:divide-slate-800">
                  {incidents.length === 0 ? (
                    <div className="py-8 text-center text-slate-400 text-sm font-medium">
                      🎉 All incidents resolved. Platform health is nominal.
                    </div>
                  ) : (
                    incidents.map((inc) => (
                      <div key={inc.id} className="p-4 flex items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2.5">
                            <span className={`w-2 h-2 rounded-full shrink-0 ${
                              inc.severity === "Critical" ? "bg-red-500" :
                              inc.severity === "High" ? "bg-orange-500" : "bg-amber-500"
                            }`}></span>
                            <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200 leading-snug">{inc.title}</h4>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 pl-4.5 truncate max-w-md">{inc.description}</p>
                          <div className="flex items-center gap-3 text-[10px] pl-4.5 text-slate-400 font-semibold uppercase tracking-wider">
                            <span>Service: {inc.service_name}</span>
                            <span>•</span>
                            <span>Assignee: {inc.assigned_to}</span>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-slate-100 dark:bg-slate-800 text-slate-650 dark:text-slate-450 border border-slate-200 dark:border-slate-700">
                          {inc.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>

            {/* Right Column: Build Activity Feed & Clusters */}
            <div className="lg:col-span-5 space-y-6">
              
              {/* Active Build Pipelines */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                <div className="p-5 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="font-extrabold text-slate-800 dark:text-white">Active Deployment Pipelines</h3>
                  <p className="text-xs text-slate-400">CI/CD execution activity from dev, QA & staging branches.</p>
                </div>
                
                <div className="p-2 divide-y divide-slate-100 dark:divide-slate-800">
                  {pipelines.slice(0, 4).map((pipe) => (
                    <div key={pipe.id} className="p-4 flex items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-800 dark:text-slate-200">{pipe.service_name}</span>
                          <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded uppercase">{pipe.branch}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-2">
                          <span>Commit: <span className="font-mono">{pipe.commit_hash}</span></span>
                          <span>•</span>
                          <span>Trigger: {pipe.triggered_by}</span>
                        </div>
                      </div>

                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        pipe.status === "Success" ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/25" :
                        pipe.status === "Failed" ? "bg-red-500/10 text-red-500 border border-red-500/25" :
                        pipe.status === "Running" ? "bg-indigo-500/15 text-indigo-500 border border-indigo-500/25 animate-pulse" : "bg-slate-100 text-slate-500"
                      }`}>
                        {pipe.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Catalog Health Status Overview */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
                <div className="p-5 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="font-extrabold text-slate-800 dark:text-white">Service Health Matrix</h3>
                  <p className="text-xs text-slate-400">Availability ratings of systems within the IDP Service Catalog.</p>
                </div>
                
                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 space-y-1 text-center">
                      <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wide">Total Catalog Services</span>
                      <div className="text-2xl font-black text-slate-800 dark:text-white">{services.length}</div>
                    </div>
                    <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 space-y-1 text-center">
                      <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wide">Healthy Deployments</span>
                      <div className="text-2xl font-black text-emerald-500">
                        {services.filter(s => s.status === "Healthy" || s.status === "Building").length}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

            </div>

          </div>
        </>
      ) : (
        /* Observability Tab Content (Only for Platform Admin & SRE) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in">
          
          {/* Services selector */}
          <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
            <h3 className="font-extrabold text-slate-800 dark:text-white text-xs uppercase tracking-wider mb-4 px-2">Catalog Assets</h3>
            <div className="space-y-1.5">
              {services.map(s => {
                const isSelected = selectedSvcName === s.name;
                return (
                  <button
                    key={s.id}
                    onClick={() => setSelectedSvcName(s.name)}
                    className={`w-full text-left px-4 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? "bg-indigo-600 text-white shadow-md"
                        : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-805"
                    }`}
                  >
                    <span className="truncate pr-2">{s.name}</span>
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      s.status === "Healthy" ? "bg-emerald-500" :
                      s.status === "Warning" ? "bg-amber-500" : "bg-red-500"
                    }`}></span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Golden Signals details */}
          <div className="lg:col-span-9 space-y-6">
            {loadingObs ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-12 flex flex-col items-center justify-center min-h-[400px]">
                <div className="w-10 h-10 rounded-full border-4 border-indigo-500/30 border-t-indigo-600 animate-spin mb-3"></div>
                <span className="text-slate-400 text-xs font-semibold">Querying OpenTelemetry collectors...</span>
              </div>
            ) : (
              <>
                {goldenSignals[selectedSvcName] && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Average Latency</span>
                        <span className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                          <Clock className="w-4 h-4" />
                        </span>
                      </div>
                      <div>
                        <h4 className="text-2xl font-black text-slate-800 dark:text-white">
                          {goldenSignals[selectedSvcName].latency_ms} ms
                        </h4>
                        <span className="text-[10px] text-slate-400 block pt-1 font-semibold">HTTP p99 transaction response time</span>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Throughput Traffic</span>
                        <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                          <TrendingUp className="w-4.5 h-4.5" />
                        </span>
                      </div>
                      <div>
                        <h4 className="text-2xl font-black text-slate-800 dark:text-white">
                          {goldenSignals[selectedSvcName].throughput_rps} rps
                        </h4>
                        <span className="text-[10px] text-slate-400 block pt-1 font-semibold">Successful requests per second</span>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Error Rate</span>
                        <span className="p-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20">
                          <Percent className="w-4 h-4" />
                        </span>
                      </div>
                      <div>
                        <h4 className="text-2xl font-black text-red-500">
                          {goldenSignals[selectedSvcName].error_rate_pct}%
                        </h4>
                        <span className="text-[10px] text-slate-400 block pt-1 font-semibold">HTTP 5xx & connection timeouts</span>
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Container Saturation</span>
                        <span className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20">
                          <Cpu className="w-4.5 h-4.5" />
                        </span>
                      </div>
                      <div className="space-y-2 pt-1">
                        <div className="flex justify-between text-[9px] font-bold text-slate-400">
                          <span>CPU UTILIZATION</span>
                          <span>{goldenSignals[selectedSvcName].cpu_saturation_pct}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded">
                          <div style={{ width: `${goldenSignals[selectedSvcName].cpu_saturation_pct}%` }} className="h-full bg-indigo-500 rounded"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {errorBudget && (
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
                    <div className="flex items-start justify-between border-b border-slate-105 dark:border-slate-800 pb-4">
                      <div className="space-y-1">
                        <h3 className="font-extrabold text-slate-800 dark:text-white flex items-center gap-1.5">
                          <Flame className="w-5 h-5 text-amber-500 animate-pulse" />
                          SLO Error Budget Burn Tracker
                        </h3>
                        <p className="text-xs text-slate-400">Continuous monitoring of service reliability thresholds against target SLOs (99.9% uptime).</p>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        errorBudget.budget_status === "Breaching" ? "bg-red-500/15 text-red-500" : "bg-emerald-500/15 text-emerald-500"
                      }`}>
                        SLO Status: {errorBudget.budget_status}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-6">
                      <div className="space-y-2">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase">Budget Remaining</span>
                        <div className="text-2xl font-black text-slate-800 dark:text-white">{errorBudget.budget_remaining_pct}%</div>
                        <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                          <div style={{ width: `${errorBudget.budget_remaining_pct}%` }} className="h-full bg-emerald-500 rounded"></div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase">Budget Burn Rate</span>
                        <div className="text-2xl font-black text-slate-800 dark:text-white">{errorBudget.burn_rate}x</div>
                        <p className="text-[10px] text-slate-400">Exhaustion speed indicator</p>
                      </div>

                      <div className="space-y-2">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase">Exhaustion Projection</span>
                        <div className="text-2xl font-black text-slate-800 dark:text-white">{errorBudget.time_remaining_days} Days</div>
                        <p className="text-[10px] text-slate-400">Time window before breach</p>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

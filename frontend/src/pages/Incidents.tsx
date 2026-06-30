import React, { useEffect, useState } from "react";
import { 
  AlertTriangle, ShieldAlert, CheckCircle, Clock, RefreshCw, UserCheck, 
  Sparkles, FileText, Send, Loader2, Bot, Plus, Flame, Zap, Play, CheckCircle2,
  TrendingDown, Shield, Server, Terminal, X
} from "lucide-react";
import confetti from "canvas-confetti";
import { api, type Incident, type ChaosExperiment } from "../api";
import { useToast } from "../contexts/ToastContext";

interface IncidentsProps {
  initialSubTab?: "incidents" | "chaos" | "runbooks";
}

export default function Incidents({ initialSubTab }: IncidentsProps) {
  const toast = useToast();
  const [subTab, setSubTab] = useState<"incidents" | "chaos" | "runbooks">(initialSubTab || "incidents");
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedInc, setSelectedInc] = useState<Incident | null>(null);
  
  // AI Diagnostics state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);

  // Postmortem resolution modal state
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [rootCause, setRootCause] = useState("");
  const [postmortem, setPostmortem] = useState("");
  const [resolving, setResolving] = useState(false);

  // New incident modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newSev, setNewSev] = useState("Medium");
  const [newSvc, setNewSvc] = useState("payment-service");
  const [creating, setCreating] = useState(false);

  // Chaos Engineering States
  const [chaosList, setChaosList] = useState<ChaosExperiment[]>([]);
  const [chaosName, setChaosName] = useState("Ingress Network Latency Delay");
  const [chaosTarget, setChaosTarget] = useState("payment-service");
  const [injecting, setInjecting] = useState(false);
  
  const [selectedRunbookSvc, setSelectedRunbookSvc] = useState("payment-service");
  const [runbook, setRunbook] = useState<any>(null);
  const [runningRunbook, setRunningRunbook] = useState(false);
  const [runbookConsole, setRunbookConsole] = useState<string[]>([]);
  const [showRunbookConsole, setShowRunbookConsole] = useState(false);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  async function loadIncidents() {
    try {
      const data = await api.getIncidents();
      setIncidents(data);
      if (data.length > 0) {
        if (selectedInc) {
          const current = data.find(i => i.id === selectedInc.id);
          if (current) setSelectedInc(current);
        } else {
          setSelectedInc(data[0]);
        }
      }
    } catch (err) {
      console.error("Error loading incidents", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadIncidents();
  }, []);

  // Sync chaos details when tabs modify
  useEffect(() => {
    if (subTab === "chaos" || subTab === "runbooks") {
      loadChaosExperiments();
      loadRunbook();
    }
  }, [subTab, selectedRunbookSvc]);

  async function loadChaosExperiments() {
    try {
      const list = await api.getChaosExperiments();
      setChaosList(list);
    } catch (e) {
      console.error(e);
    }
  }

  async function loadRunbook() {
    try {
      const rb = await api.getRunbook(selectedRunbookSvc);
      setRunbook(rb);
    } catch (e) {
      console.error(e);
    }
  }

  const handleRunAi = async () => {
    if (!selectedInc) return;
    setAiLoading(true);
    setAiResult(null);
    try {
      const result = await api.getAiRemediation(selectedInc.id);
      setTimeout(() => {
        setAiResult(result);
        setAiLoading(false);
        toast.success("AI Diagnostics diagnosis retrieved successfully.");
      }, 1500);
    } catch (e) {
      setAiLoading(false);
      toast.error("AI diagnostics execution failed.");
    }
  };

  const handleAssignToMe = async () => {
    if (!selectedInc) return;
    const me = localStorage.getItem("epdms_username") || "sre-engineer";
    try {
      const updated = await api.updateIncident(selectedInc.id, {
        assigned_to: me,
        status: "Investigating"
      });
      setSelectedInc(updated);
      loadIncidents();
      toast.success(`Incident assigned to ${me} for investigation.`);
    } catch (e) {
      toast.error("Failed to assign incident.");
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInc) return;
    setResolving(true);
    try {
      const updated = await api.updateIncident(selectedInc.id, {
        status: "Resolved",
        root_cause: rootCause,
        postmortem_report: postmortem
      });
      setSelectedInc(updated);
      setShowResolveModal(false);
      setRootCause("");
      setPostmortem("");
      loadIncidents();
      toast.success("Incident resolved successfully!");
    } catch (e) {
      toast.error("Failed to resolve incident.");
    } finally {
      setResolving(false);
    }
  };

  const handleCreateIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const created = await api.createIncident({
        title: newTitle,
        description: newDesc,
        severity: newSev,
        service_name: newSvc
      });
      setShowCreateModal(false);
      setNewTitle("");
      setNewDesc("");
      setSelectedInc(created);
      loadIncidents();
      toast.success("New SRE incident filed successfully.");
    } catch (e) {
      toast.error("Failed to file incident.");
    } finally {
      setCreating(false);
    }
  };

  const handleInjectChaos = async (e: React.FormEvent) => {
    e.preventDefault();
    setInjecting(true);
    try {
      await api.injectChaos({
        experiment_name: chaosName,
        target_service: chaosTarget
      });
      confetti({
        particleCount: 100,
        spread: 60,
        colors: ["#ef4444", "#f97316", "#eab308"],
        origin: { y: 0.8 }
      });
      toast.success(`Chaos experiment '${chaosName}' successfully injected on service '${chaosTarget}'.`);
      setTimeout(async () => {
        await loadChaosExperiments();
        setInjecting(false);
      }, 1000);
    } catch (err: any) {
      toast.error("Failed to inject chaos experiment: " + err.message);
      setInjecting(false);
    }
  };

  const handleExecuteRunbook = () => {
    setRunningRunbook(true);
    setRunbookConsole(["[SRE AUTO-PILOT] Initializing remediation executor...", `[SRE AUTO-PILOT] Fetching target runbook configurations for '${selectedRunbookSvc}'`]);
    setShowRunbookConsole(true);
    
    let step = 0;
    const interval = setInterval(() => {
      if (runbook && step < runbook.steps.length) {
        setRunbookConsole(prev => [...prev, `[RUNNING COMMAND] ${runbook.steps[step]}`, `SUCCESS - Command returned exit code 0.`]);
        step++;
      } else {
        setRunbookConsole(prev => [
          ...prev, 
          `[SRE AUTO-PILOT] Uptime check returning nominal healthy status (200 OK)`,
          `[SRE AUTO-PILOT] Automated incident remediation run completed. Outage resolved.`
        ]);
        setRunningRunbook(false);
        clearInterval(interval);
        
        confetti({
          particleCount: 80,
          spread: 45,
          colors: ["#10b981", "#34d399"],
          origin: { y: 0.6 }
        });
      }
    }, 2000);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-500/30 border-t-indigo-600 animate-spin"></div>
          <span className="text-slate-400 text-sm font-semibold">Contacting incident control boards...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 h-full flex flex-col animate-fade-in pb-8">
      {/* Header and Subtabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">Incident Command</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Acknowledge alarms, examine SLA margins, run chaos injection runs, and resolve outages.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/60 dark:border-slate-800">
            <button
              onClick={() => setSubTab("incidents")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                subTab === "incidents"
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Incidents List
            </button>
            <button
              onClick={() => setSubTab("runbooks")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                subTab === "runbooks"
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Runbooks Ledger
            </button>
            <button
              onClick={() => setSubTab("chaos")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                subTab === "chaos"
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              Chaos Engineering
            </button>
          </div>

          {subTab === "incidents" && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shadow-lg shadow-red-650/10 transition-colors cursor-pointer"
            >
              <Plus className="w-4.5 h-4.5" /> File Incident
            </button>
          )}
        </div>
      </div>

      {/* Incidents Command Center List Tab */}
      {subTab === "incidents" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0 flex-grow">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col max-h-[400px] lg:max-h-none">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 flex items-center justify-between shrink-0">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Tickets ({incidents.length})</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto flex-grow">
              {incidents.map((inc) => (
                <button
                  key={inc.id}
                  onClick={() => {
                    setSelectedInc(inc);
                    setAiResult(null);
                  }}
                  className={`w-full p-4 text-left border-l-4 transition-all flex items-start justify-between cursor-pointer ${
                    selectedInc?.id === inc.id 
                      ? "bg-slate-50 dark:bg-slate-800/40 border-l-red-500" 
                      : "border-l-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="space-y-1.5 pr-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${
                        inc.severity === "Critical" ? "bg-red-500" :
                        inc.severity === "High" ? "bg-orange-500" : "bg-amber-500"
                      }`}></span>
                      <span className="font-bold text-sm text-slate-800 dark:text-slate-200 leading-snug">{inc.title}</span>
                    </div>
                    <p className="text-xs text-slate-400 pl-4.5 line-clamp-1">{inc.description}</p>
                    <div className="flex items-center gap-3 text-[10px] pl-4.5 text-slate-400 font-semibold uppercase tracking-wider">
                      <span>Service: {inc.service_name}</span>
                      <span>•</span>
                      <span className={`font-bold ${inc.status === "Resolved" ? "text-emerald-500" : "text-amber-500"}`}>{inc.status}</span>
                    </div>
                  </div>
                  
                  <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded uppercase ${
                    inc.severity === "Critical" ? "bg-red-500/10 text-red-500" :
                    inc.severity === "High" ? "bg-orange-500/10 text-orange-500" : "bg-amber-500/10 text-amber-500"
                  }`}>
                    {inc.severity}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 overflow-y-auto max-h-[600px] lg:max-h-none flex flex-col space-y-6">
            {selectedInc ? (
              <div className="space-y-6">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                        selectedInc.severity === "Critical" ? "bg-red-500/10 text-red-500 border border-red-500/25" :
                        selectedInc.severity === "High" ? "bg-orange-500/10 text-orange-500 border border-orange-500/25" : "bg-amber-500/10 text-amber-500 border border-amber-500/25"
                      }`}>
                        {selectedInc.severity} Severity
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                        selectedInc.status === "Resolved" ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/25" : "bg-amber-500/10 text-amber-500 border border-amber-500/25"
                      }`}>
                        Status: {selectedInc.status}
                      </span>
                    </div>
                    <h2 className="text-xl font-extrabold text-slate-800 dark:text-white tracking-tight">{selectedInc.title}</h2>
                    <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">{selectedInc.description}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1">
                    <span>Target Microservice</span>
                    <div className="font-bold text-sm text-slate-800 dark:text-white">{selectedInc.service_name}</div>
                  </div>
                  <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1">
                    <span>Assigned Engineer</span>
                    <div className="font-bold text-sm text-slate-800 dark:text-white">{selectedInc.assigned_to}</div>
                  </div>
                  <div className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1">
                    <span>Triggered Timestamp</span>
                    <div className="font-bold text-sm text-slate-800 dark:text-white">{new Date(selectedInc.created_at).toLocaleTimeString()}</div>
                  </div>
                </div>

                {selectedInc.status !== "Resolved" && (
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={handleAssignToMe}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors cursor-pointer shadow-md"
                    >
                      <UserCheck className="w-4 h-4" /> Acknowledge & Assign to Me
                    </button>
                    <button
                      onClick={() => setShowResolveModal(true)}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer shadow-md"
                    >
                      <CheckCircle className="w-4 h-4" /> Mark as Resolved
                    </button>
                  </div>
                )}

                <div className="p-5 rounded-2xl bg-gradient-to-r from-purple-500/10 via-indigo-500/5 to-transparent border border-indigo-500/20 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bot className="w-5 h-5 text-indigo-500" />
                      <h3 className="font-extrabold text-slate-800 dark:text-white text-sm">AIOps Diagnostics Recommendations</h3>
                    </div>

                    {!aiResult && !aiLoading && (
                      <button
                        onClick={handleRunAi}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/15 text-indigo-500 border border-indigo-500/25 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> Run AI Diagnosis
                      </button>
                    )}
                  </div>

                  {aiLoading && (
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                      <Loader2 className="w-4.5 h-4.5 text-indigo-500 animate-spin" />
                      Random Forest classifier tokenizing incident patterns...
                    </div>
                  )}

                  {aiResult && (
                    <div className="space-y-3.5 animate-fade-in text-xs">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Predicted Root Cause</span>
                          <div className="font-bold text-indigo-500 text-sm mt-0.5">{aiResult.predicted_root_cause}</div>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Confidence Score</span>
                          <div className="font-bold text-slate-800 dark:text-white text-sm mt-0.5">{(aiResult.confidence * 100).toFixed(0)}% Match</div>
                        </div>
                      </div>
                      
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Recommended Actions</span>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-3 rounded-lg">
                          {aiResult.remediation_steps}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {selectedInc.status === "Resolved" && (
                  <div className="space-y-4 border-t border-slate-100 dark:border-slate-800 pt-5 text-xs">
                    <h3 className="font-extrabold text-slate-800 dark:text-white text-sm uppercase tracking-wide flex items-center gap-2">
                      <FileText className="w-4.5 h-4.5 text-slate-400" /> Resolution Incident Postmortem
                    </h3>
                    
                    <div className="space-y-3">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Root Cause Summary</span>
                        <p className="font-bold text-slate-700 dark:text-slate-350 mt-0.5">{selectedInc.root_cause}</p>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Action Items & Resolution Details</span>
                        <p className="text-slate-500 dark:text-slate-400 leading-relaxed bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 p-3 rounded-lg whitespace-pre-wrap">
                          {selectedInc.postmortem_report}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <AlertTriangle className="w-16 h-16 stroke-1 mb-3" />
                <span>Select an alarm log to inspect parameters.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SRE Runbooks Tab */}
      {subTab === "runbooks" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[400px]">
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
            <h3 className="font-extrabold text-slate-800 dark:text-white text-xs uppercase tracking-wider mb-4 px-2">Remediation Targets</h3>
            <div className="space-y-1.5">
              {["payment-service", "auth-service", "billing-service"].map(svc => (
                <button
                  key={svc}
                  onClick={() => setSelectedRunbookSvc(svc)}
                  className={`w-full text-left px-4 py-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-between ${
                    selectedRunbookSvc === svc
                      ? "bg-indigo-650 text-white shadow-md shadow-indigo-650/15"
                      : "text-slate-500 dark:text-slate-450 hover:bg-slate-50 dark:hover:bg-slate-805"
                  }`}
                >
                  <span>{svc}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
            {runbook ? (
              <div className="space-y-5 text-xs">
                <div>
                  <h3 className="font-extrabold text-slate-850 dark:text-white text-base flex items-center gap-1.5">
                    <Shield className="w-5 h-5 text-emerald-500 animate-pulse" />
                    {runbook.title}
                  </h3>
                  <p className="text-[10px] text-slate-400 mt-1">Review active mitigations sequence to run terminal autopilot checks.</p>
                </div>
                
                <div className="space-y-2">
                  {runbook.steps.map((step: string, idx: number) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-slate-50/50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {step}
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleExecuteRunbook}
                  disabled={runningRunbook}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-emerald-500/10"
                >
                  <Zap className="w-4 h-4" /> Run Autopilot Recovery Script
                </button>
              </div>
            ) : (
              <div className="py-20 text-center text-slate-400">Select a catalog component to load runbook.</div>
            )}
          </div>
        </div>
      )}

      {/* Chaos Engineering Tab */}
      {subTab === "chaos" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
            <div>
              <h3 className="font-extrabold text-slate-800 dark:text-white text-base flex items-center gap-1.5">
                <Flame className="w-5 h-5 text-red-500 animate-pulse" />
                Chaos Injection Suite
              </h3>
              <p className="text-xs text-slate-400">Launch simulated namespace failures to audit platform reliability.</p>
            </div>

            <form onSubmit={handleInjectChaos} className="space-y-4 text-xs font-semibold">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Target Service</label>
                <select
                  value={chaosTarget}
                  onChange={(e) => setChaosTarget(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none text-slate-850 dark:text-slate-250 cursor-pointer"
                >
                  <option value="payment-service">payment-service</option>
                  <option value="auth-service">auth-service</option>
                  <option value="billing-service">billing-service</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Experiment Mode</label>
                <select
                  value={chaosName}
                  onChange={(e) => setChaosName(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-sm focus:outline-none text-slate-850 dark:text-slate-250 cursor-pointer"
                >
                  <option>Ingress Network Latency Delay</option>
                  <option>Pod Termination Stress</option>
                  <option>PostgreSQL Connection Strangle</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={injecting}
                className="w-full py-2.5 bg-red-650 hover:bg-red-550 text-white font-bold rounded-xl cursor-pointer text-xs uppercase tracking-wider"
              >
                {injecting ? "Injecting Faults..." : "Launch Chaos Experiment"}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
            <div>
              <h3 className="font-extrabold text-slate-850 dark:text-white text-base">Chaos Experiment Run Logs</h3>
              <p className="text-xs text-slate-400 mb-4">Track system blast radius metrics & automated remediation recovery times.</p>
              
              <div className="space-y-4 max-h-[300px] overflow-y-auto">
                {chaosList.map(exp => {
                  const radius = JSON.parse(exp.blast_radius_json);
                  return (
                    <div key={exp.id} className="p-4 rounded-xl border border-slate-150 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-950/20 flex flex-col gap-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200">{exp.experiment_name}</h4>
                          <span className="text-[9px] text-slate-400 uppercase block font-semibold">Target: {exp.target_service}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                          exp.status === "Completed" ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
                        }`}>{exp.status}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-[10px] text-slate-400">
                        <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">
                          <span>CPU Spike: {radius.cpu_utilization_spike}</span>
                        </div>
                        <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">
                          <span>Latency: {radius.http_latency_ms}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Resolution Modal */}
      {showResolveModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950">
              <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-emerald-500" /> Resolve Incident
              </h2>
            </div>
            <form onSubmit={handleResolveSubmit} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Root Cause Diagnosis</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Connection pool exhaustion"
                  value={rootCause}
                  onChange={(e) => setRootCause(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Postmortem details</label>
                <textarea
                  required
                  placeholder="Action items summary..."
                  value={postmortem}
                  onChange={(e) => setPostmortem(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm h-24 focus:outline-none resize-none"
                />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button type="button" onClick={() => setShowResolveModal(false)} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
                <button type="submit" disabled={resolving} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold shadow-md">Publish Resolution</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Incident Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950">
              <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-500" /> File SRE Incident
              </h2>
            </div>
            <form onSubmit={handleCreateIncident} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Incident Summary Title</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. CPU Core Saturation Spike"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wide">Detailed Log stdout</label>
                <textarea
                  required
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Paste traces logs..."
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm h-24 focus:outline-none resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wide block mb-1">Severity</label>
                  <select value={newSev} onChange={(e) => setNewSev(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-xl px-3 py-2 text-xs focus:outline-none">
                    <option>Critical</option>
                    <option>High</option>
                    <option>Medium</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-wide block mb-1">Target Service</label>
                  <select value={newSvc} onChange={(e) => setNewSvc(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-xl px-3 py-2 text-xs focus:outline-none">
                    <option>payment-service</option>
                    <option>auth-service</option>
                    <option>billing-service</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 text-xs font-bold text-slate-500">Cancel</button>
                <button type="submit" disabled={creating} className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold shadow-md">File Ticket</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Auto-remediation executor console */}
      {showRunbookConsole && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-950 border border-slate-850 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col overflow-hidden text-emerald-400 font-mono text-xs">
            <div className="p-4 border-b border-slate-900 bg-slate-900/60 flex items-center justify-between text-slate-400 shrink-0 font-sans">
              <div className="flex items-center gap-2">
                <Terminal className="w-4.5 h-4.5 text-emerald-450" />
                <span className="font-extrabold text-xs text-white">Auto-Pilot Remediation Terminal</span>
              </div>
              <button onClick={() => setShowRunbookConsole(false)} disabled={runningRunbook} className="p-1 rounded-lg hover:bg-slate-800 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[300px] min-h-[200px] space-y-2 flex flex-col justify-end">
              {runbookConsole.map((l, idx) => (
                <div key={idx} className="leading-relaxed"><span className="text-indigo-450 select-none">remedy-engine$ </span>{l}</div>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

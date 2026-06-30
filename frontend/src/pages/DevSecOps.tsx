import React, { useEffect, useState } from "react";
import { 
  GitBranch, Play, RefreshCw, Terminal as TermIcon, ShieldAlert,
  CheckCircle, XCircle, Loader2, PlayCircle, Eye, CornerDownLeft,
  ShieldCheck, ShieldX, Sliders, CheckSquare, Square, ArrowRight, Shield, AlertTriangle
} from "lucide-react";
import confetti from "canvas-confetti";
import { api, type PipelineRun, type SbomPackage } from "../api";
import { useWebSocket } from "../contexts/WebSocketContext";
import { useToast } from "../contexts/ToastContext";

interface DevSecOpsProps {
  initialSubTab?: "orchestrator" | "release_gates";
}

export default function DevSecOps({ initialSubTab }: DevSecOpsProps) {
  const toast = useToast();
  const [subTab, setSubTab] = useState<"orchestrator" | "release_gates">(initialSubTab || "orchestrator");

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);
  const [pipelines, setPipelines] = useState<PipelineRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPipe, setSelectedPipe] = useState<PipelineRun | null>(null);
  const [activeStep, setActiveStep] = useState<string>("checkout");
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  const { subscribe } = useWebSocket();

  // Release Gates Specific States
  const [canarySplit, setCanarySplit] = useState<number>(10);
  const [approvedGates, setApprovedGates] = useState<string[]>(["unit_tests", "opa_policy"]);
  const [isPromoted, setIsPromoted] = useState(false);
  const [vulnerabilities, setVulnerabilities] = useState<any[]>([]);
  const [selectedSvcSbom, setSelectedSvcSbom] = useState<string>("payment-service");
  const [sbomList, setSbomList] = useState<SbomPackage[]>([]);
  const [loadingSbom, setLoadingSbom] = useState(false);

  // Load pipeline history
  async function fetchPipelines(selectFirst = false) {
    try {
      const data = await api.getPipelines();
      setPipelines(data);
      if (data.length > 0 && (selectFirst || !selectedPipe)) {
        setSelectedPipe(data[0]);
      }
    } catch (err) {
      console.error("Error loading pipeline data", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchPipelines(true);
    fetchSecurityData();
  }, []);

  // Fetch security/SBOM list
  async function fetchSecurityData() {
    try {
      const vulns = await api.getVulnerabilities();
      setVulnerabilities(vulns);
    } catch (e) {
      console.error(e);
    }
  }

  // Subscribe to WebSocket pipeline and logs updates
  useEffect(() => {
    const unsubPipeline = subscribe("pipeline", (updated: any) => {
      setPipelines(prev => {
        // If pipeline is not in the list, prepend it, otherwise update it
        const exists = prev.some(p => p.id === updated.id);
        if (!exists) {
          const newPipe: PipelineRun = {
            id: updated.id,
            service_name: updated.service_name,
            branch: updated.branch,
            commit_hash: updated.commit_hash,
            status: updated.status,
            triggered_by: "GitOps agent",
            steps_json: JSON.stringify(updated.steps),
            created_at: new Date().toISOString()
          };
          if (!selectedPipe) setSelectedPipe(newPipe);
          return [newPipe, ...prev];
        }
        return prev.map(p => p.id === updated.id ? { 
          ...p, 
          status: updated.status, 
          steps_json: JSON.stringify(updated.steps),
          finished_at: updated.finished_at 
        } : p);
      });

      if (selectedPipe && selectedPipe.id === updated.id) {
        setSelectedPipe(prev => prev ? { 
          ...prev, 
          status: updated.status, 
          steps_json: JSON.stringify(updated.steps),
          finished_at: updated.finished_at 
        } : null);
      }
    });

    const unsubLogs = subscribe("pipeline_logs", (logData: any) => {
      if (selectedPipe && selectedPipe.id === logData.pipeline_id && activeStep === logData.step) {
        setConsoleLogs(logData.logs);
      }
    });

    return () => {
      unsubPipeline();
      unsubLogs();
    };
  }, [subscribe, selectedPipe, activeStep]);

  // Load logs for selected step (HTTP fallback / initial fetch)
  useEffect(() => {
    if (!selectedPipe || subTab !== "orchestrator") return;
    
    async function loadLogs() {
      setLogsLoading(true);
      try {
        const res = await api.getPipelineLogs(selectedPipe!.id, activeStep);
        setConsoleLogs(res.logs);
      } catch (err) {
        setConsoleLogs(["Waiting for logs to stream from WebSocket agent..."]);
      } finally {
        setLogsLoading(false);
      }
    }
    loadLogs();
  }, [selectedPipe, activeStep, subTab]);

  // Fetch SBOM packages when selected service updates
  useEffect(() => {
    if (subTab === "release_gates" && selectedSvcSbom) {
      loadSbom();
    }
  }, [subTab, selectedSvcSbom]);

  async function loadSbom() {
    setLoadingSbom(true);
    try {
      const sbom = await api.getSbom(selectedSvcSbom);
      setSbomList(sbom);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingSbom(false);
    }
  }

  // Triggering Build Pipelines
  const handleTriggerBuild = async (serviceName: string) => {
    try {
      const run = await api.triggerPipeline(serviceName);
      setSelectedPipe(run);
      setActiveStep("checkout");
      fetchPipelines();
      toast.success(`Pipeline build triggered successfully for ${serviceName}!`);
    } catch (err) {
      toast.error("Error triggering build");
    }
  };

  const handleRollback = async (serviceName: string) => {
    if (!confirm(`Are you sure you want to trigger a GitOps rollback for ${serviceName}?`)) return;
    try {
      const run = await api.rollbackPipeline(serviceName);
      setSelectedPipe(run);
      setActiveStep("checkout");
      fetchPipelines();
      toast.success(`GitOps rollback successfully triggered for ${serviceName}!`);
    } catch (err) {
      toast.error("Error triggering rollback");
    }
  };

  const toggleGate = (gateId: string) => {
    setApprovedGates(prev => 
      prev.includes(gateId) ? prev.filter(id => id !== gateId) : [...prev, gateId]
    );
  };

  const handlePromoteBuild = () => {
    if (approvedGates.length < 3) return;
    setIsPromoted(true);
    confetti({
      particleCount: 150,
      spread: 80,
      origin: { y: 0.6 }
    });
    setTimeout(() => setIsPromoted(false), 5000);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-500/30 border-t-indigo-600 animate-spin"></div>
          <span className="text-slate-400 text-sm font-semibold">Synchronising pipeline histories...</span>
        </div>
      </div>
    );
  }

  // Get status of pipeline steps from json
  const getStepStatus = (pipe: PipelineRun, stepName: string): string => {
    try {
      const steps = JSON.parse(pipe.steps_json);
      return steps[stepName] || "Pending";
    } catch (e) {
      return "Pending";
    }
  };

  const stepsList = [
    { key: "checkout", label: "Git Checkout" },
    { key: "sonar_scan", label: "SonarQube Scan" },
    { key: "trivy_scan", label: "Trivy Vulnerabilities" },
    { key: "unit_tests", label: "Unit Tests" },
    { key: "docker_build", label: "Docker Build" },
    { key: "kubernetes_deploy", label: "ArgoCD Deploy" }
  ];

  return (
    <div className="space-y-6 h-full flex flex-col animate-fade-in pb-8">
      {/* Title Header with Subtabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">DevSecOps Orchestrator</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Monitor secure pipelines, static analysis status, and image vulnerability scoring.</p>
        </div>

        {/* Tab switcher */}
        <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/60 dark:border-slate-800">
          <button
            onClick={() => setSubTab("orchestrator")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              subTab === "orchestrator"
                ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            Pipeline Orchestrator
          </button>
          <button
            onClick={() => setSubTab("release_gates")}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              subTab === "release_gates"
                ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            Deployment & Release Gates
          </button>
        </div>
      </div>

      {subTab === "orchestrator" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0 flex-grow">
          {/* Left Side: Pipeline runs history list */}
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col max-h-[400px] lg:max-h-none">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 flex items-center justify-between shrink-0">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Build History</span>
              <button 
                onClick={() => fetchPipelines()}
                className="p-1 text-slate-400 hover:text-slate-650 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 animate-hover-spin" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto flex-grow">
              {pipelines.map((pipe) => (
                <button
                  key={pipe.id}
                  onClick={() => setSelectedPipe(pipe)}
                  className={`w-full p-4 text-left flex items-start justify-between border-l-4 transition-all cursor-pointer ${
                    selectedPipe?.id === pipe.id 
                      ? "bg-indigo-500/5 border-l-indigo-500" 
                      : "border-l-transparent hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-800 dark:text-slate-200">{pipe.service_name}</span>
                      <span className="text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-500 dark:text-slate-400 font-mono">
                        {pipe.commit_hash}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                      <span>{pipe.branch}</span>
                      <span>•</span>
                      <span>By {pipe.triggered_by}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {pipe.status === "Success" && <CheckCircle className="w-4.5 h-4.5 text-emerald-500" />}
                    {pipe.status === "Failed" && <XCircle className="w-4.5 h-4.5 text-red-500" />}
                    {pipe.status === "Running" && <Loader2 className="w-4.5 h-4.5 text-indigo-500 animate-spin" />}
                    {pipe.status === "Pending" && <PlayCircle className="w-4.5 h-4.5 text-slate-300" />}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Right Side: Step logs and Visual pipeline */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 overflow-y-auto max-h-[600px] lg:max-h-none flex flex-col space-y-6">
            {selectedPipe ? (
              <div className="space-y-6 flex flex-col h-full min-h-0">
                
                {/* Pipeline header actions */}
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 shrink-0">
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-800 dark:text-white">
                      Pipeline #{selectedPipe.id}: {selectedPipe.service_name}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Commit {selectedPipe.commit_hash} • Triggered by {selectedPipe.triggered_by}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleTriggerBuild(selectedPipe.service_name)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" /> Trigger Build
                    </button>
                    <button
                      onClick={() => handleRollback(selectedPipe.service_name)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/15 text-red-500 text-xs font-bold border border-red-500/25 transition-colors cursor-pointer"
                    >
                      <CornerDownLeft className="w-3.5 h-3.5" /> Rollback
                    </button>
                  </div>
                </div>

                {/* Steps Visualizer */}
                <div className="grid grid-cols-2 md:grid-cols-6 gap-2 shrink-0">
                  {stepsList.map((step) => {
                    const st = getStepStatus(selectedPipe, step.key);
                    const isCurrent = activeStep === step.key;
                    
                    return (
                      <button
                        key={step.key}
                        onClick={() => setActiveStep(step.key)}
                        className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-2 cursor-pointer ${
                          isCurrent 
                            ? "ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-slate-900 border-indigo-500 bg-indigo-500/5" 
                            : "border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        }`}
                      >
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 line-clamp-1">{step.label}</span>
                        
                        {st === "Success" && <CheckCircle className="w-5 h-5 text-emerald-500" />}
                        {st === "Failed" && <XCircle className="w-5 h-5 text-red-500" />}
                        {st === "Running" && <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />}
                        {st === "Pending" && <PlayCircle className="w-5 h-5 text-slate-300" />}
                      </button>
                    );
                  })}
                </div>

                {/* Live Terminal Logger Console */}
                <div className="flex-grow min-h-[250px] bg-slate-950 border border-slate-900 rounded-xl p-4 font-mono text-xs flex flex-col overflow-hidden shadow-inner">
                  <div className="flex items-center justify-between text-slate-500 border-b border-slate-900 pb-2 mb-3 shrink-0">
                    <div className="flex items-center gap-2">
                      <TermIcon className="w-4 h-4 text-indigo-400" />
                      <span>EPDMS Terminal - Step: {activeStep}</span>
                    </div>
                    <span className="text-[10px] uppercase font-bold tracking-wide">Output Logs</span>
                  </div>

                  <div className="flex-grow overflow-y-auto space-y-1.5 text-slate-300 pr-2 select-text selection:bg-indigo-500/35 selection:text-white">
                    {logsLoading ? (
                      <div className="flex items-center justify-center h-full gap-2 text-slate-500">
                        <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                        Loading pipeline stdout logs...
                      </div>
                    ) : (
                      consoleLogs.map((logLine, idx) => {
                        let color = "text-slate-300";
                        if (logLine.includes("ERROR") || logLine.includes("Critical") || logLine.includes("Failed")) color = "text-red-400 font-bold";
                        if (logLine.includes("Success") || logLine.includes("PASSED") || logLine.includes("successful") || logLine.includes("rollout status")) color = "text-emerald-400";
                        if (logLine.includes("INFO") || logLine.includes("checkout complete")) color = "text-indigo-400";
                        
                        return (
                          <div key={idx} className={`leading-relaxed whitespace-pre-wrap ${color}`}>
                            <span className="text-slate-600 select-none mr-2">[{idx + 1}]</span>
                            {logLine}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <TermIcon className="w-16 h-16 stroke-1 mb-3" />
                <span>Select a pipeline build history log.</span>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Deployment & Release Gates Panel */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-12">
          
          {/* Release Promotion & Canary sliders (Left 5 Columns) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Canary traffic split */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
              <div>
                <h3 className="font-extrabold text-slate-800 dark:text-white text-base flex items-center gap-1.5">
                  <Sliders className="w-5 h-5 text-indigo-500" />
                  ArgoCD Canary Traffic Split
                </h3>
                <p className="text-xs text-slate-400">Control real-time weight splitting between stable and canary replica versions.</p>
              </div>

              {/* Slider Visualizer */}
              <div className="space-y-4 pt-2">
                <div className="flex justify-between text-xs font-extrabold">
                  <span className="text-emerald-500">Stable: {100 - canarySplit}%</span>
                  <span className="text-indigo-500">Canary (v2): {canarySplit}%</span>
                </div>

                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={canarySplit}
                  onChange={(e) => setCanarySplit(Number(e.target.value))}
                  className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500 focus:outline-none"
                />

                <div className="h-6 w-full rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-150 dark:border-slate-800 flex overflow-hidden text-[9px] font-bold text-center">
                  <div 
                    style={{ width: `${100 - canarySplit}%` }} 
                    className="bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center transition-all duration-300 border-r border-slate-200 dark:border-slate-800"
                  >
                    Stable: {100 - canarySplit}%
                  </div>
                  <div 
                    style={{ width: `${canarySplit}%` }} 
                    className="bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center transition-all duration-300"
                  >
                    {canarySplit > 0 && `Canary: ${canarySplit}%`}
                  </div>
                </div>
              </div>

              <button className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs uppercase tracking-wider rounded-xl cursor-pointer">
                Commit GitOps Routing Weight
              </button>
            </div>

            {/* Manual Release Approval Gates */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
              <div>
                <h3 className="font-extrabold text-slate-800 dark:text-white text-base flex items-center gap-1.5">
                  <CheckSquare className="w-5 h-5 text-indigo-500" />
                  Manual Release Approval Gates
                </h3>
                <p className="text-xs text-slate-400">Promote release build to Production. Requires all gates verified.</p>
              </div>

              <div className="space-y-3">
                {[
                  { id: "unit_tests", label: "1. Unit & Quality Gates Passed", desc: "SonarQube coverage checks completed." },
                  { id: "opa_policy", label: "2. OPA Policy Compliant", desc: "Rego compliance audits verified." },
                  { id: "sec_approval", label: "3. DevSecOps Sign-off", desc: "Manual authorization required." }
                ].map(gate => {
                  const isChecked = approvedGates.includes(gate.id);
                  return (
                    <button
                      key={gate.id}
                      onClick={() => toggleGate(gate.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex gap-3 items-start ${
                        isChecked 
                          ? "border-emerald-500 bg-emerald-500/5 text-slate-800 dark:text-slate-200" 
                          : "border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      <span className="shrink-0 mt-0.5">
                        {isChecked ? (
                          <CheckCircle className="w-5 h-5 text-emerald-500" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-300 dark:text-slate-700" />
                        )}
                      </span>
                      <div className="space-y-0.5">
                        <span className="font-bold text-xs">{gate.label}</span>
                        <p className="text-[10px] text-slate-400">{gate.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                onClick={handlePromoteBuild}
                disabled={approvedGates.length < 3}
                className={`w-full py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                  approvedGates.length === 3 
                    ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-650/10" 
                    : "bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed"
                }`}
              >
                {isPromoted ? "🎉 Build Promoted to Production!" : "Approve & Promote Release"}
              </button>
            </div>

          </div>

          {/* Trivy Vulnerabilities & SBOM Viewer (Right 7 Columns) */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="font-extrabold text-slate-800 dark:text-white text-base flex items-center gap-1.5">
                    <ShieldCheck className="w-5 h-5 text-emerald-500" />
                    Trivy container CVE Scanner & SBOM
                  </h3>
                  <p className="text-xs text-slate-400">Software Bill of Materials (SBOM) and package vulnerability metrics.</p>
                </div>
                
                <select
                  value={selectedSvcSbom}
                  onChange={(e) => setSelectedSvcSbom(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-xs font-bold focus:outline-none cursor-pointer"
                >
                  <option value="payment-service">payment-service</option>
                  <option value="auth-service">auth-service</option>
                  <option value="billing-service">billing-service</option>
                </select>
              </div>

              {/* Trivy Score summary cards */}
              {vulnerabilities.find(v => v.service_name === selectedSvcSbom) && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">CVE Vulnerabilities</span>
                    <div className="text-lg font-black text-slate-800 dark:text-white">
                      {vulnerabilities.find(v => v.service_name === selectedSvcSbom).total_vulnerabilities} Detected
                    </div>
                  </div>

                  <div className="flex gap-3 text-center text-[10px] font-bold">
                    <div className="px-2.5 py-1 rounded bg-red-500/10 text-red-500">
                      <div>CRITICAL</div>
                      <div className="text-xs font-black">{vulnerabilities.find(v => v.service_name === selectedSvcSbom).critical || 0}</div>
                    </div>
                    <div className="px-2.5 py-1 rounded bg-orange-500/10 text-orange-500">
                      <div>HIGH</div>
                      <div className="text-xs font-black">{vulnerabilities.find(v => v.service_name === selectedSvcSbom).high || 0}</div>
                    </div>
                    <div className="px-2.5 py-1 rounded bg-amber-500/10 text-amber-500">
                      <div>MEDIUM</div>
                      <div className="text-xs font-black">{vulnerabilities.find(v => v.service_name === selectedSvcSbom).medium || 0}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* SBOM package list */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">Package Dependencies Tree</h4>
                
                {loadingSbom ? (
                  <div className="py-12 text-center text-slate-400 text-xs font-semibold flex items-center justify-center gap-2">
                    <Loader2 className="w-4.5 h-4.5 animate-spin text-indigo-500" />
                    Analyzing SBOM manifest...
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {sbomList.length === 0 ? (
                      <div className="p-4 text-center text-slate-400">No dependency records found.</div>
                    ) : (
                      sbomList.map(pkg => (
                        <div key={pkg.id} className="p-3.5 flex justify-between items-center bg-slate-50/20 hover:bg-slate-50/50 dark:hover:bg-slate-800/15">
                          <div className="space-y-0.5">
                            <span className="font-bold text-slate-700 dark:text-slate-200">{pkg.package_name}</span>
                            <div className="text-[9px] text-slate-400 font-semibold uppercase">
                              Version: {pkg.version} • License: {pkg.license}
                            </div>
                          </div>
                          
                          <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                            pkg.vulnerability_count === 0 
                              ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" 
                              : "bg-red-500/10 text-red-500 border border-red-500/20 animate-pulse"
                          }`}>
                            {pkg.vulnerability_count === 0 ? "Compliant" : `${pkg.vulnerability_count} CVEs`}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

            </div>

            <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/20 text-[10px] text-slate-400 leading-relaxed mt-6">
              🛡️ Scopes verified by Trivy filesystem analyzer and OPA agent policies in Git repository config files.
            </div>
          </div>

        </div>
      )}

    </div>
  );
}

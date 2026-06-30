import React, { useEffect, useState } from "react";
import { 
  Bot, ShieldAlert, Cpu, Sparkles, Send, RefreshCw, CheckCircle, 
  HelpCircle, Eye, AlertOctagon, Info, ToggleLeft, ToggleRight,
  Terminal, Code, AlertTriangle, FileText, ChevronDown, CheckCircle2
} from "lucide-react";
import { api, type AnomalyAlert, type Incident } from "../api";
import { useToast } from "../contexts/ToastContext";

interface AIOpsProps {
  initialTab?: "classifier" | "nlp";
}

export default function AIOps({ initialTab }: AIOpsProps) {
  const toast = useToast();
  const [tab, setTab] = useState<"classifier" | "nlp">(initialTab || "classifier");
  const [anomalies, setAnomalies] = useState<AnomalyAlert[]>([]);
  const [logText, setLogText] = useState("");
  const [targetSvc, setTargetSvc] = useState("payment-service");
  const [analysing, setAnalysing] = useState(false);
  const [analysedResult, setAnalysedResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // NLP Generator States
  const [prompt, setPrompt] = useState("");
  const [generatingIac, setGeneratingIac] = useState(false);
  const [iacOutput, setIacOutput] = useState<any>(null);

  // AI Postmortem States
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [selectedPostmortemInc, setSelectedPostmortemInc] = useState<Incident | null>(null);
  const [generatingPostmortem, setGeneratingPostmortem] = useState(false);
  const [postmortemReport, setPostmortemReport] = useState<string>("");

  useEffect(() => {
    if (initialTab) {
      setTab(initialTab);
    }
  }, [initialTab]);

  async function loadData() {
    try {
      const [anomData, incs] = await Promise.all([
        api.getAnomalies(),
        api.getIncidents()
      ]);
      setAnomalies(anomData);
      
      const resolved = incs.filter(i => i.status === "Resolved");
      setIncidents(resolved);
      if (resolved.length > 0) {
        setSelectedPostmortemInc(resolved[0]);
        generateMockPostmortem(resolved[0]);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const handlePredictAnomaly = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logText.trim()) return;

    setAnalysing(true);
    setAnalysedResult(null);
    try {
      const res = await api.analyzeLog(logText, targetSvc);
      setTimeout(() => {
        setAnalysedResult(res);
        setAnalysing(false);
        api.getAnomalies().then(data => setAnomalies(data));
        toast.success("Log message analyzed successfully by Isolation Forest.");
      }, 1500);
    } catch (e) {
      setAnalysing(false);
      toast.error("Failed to analyze log");
    }
  };

  const handleConfirmFalsePositive = async (anomId: number, currentVal: boolean) => {
    try {
      await api.confirmAnomaly(anomId, !currentVal);
      const data = await api.getAnomalies();
      setAnomalies(data);
      toast.success(`Anomaly alert verification status updated.`);
    } catch (e) {
      toast.error("Failed to flag false positive");
    }
  };

  const handleGenerateIac = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setGeneratingIac(true);
    setIacOutput(null);

    try {
      const type = prompt.toLowerCase().includes("postgres") || prompt.toLowerCase().includes("database") || prompt.toLowerCase().includes("db") 
        ? "terraform" 
        : "kubernetes";
      const res = await api.generateAiYaml(type, prompt);
      const filename = type === "terraform" ? "postgres-db.tf" : "k8s-pod.yaml";
      const lang = type === "terraform" ? "hcl" : "yaml";
      
      setIacOutput({
        code: res.output,
        filename,
        lang
      });
      toast.success("Infrastructure configuration code generated!");
    } catch (err) {
      toast.error("Failed to generate infrastructure config");
    } finally {
      setGeneratingIac(false);
    }
  };

  const generateMockPostmortem = async (inc: Incident) => {
    setGeneratingPostmortem(true);
    try {
      const res = await api.generatePostmortem(inc.id);
      setPostmortemReport(res.report);
      toast.success("AI postmortem report generated successfully.");
    } catch (err) {
      toast.error("Failed to generate postmortem report");
    } finally {
      setGeneratingPostmortem(false);
    }
  };

  const presetLogs = [
    {
      title: "OOM Java Crash (Anomaly)",
      message: "CRITICAL - OutOfMemoryError: Java heap space in payment-service thread 42. PermGen full.",
      svc: "payment-service"
    },
    {
      title: "DB Pool Timeout (Anomaly)",
      message: "ERROR - Failed to obtain connection from PostgreSQL pool after 30000ms. Pool saturated.",
      svc: "payment-service"
    },
    {
      title: "API Endpoint Call (Normal)",
      message: "INFO - GET /api/v1/catalog/services returned 200 OK in 14ms. User: admin",
      svc: "auth-service"
    }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-500/30 border-t-indigo-600 animate-spin"></div>
          <span className="text-slate-400 text-sm font-semibold">Tuning AIOps isolation forest parameters...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">AIOps Observability Hub</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Analyze unstructured service logs, run natural-language-to-IaC queries, and generate SRE postmortems.</p>
        </div>
        
        <div className="flex items-center gap-3 self-start md:self-auto">
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/60 dark:border-slate-805">
            <button
              onClick={() => setTab("classifier")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                tab === "classifier"
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-850 dark:hover:text-slate-250"
              }`}
            >
              Log Outlier Classifier
            </button>
            <button
              onClick={() => setTab("nlp")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                tab === "nlp"
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-850 dark:hover:text-slate-250"
              }`}
            >
              NLP IaC Generator
            </button>
          </div>

          <button
            onClick={() => loadData()}
            className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 hover:text-slate-650 cursor-pointer shadow-sm"
          >
            <RefreshCw className="w-4.5 h-4.5" />
          </button>
        </div>
      </div>

      {/* ML Risk Score Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3 relative overflow-hidden">
          <div className="absolute top-2 right-2 p-1.5 bg-indigo-500/10 text-indigo-500 rounded-lg">
            <Cpu className="w-4.5 h-4.5" />
          </div>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Deployment Risk Index</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-850 dark:text-white">12.4%</span>
            <span className="text-[9px] font-bold uppercase text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded">Low Risk</span>
          </div>
          <div className="w-full h-1 bg-slate-100 dark:bg-slate-800 rounded">
            <div className="h-full bg-emerald-500 w-[12%] rounded"></div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3 relative overflow-hidden">
          <div className="absolute top-2 right-2 p-1.5 bg-indigo-500/10 text-indigo-500 rounded-lg">
            <AlertTriangle className="w-4.5 h-4.5" />
          </div>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Cascading Outage Risk</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-850 dark:text-white">48.6%</span>
            <span className="text-[9px] font-bold uppercase text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded">Medium Risk</span>
          </div>
          <div className="w-full h-1 bg-slate-100 dark:bg-slate-800 rounded">
            <div className="h-full bg-amber-500 w-[48%] rounded"></div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3 relative overflow-hidden">
          <div className="absolute top-2 right-2 p-1.5 bg-indigo-500/10 text-indigo-500 rounded-lg">
            <Bot className="w-4.5 h-4.5" />
          </div>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Autopilot Remediation Status</span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-500">Active</span>
            <span className="text-[9px] font-bold uppercase text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded">99.8% MTTR Efficiency</span>
          </div>
          <div className="w-full h-1 bg-slate-100 dark:bg-slate-800 rounded">
            <div className="h-full bg-emerald-500 w-full rounded"></div>
          </div>
        </div>
      </div>

      {tab === "nlp" ? (
        /* NLP to IaC Compiler View */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
          <div>
            <h3 className="font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
              <Terminal className="w-5 h-5 text-indigo-500" />
              Natural Language Infrastructure Generator
            </h3>
            <p className="text-xs text-slate-400">Describe infrastructure targets in plain English to compile YAML/Terraform specs.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <form onSubmit={handleGenerateIac} className="space-y-4 text-xs font-semibold">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Infrastructure Query Prompt</label>
                  <input
                    type="text"
                    required
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g. Create a secure namespace with istio-injection enabled"
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 focus:outline-none text-slate-850 dark:text-slate-200"
                  />
                </div>

                <button
                  type="submit"
                  disabled={generatingIac}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-600/10"
                >
                  {generatingIac ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Generating Manifest...
                    </>
                  ) : "Compile Infrastructure File"}
                </button>
              </form>

              {/* Prompt Presets */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Diagnostic Presets</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPrompt("create a secure namespace with istio-injection enabled")}
                    className="text-[9px] bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 border border-slate-150 dark:border-slate-805 rounded-lg px-2.5 py-1.5 text-slate-500 font-bold cursor-pointer"
                  >
                    K8s Secure Namespace
                  </button>
                  <button
                    onClick={() => setPrompt("provision a postgres database in dev environment")}
                    className="text-[9px] bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 border border-slate-150 dark:border-slate-805 rounded-lg px-2.5 py-1.5 text-slate-500 font-bold cursor-pointer"
                  >
                    Terraform RDS DB module
                  </button>
                </div>
              </div>
            </div>

            {/* Output code block */}
            <div className="h-full min-h-[250px] flex flex-col">
              {iacOutput ? (
                <div className="p-4 rounded-xl border border-indigo-500/20 bg-slate-950 text-slate-350 space-y-2 animate-fade-in font-mono text-[10px] flex-grow flex flex-col justify-between">
                  <div className="flex justify-between items-center text-slate-500 border-b border-slate-900 pb-2 mb-2 font-sans text-[9px] font-bold shrink-0">
                    <span className="flex items-center gap-1">
                      <Code className="w-3.5 h-3.5 text-indigo-500" />
                      File: {iacOutput.filename}
                    </span>
                    <span className="uppercase text-slate-400 bg-indigo-500/10 px-1.5 py-0.5 rounded">{iacOutput.lang}</span>
                  </div>
                  <pre className="overflow-y-auto leading-relaxed flex-grow whitespace-pre-wrap select-text max-h-[200px]">{iacOutput.code}</pre>
                </div>
              ) : (
                <div className="border border-dashed border-slate-205 dark:border-slate-800 rounded-xl flex flex-col items-center justify-center text-slate-400 p-6 flex-grow text-xs">
                  <Code className="w-10 h-10 stroke-1 mb-2 text-slate-300" />
                  <span>Your generated Kubernetes or Terraform IaC file will appear here.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Log Anomaly Classifier View */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
            <div>
              <h3 className="font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                <Bot className="w-5 h-5 text-indigo-500 animate-bounce" />
                Log Anomaly Outlier Classifier
              </h3>
              <p className="text-xs text-slate-400">Classify raw microservice logs stdout against isolated anomalous patterns.</p>
            </div>

            <form onSubmit={handlePredictAnomaly} className="space-y-4 text-xs font-semibold">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Target Service</label>
                <select
                  value={targetSvc}
                  onChange={(e) => setTargetSvc(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-850 dark:text-slate-200 cursor-pointer"
                >
                  <option value="payment-service">payment-service</option>
                  <option value="auth-service">auth-service</option>
                  <option value="billing-service">billing-service</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">Log line stdout</label>
                <textarea
                  required
                  value={logText}
                  onChange={(e) => setLogText(e.target.value)}
                  placeholder="Paste log output here..."
                  className="w-full bg-slate-950 border border-slate-900 rounded-xl p-4 text-[11px] font-mono text-slate-200 focus:outline-none focus:border-indigo-500 h-24 resize-none shadow-inner"
                />
              </div>

              <button
                type="submit"
                disabled={analysing}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold uppercase tracking-wider cursor-pointer text-xs"
              >
                {analysing ? "Classifying Outliers..." : "Run ML Outlier check"}
              </button>
            </form>

            {/* Presets */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-105 dark:border-slate-800">
              {presetLogs.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setLogText(p.message);
                    setTargetSvc(p.svc);
                  }}
                  className="text-[9px] bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 border border-slate-150 dark:border-slate-805 rounded-lg px-2 py-1 text-slate-500 font-semibold cursor-pointer"
                >
                  {p.title}
                </button>
              ))}
            </div>

            {analysedResult && (
              <div className="p-4 rounded-xl border border-indigo-500/20 bg-indigo-500/5 space-y-3 animate-fade-in text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 dark:text-white">Analysis Status</span>
                  <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                    analysedResult.is_anomaly ? "bg-red-500/10 text-red-500 border border-red-500/20" : "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                  }`}>
                    {analysedResult.is_anomaly ? "Anomaly Alert Flagged" : "Normal logs"}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  Score: {analysedResult.anomaly_score} / 1.0 (Isolation Forest classifier engine)
                </div>
                {analysedResult.is_anomaly && (
                  <p className="p-3 bg-slate-950 border border-slate-900 rounded-lg font-mono text-[9px] text-slate-350 leading-relaxed">
                    {analysedResult.recommended_action}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 shrink-0">
              <h3 className="font-extrabold text-slate-800 dark:text-white">Active Anomalies Log</h3>
              <p className="text-xs text-slate-400">ML classified outlier occurrences captured in system outputs.</p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto flex-grow max-h-[400px] lg:max-h-[500px] p-2 space-y-3">
              {anomalies.map((anom) => (
                <div key={anom.id} className="p-4 rounded-xl border border-slate-100 dark:border-slate-800/80 space-y-3 pt-4 first:pt-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-800 dark:text-slate-200">{anom.service_name}</span>
                        <span className="text-[10px] bg-red-500/10 text-red-500 font-extrabold px-1.5 py-0.5 rounded">
                          Score: {anom.anomaly_score}
                        </span>
                      </div>
                      <span className="text-[9px] text-slate-400 font-semibold uppercase tracking-wider block">
                        Captured: {new Date(anom.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    
                    <button
                      onClick={() => handleConfirmFalsePositive(anom.id, anom.is_false_positive)}
                      className={`flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded border transition-colors cursor-pointer ${
                        anom.is_false_positive
                          ? "bg-slate-100 dark:bg-slate-800 border-transparent text-slate-450"
                          : "bg-red-500/10 hover:bg-red-500/15 border-red-500/20 text-red-500"
                      }`}
                    >
                      {anom.is_false_positive ? "Flagged: False Positive" : "Flag as False Positive"}
                    </button>
                  </div>

                  <p className="p-3 bg-slate-950 border border-slate-900 rounded-lg font-mono text-[10px] text-slate-350 leading-relaxed break-all select-text">
                    {anom.message}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Dynamic SRE postmortem reports list (Show showback summary of outages) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-extrabold text-slate-800 dark:text-white text-base flex items-center gap-1.5">
              <FileText className="w-5 h-5 text-indigo-500" />
              SRE Postmortem Auto-Generator
            </h3>
            <p className="text-xs text-slate-400">Generate executive outage logs, incident summaries and timelines using LLMs.</p>
          </div>

          <div className="relative shrink-0 w-full md:w-64">
            <select
              value={selectedPostmortemInc?.id || ""}
              onChange={(e) => {
                const inc = incidents.find(i => i.id === Number(e.target.value));
                if (inc) {
                  setSelectedPostmortemInc(inc);
                  generateMockPostmortem(inc);
                }
              }}
              className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer pr-8 appearance-none font-bold animate-pulse-subtle"
            >
              {incidents.map(inc => (
                <option key={inc.id} value={inc.id}>{inc.title}</option>
              ))}
              {incidents.length === 0 && <option value="">No resolved incidents cataloged.</option>}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="p-6">
          {generatingPostmortem ? (
            <div className="py-12 text-center text-slate-450 text-xs font-semibold flex items-center justify-center gap-2">
              <RefreshCw className="w-4.5 h-4.5 animate-spin text-indigo-500" />
              Summarizing incident timelines using LLM...
            </div>
          ) : (
            postmortemReport ? (
              <div className="p-5 bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800 rounded-2xl max-w-4xl mx-auto text-xs leading-relaxed text-slate-700 dark:text-slate-300 select-text font-sans">
                {postmortemReport.split("\n").map((line, idx) => {
                  if (line.startsWith("# ")) {
                    return <h2 key={idx} className="text-lg font-black text-slate-800 dark:text-white tracking-tight mb-3 mt-1 pb-1 border-b border-slate-200 dark:border-slate-800">{line.replace("# ", "")}</h2>;
                  }
                  if (line.startsWith("## ")) {
                    return <h3 key={idx} className="text-sm font-extrabold text-slate-800 dark:text-white mt-4 mb-2">{line.replace("## ", "")}</h3>;
                  }
                  if (line.startsWith("* ")) {
                    return (
                      <div key={idx} className="flex items-start gap-2 pl-4 py-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0 mt-1.5"></span>
                        <span>{line.replace("* ", "")}</span>
                      </div>
                    );
                  }
                  if (line.startsWith("- ")) {
                    return (
                      <div key={idx} className="flex items-start gap-2 pl-4 py-0.5 font-semibold text-indigo-550 dark:text-indigo-400">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 mt-1.5"></span>
                        <span>{line.replace("- ", "")}</span>
                      </div>
                    );
                  }
                  return <p key={idx} className="mb-2 leading-relaxed whitespace-pre-wrap">{line}</p>;
                })}
              </div>
            ) : (
              <div className="py-8 text-center text-slate-400 text-xs">Select an incident above to generate an SRE postmortem.</div>
            )
          )}
        </div>
      </div>

    </div>
  );
}

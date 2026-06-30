import React, { useEffect, useState } from "react";
import { 
  ShieldCheck, Search, ToggleLeft, ToggleRight, Database, 
  Activity, RefreshCw, Globe, Server, CheckCircle2, AlertTriangle, FileText,
  Users, Lock, ShieldAlert, Key, ClipboardList, CheckSquare, Plus, Trash2
} from "lucide-react";
import { api, type AuditLog, type FeatureFlag, type VaultSecret, type OpaPolicy } from "../api";

interface EnterpriseConsoleProps {
  initialSection?: string;
}

export default function EnterpriseConsole({ initialSection }: EnterpriseConsoleProps) {
  const [section, setSection] = useState(initialSection || "flags");
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [drStatus, setDrStatus] = useState<any>(null);
  const [secrets, setSecrets] = useState<VaultSecret[]>([]);
  const [policies, setPolicies] = useState<OpaPolicy[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [refreshingDr, setRefreshingDr] = useState(false);

  // Users and Teams local states
  const [users, setUsers] = useState<any[]>([
    { id: 1, username: "admin", email: "platform-admin@epdms.internal", role: "Platform Admin", department: "Platform Engineering", mfa: true },
    { id: 2, username: "sre", email: "sre-lead@epdms.internal", role: "SRE Engineer", department: "Operations & SRE", mfa: false },
    { id: 3, username: "developer", email: "senior-dev@epdms.internal", role: "Developer", department: "Core Product", mfa: false },
    { id: 4, username: "secops", email: "security-sec@epdms.internal", role: "Security Engineer", department: "Cyber Security", mfa: true }
  ]);
  const [teams, setTeams] = useState<any[]>([
    { id: 1, name: "Transaction Eng", org: "Enterprise Banking Corp", members: 12, lead: "developer" },
    { id: 2, name: "Security Eng", org: "Enterprise Banking Corp", members: 6, lead: "secops" },
    { id: 3, name: "Platform Core", org: "Enterprise Banking Corp", members: 8, lead: "admin" }
  ]);

  // Vault form state
  const [secretName, setSecretName] = useState("");
  const [secretPath, setSecretPath] = useState("");

  useEffect(() => {
    if (initialSection) {
      setSection(initialSection);
    }
  }, [initialSection]);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const [logs, featureFlags, dr, secList, polList] = await Promise.all([
        api.getAuditLogs(),
        api.getFeatureFlags(),
        api.getDrStatus(),
        api.getSecrets(),
        api.getPolicies()
      ]);
      setAuditLogs(logs);
      setFlags(featureFlags);
      setDrStatus(dr);
      setSecrets(secList);
      setPolicies(polList);
    } catch (err) {
      console.error("Error loading enterprise console data", err);
    } finally {
      setLoading(false);
    }
  }

  const handleToggleFlag = async (id: number, currentStatus: boolean) => {
    try {
      const updated = await api.toggleFeatureFlag(id, !currentStatus, `Updated flag state to ${!currentStatus}`);
      setFlags(prev => prev.map(f => f.id === id ? updated : f));
      const logs = await api.getAuditLogs();
      setAuditLogs(logs);
    } catch (err) {
      console.error("Failed to toggle feature flag", err);
    }
  };

  const handleCreateSecret = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secretName || !secretPath) return;
    try {
      const result = await api.createSecret({
        name: secretName,
        key_path: secretPath
      });
      setSecrets(prev => [...prev, result]);
      setSecretName("");
      setSecretPath("");
      
      const logs = await api.getAuditLogs();
      setAuditLogs(logs);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteSecret = async (id: number) => {
    try {
      await api.deleteSecret(id);
      setSecrets(prev => prev.filter(s => s.id !== id));
      const logs = await api.getAuditLogs();
      setAuditLogs(logs);
    } catch (err) {
      console.error(err);
    }
  };

  const handleRotateSecret = async (id: number) => {
    try {
      const updated = await api.rotateSecret(id);
      setSecrets(prev => prev.map(s => s.id === id ? updated : s));
      const logs = await api.getAuditLogs();
      setAuditLogs(logs);
    } catch (err) {
      console.error("Failed to rotate secret", err);
    }
  };

  const handleRefreshDr = async () => {
    setRefreshingDr(true);
    try {
      const dr = await api.getDrStatus();
      setDrStatus(dr);
    } catch (err) {
      console.error(err);
    } finally {
      setTimeout(() => setRefreshingDr(false), 800);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-500/30 border-t-indigo-600 animate-spin"></div>
          <span className="text-slate-400 text-sm font-semibold">Decrypting compliance controls...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight capitalize">{section.replace("_", " ")}</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Platform administration gateway and live environment controls.</p>
        </div>
        <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/60 dark:border-slate-850">
          {["flags", "vault", "opa", "audit", "dr", "users", "teams", "organizations"].map((tab) => (
            <button
              key={tab}
              onClick={() => setSection(tab)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wide transition-all cursor-pointer ${
                section === tab
                  ? "bg-white dark:bg-slate-850 text-indigo-600 dark:text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-850 dark:hover:text-slate-200"
              }`}
            >
              {tab === "dr" ? "Disaster Recovery" : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Feature Flags Section */}
      {section === "flags" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Feature Flag Configurator</h3>
          <div className="space-y-4">
            {flags.map((flag) => (
              <div 
                key={flag.id} 
                className="flex items-start justify-between p-4 rounded-xl border border-slate-150 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-900/40"
              >
                <div>
                  <span className="font-bold text-sm text-slate-800 dark:text-slate-250">{flag.name}</span>
                  <p className="text-xs text-slate-400 mt-1">{flag.description}</p>
                </div>
                <button
                  onClick={() => handleToggleFlag(flag.id, flag.is_enabled)}
                  className="p-1 text-slate-400 hover:text-indigo-500 cursor-pointer"
                >
                  {flag.is_enabled ? (
                    <ToggleRight className="w-10 h-10 text-indigo-500" />
                  ) : (
                    <ToggleLeft className="w-10 h-10 text-slate-300 dark:text-slate-700" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Vault Secrets Section */}
      {section === "vault" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
            <h3 className="font-extrabold text-slate-800 dark:text-white text-base flex items-center gap-1.5">
              <Lock className="w-5 h-5 text-indigo-500" />
              Write Secret Path
            </h3>
            <form onSubmit={handleCreateSecret} className="space-y-4 text-xs font-semibold">
              <div className="space-y-1">
                <label className="text-slate-400 uppercase tracking-wide">Secret Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. database-passwords"
                  value={secretName}
                  onChange={(e) => setSecretName(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-850 dark:text-slate-250 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-slate-400 uppercase tracking-wide">Key Path</label>
                <input
                  type="text"
                  required
                  placeholder="secret/data/production/database"
                  value={secretPath}
                  onChange={(e) => setSecretPath(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-850 dark:text-slate-250 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl cursor-pointer text-xs uppercase tracking-wider shadow-md"
              >
                Write Secret
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
            <h3 className="font-extrabold text-slate-800 dark:text-white text-base mb-4">Vault Secret Storage Map</h3>
            <div className="space-y-3 max-h-[350px] overflow-y-auto">
              {secrets.map(s => {
                const meta = JSON.parse(s.secret_metadata);
                return (
                  <div key={s.id} className="p-4 rounded-xl border border-slate-150 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-950/20 flex items-center justify-between">
                    <div className="space-y-0.5">
                      <div className="font-bold text-xs text-slate-800 dark:text-slate-200">{s.name}</div>
                      <code className="text-[10px] text-indigo-500 font-mono block">{s.key_path}</code>
                      <span className="text-[9px] text-slate-400 block pt-1">
                        Engine: {meta.engine} • Version: {meta.key_version}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleRotateSecret(s.id)}
                        title="Rotate Vault Key"
                        className="p-2 text-slate-400 hover:text-indigo-500 hover:border-indigo-500/20 cursor-pointer rounded-lg border border-slate-150 dark:border-slate-800"
                      >
                        <RefreshCw className="w-4 h-4 hover:rotate-180 transition-transform duration-500" />
                      </button>
                      <button
                        onClick={() => handleDeleteSecret(s.id)}
                        className="p-2 text-slate-400 hover:text-red-500 cursor-pointer rounded-lg border border-slate-150 dark:border-slate-800"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* OPA Policies Section */}
      {section === "opa" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
          <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Open Policy Agent (OPA) Rules</h3>
          <div className="space-y-4">
            {policies.map(p => (
              <div key={p.id} className="p-4 rounded-xl border border-slate-150 dark:border-slate-800 bg-slate-50/20 dark:bg-slate-950/20 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="font-bold text-xs text-slate-850 dark:text-slate-250">{p.name}</span>
                    <p className="text-[11px] text-slate-450">{p.description}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase border ${
                    p.status === "Compliant" 
                      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" 
                      : "bg-red-500/10 text-red-500 border-red-500/20 animate-pulse"
                  }`}>
                    {p.status}
                  </span>
                </div>
                <div className="bg-slate-950 text-[10px] font-mono p-3 rounded-lg text-slate-350 overflow-x-auto leading-relaxed border border-slate-900 whitespace-pre-wrap select-text">
                  {p.rego_code}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Disaster Recovery Section */}
      {section === "dr" && drStatus && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Active Disaster Recovery status</h3>
              <p className="text-xs text-slate-400">Aurora global database latency status & replica drill readiness.</p>
            </div>
            <button 
              onClick={handleRefreshDr}
              disabled={refreshingDr}
              className="p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-650 cursor-pointer border border-slate-100 dark:border-slate-800"
            >
              <RefreshCw className={`w-4 h-4 ${refreshingDr ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center py-6">
            {/* Visual Flow diagram */}
            <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-800 flex items-center justify-between relative overflow-hidden">
              <div className="absolute inset-0 bg-grid-pattern opacity-5"></div>
              
              <div className="flex flex-col items-center z-10">
                <Globe className="w-8 h-8 text-indigo-500" />
                <span className="font-bold text-[11px] mt-2">us-east-1</span>
                <span className="text-[9px] font-extrabold text-indigo-500 uppercase mt-0.5">Primary</span>
              </div>

              <div className="flex-1 flex flex-col items-center px-4">
                <span className="text-[10px] text-emerald-500 font-extrabold tracking-wider bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 mb-1.5">
                  Lag: {drStatus.replication_lag_ms}ms
                </span>
                <div className="w-full h-1 bg-slate-200 dark:bg-slate-800 rounded relative overflow-hidden">
                  <div className="absolute top-0 bottom-0 left-0 bg-gradient-to-r from-indigo-500 to-emerald-500 animate-slide-right w-1/2 rounded"></div>
                </div>
              </div>

              <div className="flex flex-col items-center z-10">
                <Globe className="w-8 h-8 text-emerald-500" />
                <span className="font-bold text-[11px] mt-2">us-west-2</span>
                <span className="text-[9px] font-extrabold text-emerald-500 uppercase mt-0.5">Secondary</span>
              </div>
            </div>

            {/* Metrics data grid */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 border border-slate-100 dark:border-slate-800 rounded bg-slate-50/20">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">RPO Target</span>
                <span className="font-black text-sm text-slate-800 dark:text-slate-250">{drStatus.rpo_seconds} Seconds</span>
              </div>
              <div className="p-3 border border-slate-100 dark:border-slate-800 rounded bg-slate-50/20">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">RTO Target</span>
                <span className="font-black text-sm text-slate-800 dark:text-slate-250">{drStatus.rto_minutes} Minutes</span>
              </div>
              <div className="p-3 border border-slate-100 dark:border-slate-800 rounded bg-slate-50/20">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Failover Readiness</span>
                <span className="font-black text-sm text-emerald-500">{drStatus.failover_readiness}</span>
              </div>
              <div className="p-3 border border-slate-100 dark:border-slate-800 rounded bg-slate-50/20">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Last Drill Date</span>
                <span className="font-black text-sm text-slate-800 dark:text-slate-250">{drStatus.last_failover_drill}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Audit Logs Section */}
      {section === "audit" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Immutable Audit Trail</h3>
              <p className="text-xs text-slate-400">Logs verifying actions on the EPDMS platform suite.</p>
            </div>
            
            <div className="flex items-center gap-3">
              <input
                type="text"
                placeholder="Search logs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-4 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 text-xs font-semibold focus:outline-none w-52"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-extrabold uppercase text-slate-400 tracking-wider bg-slate-50/50 dark:bg-slate-900/20">
                  <th className="py-3 px-6">Timestamp</th>
                  <th className="py-3 px-6">Actor</th>
                  <th className="py-3 px-6">Action</th>
                  <th className="py-3 px-6">Service</th>
                  <th className="py-3 px-6">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {auditLogs.filter(log => log.actor.toLowerCase().includes(searchTerm.toLowerCase()) || log.action.toLowerCase().includes(searchTerm.toLowerCase())).map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/20 dark:hover:bg-slate-800/10">
                    <td className="py-3.5 px-6 font-mono text-[10px] text-slate-400">
                      {new Date(log.timestamp).toISOString().replace("T", " ").substring(0, 19)}
                    </td>
                    <td className="py-3.5 px-6 font-bold text-slate-800 dark:text-slate-200">{log.actor}</td>
                    <td className="py-3.5 px-6">
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-slate-100 dark:bg-slate-800 text-slate-650 dark:text-slate-450 border border-slate-200 dark:border-slate-700 uppercase">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 font-bold text-slate-500">{log.service_name || "N/A"}</td>
                    <td className="py-3.5 px-6 text-slate-400 max-w-xs truncate" title={log.details}>{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Users Management Section */}
      {section === "users" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-extrabold text-slate-800 dark:text-white text-base">User Directory Administration</h3>
            <p className="text-xs text-slate-400">Manage user authentication profiles, departments, and MFA enrollment status.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-extrabold uppercase text-slate-400 tracking-wider bg-slate-50/50 dark:bg-slate-900/20">
                  <th className="py-3 px-6">ID</th>
                  <th className="py-3 px-6">Username</th>
                  <th className="py-3 px-6">Email Address</th>
                  <th className="py-3 px-6">Assigned Role</th>
                  <th className="py-3 px-6">Department</th>
                  <th className="py-3 px-6">MFA Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {users.map(u => (
                  <tr key={u.id} className="hover:bg-slate-50/20 dark:hover:bg-slate-800/10">
                    <td className="py-4 px-6 font-mono text-slate-400">#{u.id}</td>
                    <td className="py-4 px-6 font-bold text-slate-800 dark:text-slate-200">{u.username}</td>
                    <td className="py-4 px-6 text-slate-500">{u.email}</td>
                    <td className="py-4 px-6">
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 uppercase">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-semibold text-slate-400">{u.department}</td>
                    <td className="py-4 px-6">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                        u.mfa ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" : "bg-slate-100 text-slate-400"
                      }`}>
                        {u.mfa ? "MFA Enabled" : "Not Configured"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Teams Management Section */}
      {section === "teams" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Corporate Team Index</h3>
            <p className="text-xs text-slate-400">Map engineering resources and catalogs to active business units.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-extrabold uppercase text-slate-400 tracking-wider bg-slate-50/50 dark:bg-slate-900/20">
                  <th className="py-3 px-6">ID</th>
                  <th className="py-3 px-6">Team Name</th>
                  <th className="py-3 px-6">Organization</th>
                  <th className="py-3 px-6">Members Count</th>
                  <th className="py-3 px-6">Team Lead</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {teams.map(t => (
                  <tr key={t.id} className="hover:bg-slate-50/20 dark:hover:bg-slate-800/10">
                    <td className="py-4 px-6 font-mono text-slate-400">#{t.id}</td>
                    <td className="py-4 px-6 font-bold text-slate-800 dark:text-slate-200">{t.name}</td>
                    <td className="py-4 px-6 text-slate-500">{t.org}</td>
                    <td className="py-4 px-6 font-bold text-slate-700 dark:text-slate-350">{t.members} Members</td>
                    <td className="py-4 px-6 font-mono text-indigo-500">@{t.lead}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Organizations Management Section */}
      {section === "organizations" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Corporate Organization Index</h3>
            <p className="text-xs text-slate-400">Manage tenant accounts, billing scopes, and global resource bounds.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-extrabold uppercase text-slate-400 tracking-wider bg-slate-50/50 dark:bg-slate-900/20">
                  <th className="py-3 px-6">ID</th>
                  <th className="py-3 px-6">Organization Name</th>
                  <th className="py-3 px-6">Type</th>
                  <th className="py-3 px-6">Teams Enrolled</th>
                  <th className="py-3 px-6">Billing Contact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {[
                  { id: 1, name: "Enterprise Banking Corp", type: "Primary Tenant", teams: 3, contact: "platform-admin@epdms.internal" },
                  { id: 2, name: "Fintech Holdings LLC", type: "Acquisition Scope", teams: 2, contact: "risk-ops@epdms.internal" }
                ].map(o => (
                  <tr key={o.id} className="hover:bg-slate-50/20 dark:hover:bg-slate-800/10">
                    <td className="py-4 px-6 font-mono text-slate-400">#{o.id}</td>
                    <td className="py-4 px-6 font-bold text-slate-800 dark:text-slate-200">{o.name}</td>
                    <td className="py-4 px-6 text-slate-500">
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 uppercase">
                        {o.type}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-bold text-slate-700 dark:text-slate-350">{o.teams} Teams</td>
                    <td className="py-4 px-6 font-mono text-slate-405">{o.contact}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}

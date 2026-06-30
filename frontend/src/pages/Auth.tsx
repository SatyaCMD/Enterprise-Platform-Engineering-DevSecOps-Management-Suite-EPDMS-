import React, { useState } from "react";
import { Lock, User, Terminal, Server, Shield, Cpu } from "lucide-react";
import { api, setAuthToken } from "../api";

interface AuthProps {
  onLoginSuccess: () => void;
}

export default function Auth({ onLoginSuccess }: AuthProps) {
  console.log("Auth: rendering starting");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await api.login(username, password);
      setAuthToken(data.access_token, data.username, data.role);
      onLoginSuccess();
    } catch (err: any) {
      setError(err.message || "Failed to log in");
    } finally {
      setLoading(false);
    }
  };

  const loadDemoUser = (user: string, pass: string) => {
    setUsername(user);
    setPassword(pass);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex items-center justify-center font-sans px-4 relative overflow-hidden">
      {/* Decorative background grid and gradients */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-60"></div>
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-indigo-500/10 blur-[120px]"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] rounded-full bg-emerald-500/5 blur-[120px]"></div>

      <div className="w-full max-w-5xl grid md:grid-cols-12 gap-8 items-center relative z-10">
        
        {/* Left info column: Enterprise capabilities summary */}
        <div className="md:col-span-7 space-y-6 hidden md:block pr-8 animate-fade-in">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-sm font-semibold tracking-wide uppercase">
            <Cpu className="w-4 h-4 animate-pulse" />
            EPDMS v1.0.0 Control Plane
          </div>
          <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Enterprise Platform Engineering <br />
            <span className="text-indigo-400">& DevSecOps Management Suite</span>
          </h1>
          <p className="text-slate-400 text-lg leading-relaxed">
            The next-generation Internal Developer Platform (IDP). Orchestrate microservice creation, monitor real-time security pipelines, deploy GitOps applications, manage Kubernetes infrastructure, track costs, and predict SRE anomalies.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/50 backdrop-blur-sm space-y-2">
              <div className="p-2 rounded-lg bg-indigo-500/10 w-fit text-indigo-400">
                <Terminal className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white">Self-Service Portal</h3>
              <p className="text-xs text-slate-400">Bootstrap microservices using standard Docker, Kubernetes & CI/CD templates.</p>
            </div>
            
            <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/50 backdrop-blur-sm space-y-2">
              <div className="p-2 rounded-lg bg-emerald-500/10 w-fit text-emerald-400">
                <Server className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-white">Kubernetes & IaC</h3>
              <p className="text-xs text-slate-400">Provision VPCs and EKS nodes using Terraform and scale replicas dynamically.</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/50 backdrop-blur-sm space-y-2 col-span-2 flex items-start gap-4">
              <div className="p-2 rounded-lg bg-purple-500/10 text-purple-400 shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white">AIOps Observability</h3>
                <p className="text-xs text-slate-400">Scikit-learn powered logs anomaly isolation forest and incident root-cause predictors running in real time.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right column: Login form panel */}
        <div className="md:col-span-5 w-full">
          <div className="bg-slate-800/90 border border-slate-700/60 backdrop-blur-md rounded-2xl p-8 shadow-2xl space-y-6">
            <div className="space-y-2 text-center md:text-left">
              <h2 className="text-2xl font-bold text-white tracking-tight">Enterprise Login</h2>
              <p className="text-sm text-slate-400">Provide credentials to enter the IDP console</p>
            </div>

            {error && (
              <div className="p-3.5 rounded-lg bg-red-500/10 border border-red-500/25 text-red-200 text-xs flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0"></span>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Username</label>
                <div className="relative">
                  <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter username"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl py-3 text-sm font-semibold tracking-wide focus:outline-none transition-colors shadow-lg shadow-indigo-600/20 active:scale-[0.99] flex items-center justify-center"
              >
                {loading ? "Verifying Credentials..." : "Authenticate"}
              </button>
            </form>

            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-slate-700/60"></div>
              <span className="flex-shrink mx-4 text-slate-500 text-xs uppercase tracking-wider font-semibold">Sandbox Quick Login</span>
              <div className="flex-grow border-t border-slate-700/60"></div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                onClick={() => loadDemoUser("admin", "admin123")}
                className="p-2 text-center rounded-lg bg-slate-900/60 border border-slate-700/40 hover:bg-slate-700 hover:border-slate-500 transition-colors font-medium text-slate-300"
              >
                Platform Admin
              </button>
              <button
                onClick={() => loadDemoUser("sre", "sre123")}
                className="p-2 text-center rounded-lg bg-slate-900/60 border border-slate-700/40 hover:bg-slate-700 hover:border-slate-500 transition-colors font-medium text-slate-300"
              >
                SRE Engineer
              </button>
              <button
                onClick={() => loadDemoUser("developer", "dev123")}
                className="p-2 text-center rounded-lg bg-slate-900/60 border border-slate-700/40 hover:bg-slate-700 hover:border-slate-500 transition-colors font-medium text-slate-300 col-span-2"
              >
                Developer Role
              </button>
            </div>
          </div>
        </div>
        
      </div>
    </div>
  );
}

import React, { useEffect, useState } from "react";
import { 
  Server, Layers, HardDrive, RefreshCw, Cpu, Activity, 
  Trash2, Sliders, ChevronDown, CheckCircle, AlertOctagon, HelpCircle
} from "lucide-react";
import { api, type ClusterNode } from "../api";
import { useWebSocket } from "../contexts/WebSocketContext";
import { useToast } from "../contexts/ToastContext";

export default function Kubernetes() {
  const toast = useToast();
  const [nodes, setNodes] = useState<ClusterNode[]>([]);
  const [pods, setPods] = useState<any[]>([]);
  const [namespace, setNamespace] = useState("dev");
  const [loading, setLoading] = useState(true);
  const [scalingService, setScalingService] = useState<string | null>(null);
  const [targetReplicas, setTargetReplicas] = useState(2);
  const [scalingLoading, setScalingLoading] = useState(false);
  const [scaleSuccess, setScaleSuccess] = useState("");

  const { subscribe } = useWebSocket();
  const namespaces = ["dev", "qa", "staging", "production"];

  async function loadClusterData() {
    try {
      const [nodeData, podData] = await Promise.all([
        api.getNodes(),
        api.getPods()
      ]);
      setNodes(nodeData);
      setPods(podData.filter(p => p.namespace === namespace));
    } catch (err) {
      console.error("Error loading EKS data", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadClusterData();
  }, [namespace]);

  // Subscribe to real-time cluster metrics and pods via WebSocket
  useEffect(() => {
    const unsubNodes = subscribe("cluster_metrics", (updatedNodes: ClusterNode[]) => {
      setNodes(updatedNodes);
    });

    const unsubPods = subscribe("pods", (updatedPods: any[]) => {
      setPods(updatedPods.filter(p => p.namespace === namespace));
    });

    return () => {
      unsubNodes();
      unsubPods();
    };
  }, [subscribe, namespace]);

  const handleScaleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scalingService) return;
    
    setScalingLoading(true);
    setScaleSuccess("");
    try {
      const res = await api.scaleDeployment(scalingService, targetReplicas);
      setScaleSuccess(res.detail);
      toast.success(res.detail || `Successfully requested scaling of ${scalingService} to ${targetReplicas} replicas.`);
      setTimeout(() => {
        setScalingService(null);
        setScaleSuccess("");
        loadClusterData(); // Refresh pods list
      }, 2000);
    } catch (err) {
      toast.error("Scaling failed");
    } finally {
      setScalingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-500/30 border-t-indigo-600 animate-spin"></div>
          <span className="text-slate-400 text-sm font-semibold">Contacting AWS EKS kube-apiserver...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight font-sans">EKS Cluster Console</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Visualize cluster telemetry, namespaces, active pods, and schedule deployment scales.</p>
        </div>

        {/* Namespace selector and refresh */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <select
              value={namespace}
              onChange={(e) => setNamespace(e.target.value)}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2 text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:border-indigo-500 cursor-pointer pr-8 appearance-none"
            >
              {namespaces.map(ns => (
                <option key={ns} value={ns}>Namespace: {ns}</option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            onClick={() => loadClusterData()}
            className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:border-slate-300 transition-all shadow-sm"
          >
            <RefreshCw className="w-4.5 h-4.5" />
          </button>
        </div>
      </div>

      {/* Nodes Status Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {nodes.map((node) => (
          <div key={node.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Server className="w-5 h-5 text-indigo-500" />
                <span className="font-bold text-sm text-slate-800 dark:text-slate-200">{node.node_name}</span>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/10 text-emerald-500">
                {node.status}
              </span>
            </div>

            {/* RAM / CPU Meters */}
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-400">Node CPU Utilization</span>
                  <span className="text-slate-700 dark:text-slate-300">{node.cpu_utilization.toFixed(1)}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${
                      node.cpu_utilization > 85 ? "bg-red-500" :
                      node.cpu_utilization > 65 ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                    style={{ width: `${node.cpu_utilization}%` }}
                  ></div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-slate-400">Memory Allocation</span>
                  <span className="text-slate-700 dark:text-slate-300">{node.memory_utilization.toFixed(1)}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                    style={{ width: `${node.memory_utilization}%` }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Secondary node descriptions */}
            <div className="flex justify-between items-center text-[10px] text-slate-400 font-semibold uppercase tracking-wider border-t border-slate-100 dark:border-slate-800 pt-3">
              <span>Type: {node.instance_type}</span>
              <span>Region: {node.region}</span>
              <span>Pods: {node.pod_count}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Pods Telemetry List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-slate-800 dark:text-white">Active Pod Replicas</h3>
            <p className="text-xs text-slate-400">Running container pods deployed in namespace: <strong>{namespace}</strong></p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 dark:bg-slate-950 text-slate-400 text-[10px] font-bold uppercase tracking-wider border-b border-slate-100 dark:border-slate-800">
                <th className="p-4">Pod Identifier</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-center">Restarts</th>
                <th className="p-4">CPU Utilization</th>
                <th className="p-4">Memory Limits</th>
                <th className="p-4">Age</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300">
              {pods.map((pod, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                  <td className="p-4 font-mono font-bold text-slate-800 dark:text-slate-200">
                    {pod.name}
                  </td>
                  <td className="p-4">
                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold ${
                      pod.status === "Running" ? "bg-emerald-500/10 text-emerald-500" :
                      pod.status === "Pending" ? "bg-amber-500/10 text-amber-500" : "bg-red-500/10 text-red-500 animate-pulse"
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        pod.status === "Running" ? "bg-emerald-500" :
                        pod.status === "Pending" ? "bg-amber-500" : "bg-red-500"
                      }`}></span>
                      {pod.status}
                    </span>
                  </td>
                  <td className="p-4 text-center font-mono">{pod.restarts}</td>
                  <td className="p-4 font-mono">{pod.cpu}</td>
                  <td className="p-4 font-mono">{pod.memory}</td>
                  <td className="p-4 text-slate-400">{pod.age}</td>
                  <td className="p-4 text-right">
                    <button
                      onClick={() => {
                        setScalingService(pod.service);
                        setTargetReplicas(2);
                      }}
                      className="inline-flex items-center gap-1 text-xs text-indigo-500 hover:text-indigo-600 hover:underline"
                    >
                      <Sliders className="w-3.5 h-3.5" /> Scale Deployment
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scaling Panel Modal */}
      {scalingService && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-fade-in">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950">
              <h2 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <Sliders className="w-5 h-5 text-indigo-500" />
                Scale Deployment: {scalingService}
              </h2>
              <p className="text-xs text-slate-400 mt-1">Updates the replica count in the target namespace deployment specs.</p>
            </div>

            {scaleSuccess ? (
              <div className="p-6 text-center space-y-3">
                <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto animate-bounce" />
                <p className="text-sm font-bold text-slate-800 dark:text-white">{scaleSuccess}</p>
                <p className="text-xs text-slate-400">Kubernetes state reconciling in background...</p>
              </div>
            ) : (
              <form onSubmit={handleScaleSubmit} className="p-6 space-y-6">
                
                <div className="space-y-4">
                  <div className="flex justify-between items-center text-xs font-bold text-slate-400 uppercase tracking-wide">
                    <span>Replicas Count Target</span>
                    <span className="text-indigo-500 text-lg font-black">{targetReplicas}</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="6"
                    value={targetReplicas}
                    onChange={(e) => setTargetReplicas(Number(e.target.value))}
                    className="w-full accent-indigo-600 h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    <span>Min: 1</span>
                    <span>Max: 6 (Quota cap)</span>
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <button
                    type="button"
                    onClick={() => setScalingService(null)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-bold text-slate-500 dark:text-slate-400"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={scalingLoading}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold shadow-lg shadow-indigo-600/10"
                  >
                    {scalingLoading ? "Updating K8s specs..." : "Apply Replicas"}
                  </button>
                </div>

              </form>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

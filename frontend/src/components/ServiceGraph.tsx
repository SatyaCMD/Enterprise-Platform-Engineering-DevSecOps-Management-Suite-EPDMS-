import React, { useState } from "react";
import { 
  Server, Database, HardDrive, Layers, ExternalLink, Activity, 
  Terminal, ShieldCheck, DollarSign, Users, AlertTriangle, Play, CheckCircle2, X, Info
} from "lucide-react";

interface Node {
  id: string;
  label: string;
  type: "frontend" | "gateway" | "microservice" | "kafka" | "redis" | "database" | "external";
  status: "Healthy" | "Warning" | "Failing" | "Building";
  owner: string;
  team: string;
  repo: string;
  cost: string;
  secScore: number;
}

interface Edge {
  from: string;
  to: string;
}

export default function ServiceGraph() {
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  // Core Nodes configuration for visual mapping
  const nodes: Node[] = [
    { id: "front", label: "Web Portal Ingress", type: "frontend", status: "Healthy", owner: "Platform Team", team: "Core Dev", repo: "github.internal/epdms/portal", cost: "$120/mo", secScore: 98 },
    { id: "gateway", label: "Kong API Gateway", type: "gateway", status: "Healthy", owner: "Security Team", team: "Zero Trust", repo: "github.internal/epdms/gateway", cost: "$340/mo", secScore: 100 },
    
    { id: "auth_svc", label: "auth-service", type: "microservice", status: "Healthy", owner: "Identity Team", team: "Identity Gateway", repo: "github.internal/epdms/auth-service", cost: "$210/mo", secScore: 92 },
    { id: "pay_svc", label: "payment-service", type: "microservice", status: "Healthy", owner: "Core Payments", team: "Transaction Eng", repo: "github.internal/epdms/payment-service", cost: "$580/mo", secScore: 88 },
    { id: "bill_svc", label: "billing-service", type: "microservice", status: "Warning", owner: "Billing Dev", team: "Transaction Eng", repo: "github.internal/epdms/billing-service", cost: "$190/mo", secScore: 84 },
    { id: "notif_svc", label: "notification-worker", type: "microservice", status: "Failing", owner: "Core Product", team: "Core Dev", repo: "github.internal/epdms/notification-worker", cost: "$95/mo", secScore: 78 },
    
    { id: "kafka_broker", label: "Kafka Event Broker", type: "kafka", status: "Healthy", owner: "Platform Infra", team: "Platform Core", repo: "github.internal/epdms/kafka", cost: "$450/mo", secScore: 96 },
    { id: "redis_cache", label: "Redis Billing Cache", type: "redis", status: "Healthy", owner: "Billing Dev", team: "Platform Core", repo: "github.internal/epdms/redis", cost: "$110/mo", secScore: 100 },
    
    { id: "auth_db", label: "auth-db (PostgreSQL)", type: "database", status: "Healthy", owner: "DB Ops", team: "Security Eng", repo: "github.internal/epdms/auth-db", cost: "$280/mo", secScore: 95 },
    { id: "pay_db", label: "payment-db (PostgreSQL)", type: "database", status: "Healthy", owner: "DB Ops", team: "Transaction Eng", repo: "github.internal/epdms/payment-db", cost: "$420/mo", secScore: 90 },
    { id: "ldap_dir", label: "LDAP Server", type: "database", status: "Healthy", owner: "Identity Team", team: "Identity Gateway", repo: "github.internal/ldap", cost: "$150/mo", secScore: 85 },
    
    { id: "stripe_api", label: "Stripe API Gateway", type: "external", status: "Healthy", owner: "Third Party", team: "Stripe Integrator", repo: "external/stripe", cost: "$1800/mo (Usage)", secScore: 100 }
  ];

  // Dependencies mappings
  const edges: Edge[] = [
    { from: "front", to: "gateway" },
    { from: "gateway", to: "auth_svc" },
    { from: "gateway", to: "pay_svc" },
    { from: "gateway", to: "bill_svc" },
    
    { from: "auth_svc", to: "auth_db" },
    { from: "auth_svc", to: "ldap_dir" },
    
    { from: "pay_svc", to: "pay_db" },
    { from: "pay_svc", to: "stripe_api" },
    { from: "pay_svc", to: "kafka_broker" },
    
    { from: "bill_svc", to: "pay_svc" },
    { from: "bill_svc", to: "redis_cache" },
    
    { from: "kafka_broker", to: "notif_svc" }
  ];

  // Column definitions for layout layers
  const columns: { [key: string]: number } = {
    frontend: 0,
    gateway: 1,
    microservice: 2,
    kafka: 3,
    redis: 3,
    database: 4,
    external: 4
  };

  // Node position calculation coordinates on canvas
  const getCoordinates = (node: Node) => {
    const colIndex = columns[node.type];
    const x = 50 + colIndex * 220;
    
    // Y-coordinate positioning based on node type ordering
    const nodesInCol = nodes.filter(n => columns[n.type] === colIndex);
    const indexInCol = nodesInCol.findIndex(n => n.id === node.id);
    const totalInCol = nodesInCol.length;
    
    const height = 480;
    const spacing = height / (totalInCol + 1);
    const y = spacing * (indexInCol + 1);
    
    return { x, y };
  };

  const isEdgeRelated = (edge: Edge) => {
    if (!hoveredNode) return true;
    return edge.from === hoveredNode || edge.to === hoveredNode;
  };

  const getStatusColor = (status: Node["status"]) => {
    switch (status) {
      case "Healthy": return "stroke-emerald-500 fill-emerald-500/10 text-emerald-500";
      case "Warning": return "stroke-amber-500 fill-amber-500/10 text-amber-500";
      case "Failing": return "stroke-red-500 fill-red-500/10 text-red-500";
      case "Building": return "stroke-indigo-500 fill-indigo-500/10 text-indigo-500";
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 min-h-[550px] relative w-full overflow-hidden">
      {/* SVG Canvas Workspace */}
      <div className="flex-grow bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-4 relative overflow-x-auto min-w-[950px] lg:min-w-0">
        <div className="mb-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse"></span>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-white uppercase tracking-wider">Live Distributed Service Mesh</h3>
          </div>
          <p className="text-xs text-slate-400">Hover nodes to trace dependency paths. Click nodes to open metrics telemetry and log drawers.</p>
        </div>

        <svg width="1000" height="520" className="mx-auto block select-none">
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="28" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" className="fill-slate-350 dark:fill-slate-700" />
            </marker>
            <marker id="arrow-hover" viewBox="0 0 10 10" refX="28" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" className="fill-indigo-500" />
            </marker>
          </defs>

          {/* Connection Lines (Edges) */}
          {edges.map((edge, idx) => {
            const fromCoord = getCoordinates(nodes.find(n => n.id === edge.from)!);
            const toCoord = getCoordinates(nodes.find(n => n.id === edge.to)!);
            const active = isEdgeRelated(edge);
            
            // Draw a smooth bezier curve between layers
            const dx = toCoord.x - fromCoord.x;
            const dy = toCoord.y - fromCoord.y;
            const cx1 = fromCoord.x + dx * 0.4;
            const cy1 = fromCoord.y;
            const cx2 = fromCoord.x + dx * 0.6;
            const cy2 = toCoord.y;

            return (
              <path
                key={idx}
                d={`M ${fromCoord.x} ${fromCoord.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${toCoord.x} ${toCoord.y}`}
                fill="none"
                markerEnd={`url(#${active && hoveredNode ? "arrow-hover" : "arrow"})`}
                className={`transition-all duration-200 ${
                  active && hoveredNode 
                    ? "stroke-indigo-500 stroke-[2px] opacity-100" 
                    : "stroke-slate-200 dark:stroke-slate-800 stroke-[1.5px] opacity-60"
                }`}
              />
            );
          })}

          {/* Interactive Node Anchors */}
          {nodes.map((node) => {
            const { x, y } = getCoordinates(node);
            const colorClass = getStatusColor(node.status);
            const isHovered = hoveredNode === node.id;
            const isSelected = selectedNode?.id === node.id;

            return (
              <g
                key={node.id}
                transform={`translate(${x}, ${y})`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredNode(node.id)}
                onMouseLeave={() => setHoveredNode(null)}
                onClick={() => setSelectedNode(node)}
              >
                {/* Visual Status Indicator Rings */}
                <circle
                  r="24"
                  className={`transition-all duration-200 ${
                    isSelected ? "stroke-indigo-500 stroke-[3px]" : "stroke-slate-200 dark:stroke-slate-800 stroke-[1px]"
                  } fill-white dark:fill-slate-950`}
                />
                <circle
                  r="20"
                  className={`transition-all duration-200 ${colorClass}`}
                />
                
                {/* Node Icons */}
                <g transform="translate(-8, -8)" className="pointer-events-none text-slate-500 dark:text-slate-400">
                  {node.type === "database" && <Database className="w-4.5 h-4.5" />}
                  {node.type === "redis" && <HardDrive className="w-4.5 h-4.5" />}
                  {node.type === "kafka" && <Layers className="w-4.5 h-4.5" />}
                  {node.type === "external" && <ExternalLink className="w-4.5 h-4.5" />}
                  {node.type === "frontend" && <Terminal className="w-4.5 h-4.5" />}
                  {node.type === "gateway" && <ShieldCheck className="w-4.5 h-4.5" />}
                  {node.type === "microservice" && <Server className="w-4.5 h-4.5" />}
                </g>

                {/* Node Label Text */}
                <text
                  y="38"
                  textAnchor="middle"
                  className={`text-[10px] font-extrabold select-none tracking-tight transition-colors ${
                    isHovered ? "fill-indigo-500 font-black" : "fill-slate-650 dark:fill-slate-300"
                  }`}
                >
                  {node.label}
                </text>

                {/* Status Indicator Badge */}
                <circle
                  cx="15"
                  cy="-15"
                  r="5"
                  className={`${
                    node.status === "Healthy" ? "fill-emerald-500" :
                    node.status === "Warning" ? "fill-amber-500" :
                    node.status === "Failing" ? "fill-red-500" : "fill-indigo-500 animate-pulse"
                  }`}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Side Detail Overlay Panel (Details Drawer) */}
      {selectedNode && (
        <div className="w-full lg:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xl shrink-0 flex flex-col justify-between animate-fade-in relative z-20">
          <button
            onClick={() => setSelectedNode(null)}
            className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-650 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Node Profile Header */}
          <div className="space-y-4">
            <div className="flex items-center gap-3 border-b border-slate-150 dark:border-slate-850 pb-4 pr-6">
              <div className={`p-2.5 rounded-xl border ${
                selectedNode.status === "Healthy" ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500" :
                selectedNode.status === "Warning" ? "bg-amber-500/10 border-amber-500/20 text-amber-500" :
                "bg-red-500/10 border-red-500/20 text-red-500"
              }`}>
                {selectedNode.type === "database" ? <Database className="w-5 h-5" /> : <Server className="w-5 h-5" />}
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-slate-850 dark:text-white leading-none">{selectedNode.label}</h4>
                <span className="text-[9px] uppercase tracking-wider font-extrabold text-slate-400 mt-1 inline-block">
                  {selectedNode.type} &bull; {selectedNode.status}
                </span>
              </div>
            </div>

            {/* Governance Metadata */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-50/50 dark:bg-slate-850/40 rounded-xl border border-slate-200/50 dark:border-slate-850 space-y-1">
                <span className="text-[9px] uppercase tracking-wider font-bold text-slate-400 flex items-center gap-1">
                  <Users className="w-3 h-3" /> Team Owner
                </span>
                <p className="font-bold text-slate-800 dark:text-slate-250 truncate">{selectedNode.team}</p>
              </div>
              <div className="p-3 bg-slate-50/50 dark:bg-slate-850/40 rounded-xl border border-slate-200/50 dark:border-slate-850 space-y-1">
                <span className="text-[9px] uppercase tracking-wider font-bold text-slate-400 flex items-center gap-1">
                  <DollarSign className="w-3 h-3" /> Cost Index
                </span>
                <p className="font-bold text-slate-800 dark:text-slate-250 truncate">{selectedNode.cost}</p>
              </div>
              <div className="p-3 bg-slate-50/50 dark:bg-slate-850/40 rounded-xl border border-slate-200/50 dark:border-slate-850 space-y-1 col-span-2">
                <span className="text-[9px] uppercase tracking-wider font-bold text-slate-400 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Security Score
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <div className="flex-grow bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className={`h-full ${
                        selectedNode.secScore >= 90 ? "bg-emerald-500" :
                        selectedNode.secScore >= 80 ? "bg-amber-500" : "bg-red-500"
                      }`}
                      style={{ width: `${selectedNode.secScore}%` }}
                    ></div>
                  </div>
                  <span className="font-bold text-[10px]">{selectedNode.secScore}%</span>
                </div>
              </div>
            </div>

            {/* Traces and telemetry charts */}
            <div className="space-y-2 pt-2">
              <h5 className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 flex items-center gap-1">
                <Activity className="w-3.5 h-3.5" /> Golden Signals Telemetry
              </h5>
              <div className="p-3 rounded-xl border border-slate-200/60 dark:border-slate-850 bg-slate-50/40 dark:bg-slate-900/40 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Response Latency</span>
                  <span className="font-bold font-mono">24ms</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Requests / sec</span>
                  <span className="font-bold font-mono">312 RPS</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Error Budget Rate</span>
                  <span className={`font-bold font-mono ${selectedNode.status === "Healthy" ? "text-emerald-500" : "text-amber-500"}`}>
                    {selectedNode.status === "Healthy" ? "0.02%" : "2.4%"}
                  </span>
                </div>
              </div>
            </div>

            {/* Simulated GitOps Pipeline status */}
            <div className="space-y-2">
              <h5 className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400 flex items-center gap-1">
                <Terminal className="w-3.5 h-3.5" /> CI/CD Rollouts
              </h5>
              <div className="flex items-center gap-3 p-3 rounded-xl border border-slate-200/50 dark:border-slate-850 bg-slate-50/20 text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <div className="min-w-0 flex-grow">
                  <span className="font-bold block truncate">Deployment Success: tags/v1.2.4</span>
                  <span className="text-[9px] text-slate-400 font-mono">Rollout deployed 4 hours ago by GitOps agent</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-150 dark:border-slate-850 mt-4">
            <a
              href={`/api/v1/observability/traces/${selectedNode.id}`}
              target="_blank"
              rel="noreferrer"
              className="w-full py-2.5 bg-slate-100 hover:bg-slate-200/70 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-white font-extrabold rounded-xl text-[10px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5" /> View Distributed Span Traces
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState } from "react";
import { 
  Network, Server, Database, HardDrive, CheckCircle2, 
  HelpCircle, Cpu, Cloud, Layers, ShieldCheck, X, Activity, Maximize2, Minimize2
} from "lucide-react";

interface TopologyNode {
  id: string;
  label: string;
  layer: "org" | "team" | "project" | "service" | "gateway" | "k8s" | "infra" | "cloud";
  status: "nominal" | "degraded" | "failing";
  details: string;
  provider?: "aws" | "gcp" | "azure" | "hybrid";
}

interface Connection {
  from: string;
  to: string;
}

export default function ArchitectureTopology() {
  const [selectedNode, setSelectedNode] = useState<TopologyNode | null>(null);
  const [filterLayer, setFilterLayer] = useState<string>("all");
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  // Core hierarchical structure mapping Organization down to Cloud resources
  const nodes: TopologyNode[] = [
    { id: "org1", label: "Enterprise Banking Corp", layer: "org", status: "nominal", details: "Primary corporate banking entity. Governs payment processing systems." },
    { id: "org2", label: "Fintech Holdings LLC", layer: "org", status: "nominal", details: "Acquisitions division and merchant processing sandbox API suites." },

    { id: "team1", label: "Transaction Eng", layer: "team", status: "nominal", details: "Manages core payment pathways, ACH operations, and billing engines." },
    { id: "team2", label: "Security Eng", layer: "team", status: "nominal", details: "Orchestrates Zero-Trust access gates and Vault secret engines." },
    { id: "team3", label: "Platform Core", layer: "team", status: "nominal", details: "Builds and manages EPDMS Developer Platforms and cluster infrastructure." },

    { id: "proj1", label: "Retail Core Payments", layer: "project", status: "nominal", details: "Direct customer transactions processing API." },
    { id: "proj2", label: "Zero Trust Guard", layer: "project", status: "nominal", details: "OAuth / JWT authorization proxy gateway." },
    { id: "proj3", label: "IDP Control Plane", layer: "project", status: "nominal", details: "EPDMS portal workspace backend." },

    { id: "svc1", label: "payment-service", layer: "service", status: "nominal", details: "Java spring boot payment microservice." },
    { id: "svc2", label: "auth-service", layer: "service", status: "nominal", details: "Python FastAPI oauth token authority." },
    { id: "svc3", label: "billing-service", layer: "service", status: "degraded", details: "Subscription calculator worker engine." },

    { id: "gtw1", label: "API Gateway (Kong)", layer: "gateway", status: "nominal", details: "Handles load balancing, routing, and rate limiting rules." },

    { id: "k8s_node", label: "EKS Cluster Node #1", layer: "k8s", status: "nominal", details: "m5.2xlarge Kubernetes worker node in us-east-1a.", provider: "aws" },
    { id: "k8s_node_gcp", label: "GKE Cluster Node #2", layer: "k8s", status: "nominal", details: "n2-standard-8 worker node in us-central1-b.", provider: "gcp" },

    { id: "infra_pg", label: "PostgreSQL Database Cluster", layer: "infra", status: "nominal", details: "AWS Aurora Serverless global database replication group." },
    { id: "infra_rd", label: "Redis Cluster (Cache)", layer: "infra", status: "nominal", details: "Multi-AZ ElastiCache node." },
    { id: "infra_kf", label: "Kafka Event Broker", layer: "infra", status: "nominal", details: "Managed Confluent Cloud Kafka event stream." },

    { id: "cloud_aws", label: "AWS Control Plane", layer: "cloud", status: "nominal", details: "Amazon Web Services cloud workspace (us-east-1).", provider: "aws" },
    { id: "cloud_gcp", label: "Google Cloud Platform", layer: "cloud", status: "nominal", details: "GCP workspace region (us-central1).", provider: "gcp" },
    { id: "cloud_az", label: "Azure Active Directory", layer: "cloud", status: "nominal", details: "Microsoft Azure hybrid federation tenant.", provider: "azure" }
  ];

  // Connections mapping from high level down to lower layers
  const connections: Connection[] = [
    { from: "org1", to: "team1" },
    { from: "org1", to: "team2" },
    { from: "org2", to: "team3" },

    { from: "team1", to: "proj1" },
    { from: "team2", to: "proj2" },
    { from: "team3", to: "proj3" },

    { from: "proj1", to: "svc1" },
    { from: "proj1", to: "svc3" },
    { from: "proj2", to: "svc2" },

    { from: "svc1", to: "gtw1" },
    { from: "svc2", to: "gtw1" },
    { from: "svc3", to: "gtw1" },

    { from: "gtw1", to: "k8s_node" },
    { from: "gtw1", to: "k8s_node_gcp" },

    { from: "k8s_node", to: "infra_pg" },
    { from: "k8s_node", to: "infra_rd" },
    { from: "k8s_node", to: "infra_kf" },
    { from: "k8s_node_gcp", to: "infra_kf" },

    { from: "infra_pg", to: "cloud_aws" },
    { from: "infra_rd", to: "cloud_aws" },
    { from: "infra_kf", to: "cloud_gcp" },
    { from: "cloud_aws", to: "cloud_az" }
  ];

  // Column / Layer Index mapping for layout grid coordinates
  const layers: { [key: string]: number } = {
    org: 0,
    team: 1,
    project: 2,
    service: 3,
    gateway: 4,
    k8s: 5,
    infra: 6,
    cloud: 7
  };

  const getCoordinates = (node: TopologyNode) => {
    const colIndex = layers[node.layer];
    const x = 40 + colIndex * 130;
    
    // Distribute vertically in Y
    const nodesInLayer = nodes.filter(n => n.layer === node.layer);
    const indexInLayer = nodesInLayer.findIndex(n => n.id === node.id);
    const totalInLayer = nodesInLayer.length;
    
    const height = 440;
    const spacing = height / (totalInLayer + 1);
    const y = spacing * (indexInLayer + 1) + 20;
    
    return { x, y };
  };

  // Zoom control buttons handlers
  const handleZoomIn = () => setZoomLevel(prev => Math.min(prev + 0.1, 1.5));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(prev - 0.1, 0.7));

  // Determine if a connection path should be rendered based on active filters
  const shouldRenderNode = (node: TopologyNode) => {
    if (filterLayer === "all") return true;
    return node.layer === filterLayer;
  };

  const getNodeColor = (status: TopologyNode["status"]) => {
    switch (status) {
      case "nominal": return "stroke-emerald-500 fill-emerald-50 bg-emerald-500/10 text-emerald-500";
      case "degraded": return "stroke-amber-500 fill-amber-50 bg-amber-500/10 text-amber-500";
      case "failing": return "stroke-red-500 fill-red-500/10 text-red-500";
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 space-y-6 overflow-hidden">
      
      {/* Topology Toolbar Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h3 className="font-extrabold text-slate-800 dark:text-white text-base flex items-center gap-2">
            <Network className="w-5 h-5 text-indigo-500" />
            Infrastructure Topology map
          </h3>
          <p className="text-xs text-slate-400">Complete visual architecture breakdown mapping Organization and Teams down to Kubernetes node clusters and cloud platforms.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Layer Filters */}
          <select
            value={filterLayer}
            onChange={(e) => setFilterLayer(e.target.value)}
            className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 rounded-lg px-3 py-2 text-xs font-bold focus:outline-none text-slate-700 dark:text-slate-200"
          >
            <option value="all">All Architecture Layers</option>
            <option value="org">Organizations</option>
            <option value="team">Engineering Teams</option>
            <option value="project">Projects</option>
            <option value="service">Microservices</option>
            <option value="k8s">Kubernetes Clusters</option>
            <option value="infra">Infrastructure Resources</option>
            <option value="cloud">Cloud Providers</option>
          </select>

          {/* Zoom Buttons */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-950 p-1 rounded-lg border border-slate-200/60 dark:border-slate-850">
            <button 
              onClick={handleZoomOut} 
              className="p-1.5 rounded-md hover:bg-white dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-bold text-slate-500 font-mono">{Math.round(zoomLevel * 100)}%</span>
            <button 
              onClick={handleZoomIn} 
              className="p-1.5 rounded-md hover:bg-white dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* SVG Canvas Workspace */}
      <div className="relative border border-slate-100 dark:border-slate-850 rounded-xl overflow-x-auto p-4 bg-slate-50/50 dark:bg-slate-950/20">
        <svg 
          width="1060" 
          height="480" 
          style={{ transform: `scale(${zoomLevel})`, transformOrigin: "top left" }} 
          className="mx-auto block transition-transform duration-250 select-none"
        >
          {/* SVG Connection paths */}
          {filterLayer === "all" && connections.map((conn, index) => {
            const fromNode = nodes.find(n => n.id === conn.from);
            const toNode = nodes.find(n => n.id === conn.to);
            if (!fromNode || !toNode) return null;
            
            const fromCoord = getCoordinates(fromNode);
            const toCoord = getCoordinates(toNode);
            
            const dx = toCoord.x - fromCoord.x;
            const cx1 = fromCoord.x + dx * 0.45;
            const cy1 = fromCoord.y;
            const cx2 = fromCoord.x + dx * 0.55;
            const cy2 = toCoord.y;

            return (
              <path
                key={index}
                d={`M ${fromCoord.x} ${fromCoord.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${toCoord.x} ${toCoord.y}`}
                fill="none"
                className="stroke-slate-200 dark:stroke-slate-800 stroke-[1.2px] opacity-60"
              />
            );
          })}

          {/* Render Nodes */}
          {nodes.filter(shouldRenderNode).map((node) => {
            const { x, y } = getCoordinates(node);
            const colorClass = getNodeColor(node.status);
            const isSelected = selectedNode?.id === node.id;

            return (
              <g
                key={node.id}
                transform={`translate(${x}, ${y})`}
                className="cursor-pointer"
                onClick={() => setSelectedNode(node)}
              >
                {/* Node Box shape */}
                <rect
                  x="-42"
                  y="-16"
                  width="84"
                  height="32"
                  rx="6"
                  className={`transition-all duration-200 fill-white dark:fill-slate-900 ${
                    isSelected ? "stroke-indigo-500 stroke-[2px] shadow-lg" : "stroke-slate-200 dark:stroke-slate-800 stroke-[1.5px]"
                  }`}
                />
                
                {/* Mini Box Status Badge */}
                <rect
                  x="-42"
                  y="-16"
                  width="6"
                  height="32"
                  rx="2"
                  className={`${
                    node.status === "nominal" ? "fill-emerald-500" :
                    node.status === "degraded" ? "fill-amber-500" : "fill-red-500"
                  }`}
                />

                {/* Node Icon type */}
                <g transform="translate(-30, -7)" className="text-slate-400">
                  {node.layer === "org" && <Network className="w-3.5 h-3.5" />}
                  {node.layer === "team" && <Cpu className="w-3.5 h-3.5" />}
                  {node.layer === "project" && <Layers className="w-3.5 h-3.5" />}
                  {node.layer === "service" && <Server className="w-3.5 h-3.5" />}
                  {node.layer === "gateway" && <ShieldCheck className="w-3.5 h-3.5" />}
                  {node.layer === "k8s" && <Cpu className="w-3.5 h-3.5" />}
                  {node.layer === "infra" && (
                    node.id.includes("pg") ? <Database className="w-3.5 h-3.5" /> : <HardDrive className="w-3.5 h-3.5" />
                  )}
                  {node.layer === "cloud" && <Cloud className="w-3.5 h-3.5" />}
                </g>

                {/* Label text */}
                <text
                  x="8"
                  y="4"
                  textAnchor="middle"
                  className="text-[8px] font-bold fill-slate-800 dark:fill-slate-250 select-none tracking-tight leading-none"
                >
                  {node.label.length > 10 ? `${node.label.substring(0, 9)}...` : node.label}
                </text>

                {/* Provider specific logo badge */}
                {node.provider && (
                  <circle
                    cx="36"
                    cy="-14"
                    r="4"
                    className={`${
                      node.provider === "aws" ? "fill-amber-500" :
                      node.provider === "gcp" ? "fill-blue-500" : "fill-sky-500"
                    }`}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Node inspect detail card */}
      {selectedNode && (
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex items-start gap-4 animate-fade-in relative">
          <button
            onClick={() => setSelectedNode(null)}
            className="absolute top-3 right-3 p-1.5 rounded-lg hover:bg-slate-200/50 text-slate-400 hover:text-slate-650 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          
          <div className={`p-2.5 rounded-xl border shrink-0 ${
            selectedNode.status === "nominal" ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500" :
            "bg-amber-500/10 border-amber-500/20 text-amber-500"
          }`}>
            <Activity className="w-5 h-5" />
          </div>

          <div className="space-y-1 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm text-slate-800 dark:text-white leading-none">{selectedNode.label}</span>
              <span className="text-[8px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                {selectedNode.layer}
              </span>
            </div>
            <p className="text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl pr-6">{selectedNode.details}</p>
          </div>
        </div>
      )}
    </div>
  );
}

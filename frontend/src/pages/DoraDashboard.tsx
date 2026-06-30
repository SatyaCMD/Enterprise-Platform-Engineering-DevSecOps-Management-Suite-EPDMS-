import React, { useEffect, useState } from "react";
import { 
  GitBranch, Clock, AlertTriangle, Activity, 
  TrendingUp, Sparkles, RefreshCw, BarChart2, ShieldCheck, 
  CheckCircle2, ArrowUpRight, HelpCircle, Server, Bot, Zap
} from "lucide-react";
import { api, type PipelineRun, type Incident } from "../api";
import { useToast } from "../contexts/ToastContext";

const formatPipelineDuration = (created_at: string, finished_at?: string): string => {
  if (!finished_at) return "3m 12s";
  const start = new Date(created_at).getTime();
  const end = new Date(finished_at).getTime();
  const diffMs = end - start;
  if (isNaN(diffMs) || diffMs <= 0) return "3m 12s";
  const diffSec = Math.floor(diffMs / 1000);
  const minutes = Math.floor(diffSec / 60);
  const seconds = diffSec % 60;
  return `${minutes}m ${seconds}s`;
};

export default function DoraDashboard() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [dora, setDora] = useState<any>(null);
  const [pipelines, setPipelines] = useState<PipelineRun[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [timeframe, setTimeframe] = useState<"7d" | "30d" | "90d">("30d");
  const [selectedMetric, setSelectedMetric] = useState<string>("df");
  const [hoveredDataPoint, setHoveredDataPoint] = useState<{ x: number, y: number, value: string, date: string } | null>(null);

  useEffect(() => {
    fetchDoraData();
  }, []);

  const fetchDoraData = async () => {
    setLoading(true);
    try {
      const [doraData, pipes, incs] = await Promise.all([
        api.getDoraMetrics(),
        api.getPipelines(),
        api.getIncidents()
      ]);
      setDora(doraData);
      setPipelines(pipes || []);
      setIncidents(incs || []);
    } catch (e) {
      console.error("Failed to load DORA details", e);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !dora) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-500/30 border-t-indigo-600 animate-spin"></div>
          <span className="text-slate-400 text-sm font-semibold">Calculating DORA lead times & restoration rates...</span>
        </div>
      </div>
    );
  }

  // Get active metric details for graph
  const getSelectedMetricDetails = () => {
    switch (selectedMetric) {
      case "lt":
        return {
          title: "Lead Time for Changes",
          historical: dora.lead_time_for_changes.historical || [],
          unit: " mins",
          color: "stroke-blue-500 fill-blue-500/5 dark:fill-blue-500/10",
          stroke: "#3b82f6"
        };
      case "cfr":
        return {
          title: "Change Failure Rate",
          historical: dora.change_failure_rate.historical || [],
          unit: "%",
          color: "stroke-orange-500 fill-orange-500/5 dark:fill-orange-500/10",
          stroke: "#f97316"
        };
      case "mttr":
        return {
          title: "Mean Time to Restore",
          historical: dora.mean_time_to_restore.historical || [],
          unit: " mins",
          color: "stroke-red-500 fill-red-500/5 dark:fill-red-500/10",
          stroke: "#ef4444"
        };
      case "df":
      default:
        return {
          title: "Deployment Frequency",
          historical: dora.deployment_frequency.historical || [],
          unit: " / day",
          color: "stroke-emerald-500 fill-emerald-500/5 dark:fill-emerald-500/10",
          stroke: "#10b981"
        };
    }
  };

  const activeMetric = getSelectedMetricDetails();

  // Helper to generate coordinates for SVG chart
  const getSvgPathData = (data: number[]) => {
    if (data.length === 0) return { path: "", points: [] };
    const width = 800;
    const height = 220;
    const padding = 30;
    
    const minVal = 0;
    const maxVal = Math.max(...data) * 1.15 || 10;
    
    const points = data.map((val, idx) => {
      const x = padding + (idx / (data.length - 1)) * (width - 2 * padding);
      const y = height - padding - ((val - minVal) / (maxVal - minVal)) * (height - 2 * padding);
      return { x, y, val };
    });

    const path = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
    const areaPath = `${path} L ${points[points.length - 1].x} ${height - padding} L ${points[0].x} ${height - padding} Z`;
    
    return { path, areaPath, points };
  };

  const { path, areaPath, points } = getSvgPathData(activeMetric.historical);

  // Benchmarks rating thresholds
  const benchmarkTiers = [
    { label: "Elite", df: "> 10 / day", lt: "< 1 hour", cfr: "< 15%", mttr: "< 1 hour", color: "bg-emerald-500 text-emerald-500" },
    { label: "High", df: "1 - 10 / day", lt: "1 day - 1 week", cfr: "15% - 30%", mttr: "< 1 day", color: "bg-blue-500 text-blue-500" },
    { label: "Medium", df: "Once a week - once a month", lt: "1 week - 1 month", cfr: "30% - 45%", mttr: "1 day - 1 week", color: "bg-orange-500 text-orange-500" },
    { label: "Low", df: "< Once a month", lt: "> 1 month", cfr: "> 45%", mttr: "> 1 week", color: "bg-red-500 text-red-500" }
  ];

  // Ratings helper
  const getRatingBadge = (rating: string) => {
    switch (rating) {
      case "Elite": return "bg-emerald-500/10 text-emerald-500 border border-emerald-500/25";
      case "High": return "bg-blue-500/10 text-blue-500 border border-blue-500/25";
      case "Medium": return "bg-orange-500/10 text-orange-500 border border-orange-500/25";
      default: return "bg-red-500/10 text-red-500 border border-red-500/25";
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight flex items-center gap-2">
            <BarChart2 className="w-8 h-8 text-indigo-500" />
            DORA Engineering Metrics
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">
            Continuous delivery pipeline performance, failure frequencies, and MTTR telemetry.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200/60 dark:border-slate-850">
            {(["7d", "30d", "90d"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTimeframe(t)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  timeframe === t
                    ? "bg-white dark:bg-slate-800 text-indigo-600 dark:text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-850 dark:hover:text-slate-200"
                }`}
              >
                {t === "7d" ? "7 Days" : t === "30d" ? "30 Days" : "90 Days"}
              </button>
            ))}
          </div>
          <button
            onClick={fetchDoraData}
            className="p-2 bg-slate-100 dark:bg-slate-900 text-slate-500 hover:text-indigo-500 rounded-xl border border-slate-200/60 dark:border-slate-850 cursor-pointer transition-colors"
          >
            <RefreshCw className="w-4 h-4 animate-hover-spin" />
          </button>
        </div>
      </div>

      {/* DORA Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Deployment Frequency */}
        <div 
          onClick={() => setSelectedMetric("df")}
          className={`cursor-pointer transition-all duration-300 p-5 rounded-2xl bg-white dark:bg-slate-900 border shadow-sm relative overflow-hidden group hover:scale-[1.02] ${
            selectedMetric === "df" 
              ? "border-emerald-500/50 shadow-emerald-500/5 dark:shadow-emerald-500/10 ring-2 ring-emerald-500/20" 
              : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          }`}
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 dark:bg-emerald-500/10 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform"></div>
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Deployment Frequency</span>
              <h4 className="text-2xl font-black text-slate-800 dark:text-white">
                {dora.deployment_frequency?.value}
              </h4>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getRatingBadge(dora.deployment_frequency?.rating)}`}>
              {dora.deployment_frequency?.rating}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="text-[10px] text-slate-400">Target: &gt; 10 deploys / day</span>
            <div className="h-6 w-24 flex items-end">
              {/* Mini Sparkline */}
              <svg className="w-full h-full stroke-emerald-500 fill-none" viewBox="0 0 100 24">
                <path 
                  strokeWidth="2" 
                  strokeLinecap="round" 
                  d={`M ${dora.deployment_frequency?.historical?.map((v: number, i: number) => 
                    `${(i / 5) * 90 + 5} ${20 - ((v - 10) / 10) * 16}`
                  ).join(" L ")}`}
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 2: Lead Time for Changes */}
        <div 
          onClick={() => setSelectedMetric("lt")}
          className={`cursor-pointer transition-all duration-300 p-5 rounded-2xl bg-white dark:bg-slate-900 border shadow-sm relative overflow-hidden group hover:scale-[1.02] ${
            selectedMetric === "lt" 
              ? "border-blue-500/50 shadow-blue-500/5 dark:shadow-blue-500/10 ring-2 ring-blue-500/20" 
              : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          }`}
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 dark:bg-blue-500/10 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform"></div>
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Lead Time for Changes</span>
              <h4 className="text-2xl font-black text-slate-800 dark:text-white">
                {dora.lead_time_for_changes?.value}
              </h4>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getRatingBadge(dora.lead_time_for_changes?.rating)}`}>
              {dora.lead_time_for_changes?.rating}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="text-[10px] text-slate-400">Target: &lt; 1 hour</span>
            <div className="h-6 w-24 flex items-end">
              <svg className="w-full h-full stroke-blue-500 fill-none" viewBox="0 0 100 24">
                <path 
                  strokeWidth="2" 
                  strokeLinecap="round" 
                  d={`M ${dora.lead_time_for_changes?.historical?.map((v: number, i: number) => 
                    `${(i / 5) * 90 + 5} ${20 - ((v - 30) / 20) * 16}`
                  ).join(" L ")}`}
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 3: Change Failure Rate */}
        <div 
          onClick={() => setSelectedMetric("cfr")}
          className={`cursor-pointer transition-all duration-300 p-5 rounded-2xl bg-white dark:bg-slate-900 border shadow-sm relative overflow-hidden group hover:scale-[1.02] ${
            selectedMetric === "cfr" 
              ? "border-orange-500/50 shadow-orange-500/5 dark:shadow-orange-500/10 ring-2 ring-orange-500/20" 
              : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          }`}
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-orange-500/5 dark:bg-orange-500/10 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform"></div>
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Change Failure Rate</span>
              <h4 className="text-2xl font-black text-slate-800 dark:text-white">
                {dora.change_failure_rate?.value}
              </h4>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getRatingBadge(dora.change_failure_rate?.rating)}`}>
              {dora.change_failure_rate?.rating}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="text-[10px] text-slate-400">Target: &lt; 15% failures</span>
            <div className="h-6 w-24 flex items-end">
              <svg className="w-full h-full stroke-orange-500 fill-none" viewBox="0 0 100 24">
                <path 
                  strokeWidth="2" 
                  strokeLinecap="round" 
                  d={`M ${dora.change_failure_rate?.historical?.map((v: number, i: number) => 
                    `${(i / 5) * 90 + 5} ${20 - ((v - 1.5) / 1.5) * 16}`
                  ).join(" L ")}`}
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 4: Mean Time to Restore */}
        <div 
          onClick={() => setSelectedMetric("mttr")}
          className={`cursor-pointer transition-all duration-300 p-5 rounded-2xl bg-white dark:bg-slate-900 border shadow-sm relative overflow-hidden group hover:scale-[1.02] ${
            selectedMetric === "mttr" 
              ? "border-red-500/50 shadow-red-500/5 dark:shadow-red-500/10 ring-2 ring-red-500/20" 
              : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
          }`}
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 dark:bg-red-500/10 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform"></div>
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Mean Time to Restore (MTTR)</span>
              <h4 className="text-2xl font-black text-slate-800 dark:text-white">
                {dora.mean_time_to_restore?.value}
              </h4>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${getRatingBadge(dora.mean_time_to_restore?.rating)}`}>
              {dora.mean_time_to_restore?.rating}
            </span>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="text-[10px] text-slate-400">Target: &lt; 1 hour</span>
            <div className="h-6 w-24 flex items-end">
              <svg className="w-full h-full stroke-red-500 fill-none" viewBox="0 0 100 24">
                <path 
                  strokeWidth="2" 
                  strokeLinecap="round" 
                  d={`M ${dora.mean_time_to_restore?.historical?.map((v: number, i: number) => 
                    `${(i / 5) * 90 + 5} ${20 - ((v - 15) / 10) * 16}`
                  ).join(" L ")}`}
                />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Main Historical Chart */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Historical Development Trend</h3>
            <p className="text-slate-400 text-xs mt-0.5">Visualizing telemetry records for {activeMetric.title}</p>
          </div>
          <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-950 p-1 border border-slate-100 dark:border-slate-850 rounded-lg">
            <span className="text-[10px] font-extrabold uppercase text-slate-400 px-2">Metric:</span>
            <select
              value={selectedMetric}
              onChange={(e) => setSelectedMetric(e.target.value)}
              className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-350 focus:outline-none border-none pr-6 cursor-pointer"
            >
              <option value="df">Deployment Frequency</option>
              <option value="lt">Lead Time for Changes</option>
              <option value="cfr">Change Failure Rate</option>
              <option value="mttr">Mean Time to Restore</option>
            </select>
          </div>
        </div>

        {/* Responsive Interactive SVG Chart */}
        <div className="relative">
          <svg className="w-full h-[220px]" viewBox="0 0 800 220" preserveAspectRatio="none">
            {/* Gradients */}
            <defs>
              <linearGradient id="area-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={activeMetric.stroke} stopOpacity="0.15" />
                <stop offset="100%" stopColor={activeMetric.stroke} stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((r, idx) => (
              <line 
                key={idx}
                x1="30" 
                y1={30 + r * 160} 
                x2="770" 
                y2={30 + r * 160} 
                stroke="currentColor" 
                className="text-slate-100 dark:text-slate-800/60" 
                strokeWidth="1"
                strokeDasharray="4 4"
              />
            ))}

            {/* Area Path */}
            {areaPath && (
              <path d={areaPath} fill="url(#area-grad)" />
            )}

            {/* Line Path */}
            {path && (
              <path 
                d={path} 
                fill="none" 
                stroke={activeMetric.stroke} 
                strokeWidth="3" 
                strokeLinecap="round"
                className="transition-all duration-300"
              />
            )}

            {/* Interactive Data Nodes */}
            {points.map((p, idx) => {
              const dates = ["Wk 1", "Wk 2", "Wk 3", "Wk 4", "Wk 5", "Current"];
              const dateStr = dates[idx] || `Point ${idx + 1}`;
              const hoverCheck = hoveredDataPoint && Math.abs(hoveredDataPoint.x - p.x) < 15;
              
              return (
                <g key={idx}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={hoverCheck ? "7" : "4"}
                    fill={activeMetric.stroke}
                    stroke="white"
                    strokeWidth="2"
                    className="cursor-pointer transition-all duration-200 filter hover:brightness-110 drop-shadow-md"
                    onMouseEnter={() => setHoveredDataPoint({
                      x: p.x,
                      y: p.y,
                      value: `${p.val.toFixed(1)}${activeMetric.unit}`,
                      date: dateStr
                    })}
                    onMouseLeave={() => setHoveredDataPoint(null)}
                  />
                  <text
                    x={p.x}
                    y="210"
                    textAnchor="middle"
                    className="text-[10px] font-bold fill-slate-400 font-sans"
                  >
                    {dateStr}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Hover Tooltip Overlay */}
          {hoveredDataPoint && (
            <div 
              className="absolute pointer-events-none bg-slate-900 text-white rounded-xl border border-slate-700/60 shadow-xl px-3 py-2 flex flex-col gap-0.5 text-left animate-fade-in"
              style={{ 
                left: `${(hoveredDataPoint.x / 800) * 100}%`, 
                top: `${(hoveredDataPoint.y / 220) * 100 - 25}%`,
                transform: "translate(-50%, -100%)"
              }}
            >
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">{hoveredDataPoint.date}</span>
              <span className="text-xs font-black text-white">{hoveredDataPoint.value}</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Benchmarking (Left 7 Cols) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Industry Performance Benchmarking</h3>
            <p className="text-slate-400 text-xs mt-0.5">Compare your organization metrics with standard DORA tiers.</p>
          </div>

          <div className="space-y-4 my-6">
            {benchmarkTiers.map((tier, idx) => {
              const currentRating = 
                (selectedMetric === "df" && dora.deployment_frequency.rating === tier.label) ||
                (selectedMetric === "lt" && dora.lead_time_for_changes.rating === tier.label) ||
                (selectedMetric === "cfr" && dora.change_failure_rate.rating === tier.label) ||
                (selectedMetric === "mttr" && dora.mean_time_to_restore.rating === tier.label);

              return (
                <div 
                  key={idx}
                  className={`p-3 rounded-xl border transition-all ${
                    currentRating 
                      ? "border-indigo-500 bg-indigo-500/5 dark:bg-indigo-500/10 shadow-sm ring-1 ring-indigo-500/10" 
                      : "border-slate-100 dark:border-slate-850 opacity-60 hover:opacity-80"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${tier.color.split(" ")[0]}`}></span>
                      <span className="text-xs font-black text-slate-800 dark:text-white">{tier.label} Tier</span>
                    </div>
                    {currentRating && (
                      <span className="text-[9px] font-black uppercase text-indigo-500 tracking-wider flex items-center gap-0.5 animate-pulse">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Current Status
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                    <div>
                      <span className="text-slate-400 block text-[8px] uppercase tracking-wide">Deploys</span>
                      {tier.df}
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[8px] uppercase tracking-wide">Lead Time</span>
                      {tier.lt}
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[8px] uppercase tracking-wide">Failure Rate</span>
                      {tier.cfr}
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[8px] uppercase tracking-wide">Downtime MTTR</span>
                      {tier.mttr}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-100 dark:border-slate-850 flex items-start gap-3">
            <HelpCircle className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
            <p className="text-[10px] leading-relaxed text-slate-400">
              DORA metric standards are researched by Google Cloud's DevOps Research and Assessment team. The metrics measure software delivery speed and service reliability, showing strong correlations with high organization performance.
            </p>
          </div>
        </div>

        {/* Microservice Breakdown (Right 5 Cols) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div>
            <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Service Distribution Metrics</h3>
            <p className="text-slate-400 text-xs mt-0.5">DORA assessment score maps across key repository systems.</p>
          </div>

          <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
            {[
              { name: "payment-service", rating: "Elite", count: "12 deploys/day", changeFailure: "0.8%", color: "emerald" },
              { name: "auth-service", rating: "High", count: "4 deploys/day", changeFailure: "2.4%", color: "blue" },
              { name: "catalog-service", rating: "High", count: "2 deploys/day", changeFailure: "1.9%", color: "blue" },
              { name: "incident-manager", rating: "Medium", count: "Once a week", changeFailure: "4.8%", color: "orange" },
              { name: "checkout-widget", rating: "Low", count: "Once a month", changeFailure: "8.5%", color: "red" }
            ].map((svc, idx) => (
              <div key={idx} className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-850 bg-slate-50/20 dark:bg-slate-900/30 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5 text-slate-400" />
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-250">{svc.name}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 block font-medium">
                    {svc.count} • CFR: {svc.changeFailure}
                  </span>
                </div>
                <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold uppercase border ${
                  svc.color === "emerald" ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500" :
                  svc.color === "blue" ? "bg-blue-500/10 border-blue-500/20 text-blue-500" :
                  svc.color === "orange" ? "bg-orange-500/10 border-orange-500/20 text-orange-500" :
                  "bg-red-500/10 border-red-500/20 text-red-500"
                }`}>
                  {svc.rating}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Activity Logs (Two columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Deployments */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div>
            <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Deployment Execution Ledger</h3>
            <p className="text-slate-400 text-xs">Recent GitOps pipeline deployment operations and status.</p>
          </div>

          <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
            {pipelines.length > 0 ? (
              pipelines.slice(0, 5).map((run) => (
                <div 
                  key={run.id} 
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 dark:border-slate-850 bg-slate-50/20 dark:bg-slate-900/30 text-xs font-semibold"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-800 dark:text-slate-200">{run.service_name}</span>
                      <span className="text-[10px] text-slate-400">• env:{run.branch === "main" ? "prod" : "staging"}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-slate-400">
                      <span className="font-mono text-indigo-500">commit:{run.commit_hash ? run.commit_hash.substring(0, 7) : "abcdefg"}</span>
                      <span>Duration: {formatPipelineDuration(run.created_at, run.finished_at)}</span>
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[9px] font-extrabold ${
                    run.status === "Success" ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" :
                    run.status === "Failed" ? "bg-red-500/10 text-red-500 border border-red-500/20" :
                    "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                  }`}>
                    {run.status}
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-slate-400 text-xs">No pipeline runs loaded.</div>
            )}
          </div>
        </div>

        {/* Incident Recovery Logs */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div>
            <h3 className="font-extrabold text-slate-800 dark:text-white text-base">SRE Incident Recovery Logs</h3>
            <p className="text-slate-400 text-xs">Incidents tracking mean-time-to-restore (MTTR) downtime parameters.</p>
          </div>

          <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
            {incidents.length > 0 ? (
              incidents.slice(0, 5).map((inc) => (
                <div 
                  key={inc.id} 
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 dark:border-slate-850 bg-slate-50/20 dark:bg-slate-900/30 text-xs font-semibold"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800 dark:text-slate-200">{inc.title}</span>
                      <span className={`px-1.5 py-0.2 rounded text-[8px] font-extrabold uppercase ${
                        inc.severity === "Critical" ? "bg-red-600 text-white" :
                        inc.severity === "High" ? "bg-red-500/10 text-red-500" : "bg-amber-500/10 text-amber-500"
                      }`}>
                        {inc.severity}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Service: <span className="text-slate-500 dark:text-slate-300">{inc.service_name}</span> • Status: {inc.status}
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">
                    MTTR: ~18 mins
                  </span>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-slate-400 text-xs">No active incidents logged. Uptime nominal.</div>
            )}
          </div>
        </div>
      </div>

      {/* AIOps Copilot Recommendation Alert */}
      <div className="bg-gradient-to-r from-indigo-500/10 via-purple-500/5 to-transparent border border-indigo-500/20 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center gap-4 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-bl-full pointer-events-none group-hover:scale-105 transition-transform"></div>
        <div className="p-3 bg-indigo-500 text-white rounded-xl shadow-md shrink-0">
          <Bot className="w-6 h-6 animate-pulse" />
        </div>
        <div className="space-y-1 flex-1">
          <div className="flex items-center gap-1.5">
            <h4 className="font-extrabold text-sm text-slate-800 dark:text-white">AI Copilot DORA Optimization Advisory</h4>
            <span className="px-1.5 py-0.5 bg-indigo-500/20 text-indigo-500 text-[8px] font-black uppercase rounded tracking-wider flex items-center gap-0.5">
              <Zap className="w-2.5 h-2.5" />
              Active Recommendation
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            DORA analytics indicate <strong className="text-indigo-500 dark:text-indigo-400">Mean Time to Restore (MTTR)</strong> was impacted by 18% due to manual gate checks on <code className="px-1 bg-slate-100 dark:bg-slate-950 rounded">auth-service</code>. EPDMS Copilot recommends enabling automatic canary analysis with GitOps rollback integrations.
          </p>
        </div>
        <button 
          onClick={() => toast.info("Copilot action: Creating GitLab CI/CD pre-approved rollback automation script.")}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl cursor-pointer shadow-md tracking-wide uppercase transition-all shrink-0 mt-3 md:mt-0"
        >
          Autoremediate Pipeline
        </button>
      </div>
    </div>
  );
}

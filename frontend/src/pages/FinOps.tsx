import React, { useEffect, useState } from "react";
import { 
  DollarSign, TrendingUp, AlertTriangle, ArrowRight, ShieldCheck, 
  HelpCircle, RefreshCw, Zap, Server, ChevronDown, Leaf, FileText, X, Terminal
} from "lucide-react";
import { api, type CostRecord } from "../api";

export default function FinOps() {
  const [costs, setCosts] = useState<CostRecord[]>([]);
  const [forecastService, setForecastService] = useState("payment-service");
  const [forecastData, setForecastData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [forecastLoading, setForecastLoading] = useState(false);

  // Drawer / Interactive states
  const [selectedRightsize, setSelectedRightsize] = useState<any | null>(null);
  const [applyingRightsize, setApplyingRightsize] = useState(false);

  async function loadCosts() {
    try {
      const data = await api.getCosts();
      setCosts(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function loadForecast() {
    setForecastLoading(true);
    try {
      const res = await api.getCostForecast(forecastService);
      setForecastData(res);
    } catch (e) {
      console.error(e);
    } finally {
      setForecastLoading(false);
    }
  }

  useEffect(() => {
    loadCosts();
  }, []);

  useEffect(() => {
    loadForecast();
  }, [forecastService, costs]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-500/30 border-t-indigo-600 animate-spin"></div>
          <span className="text-slate-400 text-sm font-semibold">Calculating cloud invoice metrics...</span>
        </div>
      </div>
    );
  }

  // Calculate stats
  const totalCost = costs.filter(c => c.date_str === "2026-06").reduce((sum, c) => sum + c.cost, 0);
  const totalSavings = costs.reduce((sum, c) => sum + c.savings, 0);
  const idleResources = costs.filter(c => c.is_idle);

  const chargebacks = [
    { team: "Transaction Eng", compute: 1090, db: 1700, cache: 350, total: 3140, budget: 3000, status: "Over Budget" },
    { team: "Security Eng", compute: 620, db: 850, cache: 0, total: 1470, budget: 2000, status: "Within Budget" },
    { team: "Platform Core", compute: 850, db: 0, cache: 150, total: 1000, budget: 1500, status: "Within Budget" }
  ];

  const carbonOffset = {
    co2_kg: 74.2,
    rating: "A+ Green Tier",
    offset_pct: 64,
    tips: "Deploying EKS nodes in AWS Oregon (us-west-2) reduces footprint by 32% compared to us-east-1."
  };

  const tfDiffs: Record<string, string> = {
    "billing-service": `diff --git a/terraform/billing.tf b/terraform/billing.tf
index d4e3a2c..8b7f1a3 100650
--- a/terraform/billing.tf
+++ b/terraform/billing.tf
@@ -12,5 +12,5 @@ resource "aws_instance" "billing_node" {
   ami           = var.ami_id
-  instance_type = "m5.large"
+  instance_type = "t3.medium"
   subnet_id     = aws_subnet.private_a.id
-  tags          = local.common_tags
+  tags          = merge(local.common_tags, { "FinOps:Optimized" = "true" })
 }`
  };

  const handleApplyRightsize = () => {
    setApplyingRightsize(true);
    setTimeout(() => {
      setApplyingRightsize(false);
      setSelectedRightsize(null);
      // Remove or mark resource as optimized
      setCosts(prev => prev.map(c => c.id === selectedRightsize.id ? { ...c, is_idle: false, cost: c.cost - c.savings, savings: 0 } : c));
    }, 2000);
  };

  // SVG Chart Calculation Helpers
  const renderSVGChart = () => {
    if (!forecastData || forecastData.historical.length === 0) return null;

    const hist = forecastData.historical;
    const fore = forecastData.forecast;
    const all = [...hist, ...fore];
    
    const maxVal = Math.max(...all.map(d => d.cost)) * 1.15;
    const minVal = Math.min(...all.map(d => d.cost)) * 0.85;
    const range = maxVal - minVal;

    const width = 600;
    const height = 240;
    const padding = 40;

    const getX = (idx: number) => padding + (idx * (width - 2 * padding)) / (all.length - 1);
    const getY = (val: number) => height - padding - ((val - minVal) * (height - 2 * padding)) / range;

    // Generate Path points
    const pointsHist = hist.map((d: any, idx: number) => `${getX(idx)},${getY(d.cost)}`);
    const pointsFore = fore.map((d: any, idx: number) => `${getX(hist.length + idx)},${getY(d.cost)}`);
    const allPoints = [...pointsHist, ...pointsFore].join(" ");
    
    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full text-slate-300">
        <defs>
          <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="foreGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        
        {/* Y Grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const val = minVal + ratio * range;
          const y = getY(val);
          return (
            <g key={idx}>
              <line x1={padding} y1={y} x2={width - padding} y2={y} stroke="currentColor" strokeOpacity="0.05" strokeDasharray="3 3" />
              <text x={padding - 8} y={y + 4} textAnchor="end" className="fill-slate-400 font-mono text-[9px] font-bold">
                ${val.toFixed(0)}
              </text>
            </g>
          );
        })}

        {/* X Labels */}
        {all.map((d, idx) => (
          <text key={idx} x={getX(idx)} y={height - padding + 16} textAnchor="middle" className="fill-slate-400 font-mono text-[9px] font-bold">
            {d.date_str}
          </text>
        ))}

        {/* Areas */}
        {pointsHist.length > 0 && (
          <polygon
            points={`${getX(0)},${height - padding} ${pointsHist.join(" ")} ${getX(hist.length - 1)},${height - padding}`}
            fill="url(#chartGrad)"
          />
        )}
        {pointsFore.length > 0 && (
          <polygon
            points={`${getX(hist.length - 1)},${height - padding} ${pointsHist[pointsHist.length - 1]} ${pointsFore.join(" ")} ${getX(all.length - 1)},${height - padding}`}
            fill="url(#foreGrad)"
          />
        )}

        {/* Lines */}
        <polyline points={pointsHist.join(" ")} fill="none" stroke="#6366f1" strokeWidth="2.5" />
        <polyline points={`${pointsHist[pointsHist.length - 1]} ${pointsFore.join(" ")}`} fill="none" stroke="#a855f7" strokeWidth="2.5" strokeDasharray="4 4" />

        {/* Nodes */}
        {hist.map((d: any, idx: number) => (
          <circle key={idx} cx={getX(idx)} cy={getY(d.cost)} r="4" fill="#6366f1" className="cursor-pointer" />
        ))}
        {fore.map((d: any, idx: number) => (
          <circle key={idx} cx={getX(hist.length + idx)} cy={getY(d.cost)} r="4" fill="#a855f7" className="cursor-pointer" />
        ))}
      </svg>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">FinOps Cost Center</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Analyze AWS billing partitions, detect over-allocated compute resources, and forecast future budgets.</p>
        </div>

        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-500 border border-indigo-500/25 text-xs font-semibold">
            AWS Account: 8234-9214-00
          </span>
          <button
            onClick={() => loadCosts()}
            className="p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-400 hover:text-slate-650 cursor-pointer border-slate-200 dark:border-slate-800 shadow-sm"
          >
            <RefreshCw className="w-4.5 h-4.5" />
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Month Spend (June)</span>
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-500 border border-indigo-500/25">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-black text-slate-800 dark:text-white">${totalCost.toLocaleString()}</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Across EKS, RDS, S3 resources</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Identified Savings</span>
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/25">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-black text-emerald-500">${totalSavings.toLocaleString()} / mo</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Potential optimization savings</p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Underutilized Instances</span>
            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/25">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="space-y-1">
            <h2 className="text-2xl font-black text-slate-800 dark:text-white">{idleResources.length} EC2 Nodes</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Idle status detected (&lt;5% CPU load)</p>
          </div>
        </div>
      </div>

      {/* Main Grid: Forecast Chart and Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Side: Scikit-learn Forecast graph */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="font-extrabold text-slate-800 dark:text-white">ML Cost Forecasting Trend</h3>
              <p className="text-xs text-slate-400">Plausible spending projections for the next 3 months using Linear Regression models.</p>
            </div>
            
            <div className="relative shrink-0">
              <select
                value={forecastService}
                onChange={(e) => setForecastService(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2 text-xs text-slate-700 dark:text-slate-350 focus:outline-none cursor-pointer pr-8 appearance-none"
              >
                <option value="payment-service">payment-service</option>
                <option value="auth-service">auth-service</option>
                <option value="billing-service">billing-service</option>
                <option value="notification-worker">notification-worker</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="h-60 border border-slate-100 dark:border-slate-800 rounded-xl p-4 flex items-center justify-center relative bg-slate-50/20 dark:bg-slate-950/20">
            {forecastLoading ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                Computing regression slopes...
              </div>
            ) : (
              renderSVGChart()
            )}
          </div>
          
          <div className="flex justify-center items-center gap-4 text-xs font-bold">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-indigo-500 inline-block"></span>
              <span className="text-slate-500">Historical spend</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t border-purple-500 border-dashed inline-block"></span>
              <span className="text-slate-500">AI projection (3 months)</span>
            </div>
          </div>
        </div>

        {/* Right Side: Cost optimization recommendations list */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 shrink-0">
              <h3 className="font-extrabold text-slate-800 dark:text-white">Optimization Ledger</h3>
              <p className="text-xs text-slate-400">Idle checks and right-sizing recommendations.</p>
            </div>

            <div className="p-4 divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto max-h-[320px] lg:max-h-none space-y-4">
              {idleResources.map((rec) => (
                <div key={rec.id} className="pt-4 first:pt-0 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-800 dark:text-slate-200">{rec.service_name}</span>
                        <span className="text-[9px] bg-amber-500/10 text-amber-500 font-extrabold px-1.5 py-0.5 rounded uppercase">Idle</span>
                      </div>
                      <p className="text-xs text-slate-400">Resource: {rec.resource_type} • Spend: ${rec.cost}/mo</p>
                    </div>
                    <span className="text-xs font-bold text-emerald-500 shrink-0">Save ${rec.savings}/mo</span>
                  </div>
                  
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 text-xs text-slate-650 dark:text-slate-350 flex items-start gap-2">
                    <Zap className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div className="w-full">
                      <span className="font-bold block mb-0.5">Recommended Remediations</span>
                      <p className="mb-2">{rec.recommendation}</p>
                      {tfDiffs[rec.service_name] && (
                        <button
                          onClick={() => setSelectedRightsize(rec)}
                          className="px-2.5 py-1 text-[10px] font-extrabold uppercase bg-indigo-500/10 hover:bg-indigo-500/15 text-indigo-500 rounded border border-indigo-500/25 cursor-pointer"
                        >
                          Show Terraform Mitigate Diff
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              
              {idleResources.length === 0 && (
                <div className="py-8 text-center text-slate-400 text-sm font-medium">
                  <ShieldCheck className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                  No underutilized instances flagged.
                </div>
              )}
            </div>
          </div>

          {/* Carbon Footprint Estimator Card at bottom */}
          <div className="p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-emerald-500/10 text-emerald-500 border border-emerald-500/25 rounded-lg shrink-0 mt-0.5">
                <Leaf className="w-4.5 h-4.5 text-emerald-500" />
              </div>
              <div className="space-y-0.5 text-xs">
                <span className="font-bold text-slate-850 dark:text-slate-200">Carbon Footprint Estimator</span>
                <p className="text-[10px] text-slate-400 leading-snug">{carbonOffset.tips}</p>
              </div>
            </div>

            <div className="text-right text-xs shrink-0">
              <span className="font-black text-emerald-500 block">{carbonOffset.co2_kg} kg CO2eq</span>
              <span className="text-[8px] font-extrabold bg-emerald-500/10 text-emerald-500 px-1.5 py-0.5 rounded uppercase tracking-wider border border-emerald-500/20">{carbonOffset.rating}</span>
            </div>
          </div>
        </div>

      </div>

      {/* Chargebacks / Showbacks Cost Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <div className="p-6 border-b border-slate-100 dark:border-slate-800">
          <h3 className="font-extrabold text-slate-800 dark:text-white text-base">Corporate Cost Chargebacks</h3>
          <p className="text-xs text-slate-400">Monthly cloud resource invoices chargeback allocations mapped to engineering teams.</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-[10px] font-extrabold uppercase text-slate-400 tracking-wider bg-slate-50/50 dark:bg-slate-900/20">
                <th className="py-3 px-6">Assigned Team</th>
                <th className="py-3 px-6">Compute Spend (EC2/EKS)</th>
                <th className="py-3 px-6">Database Spend (RDS)</th>
                <th className="py-3 px-6">Cache Spend (Elasticache)</th>
                <th className="py-3 px-6">Accumulated Cost</th>
                <th className="py-3 px-6">Budget Threshold</th>
                <th className="py-3 px-6">Budget Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {chargebacks.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/10">
                  <td className="py-4 px-6 font-bold text-slate-800 dark:text-slate-200">{row.team}</td>
                  <td className="py-4 px-6 font-mono text-slate-500 dark:text-slate-450">${row.compute.toLocaleString()}</td>
                  <td className="py-4 px-6 font-mono text-slate-500 dark:text-slate-450">${row.db.toLocaleString()}</td>
                  <td className="py-4 px-6 font-mono text-slate-500 dark:text-slate-450">${row.cache.toLocaleString()}</td>
                  <td className="py-4 px-6 font-extrabold text-slate-700 dark:text-slate-200">${row.total.toLocaleString()}</td>
                  <td className="py-4 px-6 font-mono text-slate-450">${row.budget.toLocaleString()}</td>
                  <td className="py-4 px-6">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide border ${
                      row.status === "Over Budget" 
                        ? "bg-red-500/10 text-red-500 border-red-500/20 animate-pulse" 
                        : "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                    }`}>
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rightsizing Git Diff Drawer */}
      {selectedRightsize && (
        <>
          <div 
            className="fixed inset-0 bg-slate-950/20 dark:bg-slate-950/45 backdrop-blur-xs z-40"
            onClick={() => setSelectedRightsize(null)}
          ></div>
          <div className="fixed right-0 top-0 bottom-0 w-120 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl z-50 flex flex-col animate-slide-left font-sans">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-500" />
                <div>
                  <h3 className="font-extrabold text-sm text-slate-800 dark:text-white">Terraform Rightsizing Diff</h3>
                  <p className="text-[10px] text-slate-400">Downgrade idle instance type config for {selectedRightsize.service_name}</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedRightsize(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-850 text-slate-400 hover:text-slate-650 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Code Diff Display */}
            <div className="flex-grow p-5 overflow-y-auto space-y-4">
              <div className="bg-slate-950 text-[11px] font-mono p-4 rounded-xl text-slate-350 overflow-x-auto shadow-inner border border-slate-900 leading-relaxed">
                {tfDiffs[selectedRightsize.service_name]?.split("\n").map((line, idx) => {
                  let lineClass = "text-slate-400";
                  if (line.startsWith("-")) lineClass = "bg-red-950/40 text-red-400 font-semibold";
                  if (line.startsWith("+")) lineClass = "bg-emerald-950/40 text-emerald-400 font-semibold";
                  if (line.startsWith("@@")) lineClass = "text-indigo-400 font-bold";
                  
                  return (
                    <div key={idx} className={`px-2 py-0.5 rounded-sm ${lineClass}`}>
                      {line}
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/10 text-xs text-amber-600 dark:text-amber-400 leading-normal flex gap-2">
                <AlertTriangle className="w-4.5 h-4.5 shrink-0 mt-0.5" />
                <span>Applying this mitigation executes a terraform deployment workflow in the background. Compute resource sizes will be reduced to save cost.</span>
              </div>
            </div>

            <div className="p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 flex gap-3">
              <button
                onClick={() => setSelectedRightsize(null)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-500"
              >
                Cancel
              </button>
              <button
                onClick={handleApplyRightsize}
                disabled={applyingRightsize}
                className="flex-1 py-2.5 rounded-xl bg-indigo-650 hover:bg-indigo-600 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
              >
                {applyingRightsize ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Running tf apply...
                  </>
                ) : "Execute tf apply"}
              </button>
            </div>
          </div>
        </>
      )}

    </div>
  );
}

// Simple inline Loader helper
function Loader2(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}

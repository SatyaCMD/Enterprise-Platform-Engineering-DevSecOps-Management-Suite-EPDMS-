import React, { useState, useEffect } from "react";
import { 
  Bot, LayoutDashboard, Server, GitBranch, ShieldAlert, DollarSign, 
  Settings, LogOut, Sun, Moon, Database, ChevronRight, User, Terminal,
  Bell, ChevronDown, CheckCircle2, ShieldCheck, Activity, X, AlertTriangle, FileText,
  Users, Lock, Flame, Percent, Search, Command, CheckSquare, ListTodo, BarChart2,
  HelpCircle
} from "lucide-react";

import { clearAuth, getAuthToken, getIsSandboxMode, api } from "./api";
import { WebSocketProvider, useWebSocket } from "./contexts/WebSocketContext";
import { ToastProvider, useToast } from "./contexts/ToastContext";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import DeveloperPortal from "./pages/DeveloperPortal";
import DevSecOps from "./pages/DevSecOps";
import Kubernetes from "./pages/Kubernetes";
import Incidents from "./pages/Incidents";
import FinOps from "./pages/FinOps";
import AIOps from "./pages/AIOps";
import EnterpriseConsole from "./pages/EnterpriseConsole";
import ArchitectureTopology from "./components/ArchitectureTopology";
import DoraDashboard from "./pages/DoraDashboard";

type TabType = string;

export default function App() {
  const [token, setToken] = useState<string | null>(getAuthToken());
  const [role, setRole] = useState<string | null>(localStorage.getItem("epdms_role"));
  const [username, setUsername] = useState<string | null>(localStorage.getItem("epdms_username"));

  const handleLoginSuccess = () => {
    setToken(getAuthToken());
    setRole(localStorage.getItem("epdms_role"));
    setUsername(localStorage.getItem("epdms_username"));
  };

  const handleLogout = () => {
    clearAuth();
    setToken(null);
    setRole(null);
    setUsername(null);
  };

  return (
    <ToastProvider>
      {!token ? (
        <Auth onLoginSuccess={handleLoginSuccess} />
      ) : (
        <WebSocketProvider key={token}>
          <AppShell 
            role={role} 
            username={username} 
            handleLogout={handleLogout} 
          />
        </WebSocketProvider>
      )}
    </ToastProvider>
  );
}

function AppShell({ role, username, handleLogout }: any) {
  const { subscribe } = useWebSocket();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<TabType>("dashboard");
  const [darkMode, setDarkMode] = useState<boolean>(true);
  const [sandboxMode, setSandboxMode] = useState<boolean>(false);

  // Tenant switchers
  const [selectedOrg, setSelectedOrg] = useState("Enterprise Banking Corp");
  const [selectedTeam, setSelectedTeam] = useState("Transaction Eng");
  const [selectedProject, setSelectedProject] = useState("Retail Core Payments");
  
  const [showOrgDropdown, setShowOrgDropdown] = useState(false);
  const [showTeamDropdown, setShowTeamDropdown] = useState(false);
  const [showProjectDropdown, setShowProjectDropdown] = useState(false);

  // Notification states
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Command Palette states
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");

  const orgs = ["Enterprise Banking Corp", "Fintech Holdings LLC"];
  const teamsMap: Record<string, string[]> = {
    "Enterprise Banking Corp": ["Transaction Eng", "Security Eng", "Platform Core"],
    "Fintech Holdings LLC": ["Acquisitions Dev", "Risk Operations"]
  };
  const projectsMap: Record<string, string[]> = {
    "Transaction Eng": ["Retail Core Payments", "Ledger Sync Engine"],
    "Security Eng": ["Zero Trust Guard", "Identity Gateway"],
    "Platform Core": ["IDP Control Plane Console", "Developer Sandbox"],
    "Acquisitions Dev": ["Checkout Widget", "Card Processor API"],
    "Risk Operations": ["Fraud Detector ML", "Risk Analytics"]
  };

  // Sync dark mode rules on mount
  useEffect(() => {
    const root = window.document.documentElement;
    if (darkMode) {
      root.classList.add("dark");
      document.body.classList.add("dark");
    } else {
      root.classList.remove("dark");
      document.body.classList.remove("dark");
    }
  }, [darkMode]);

  // Check backend availability
  useEffect(() => {
    const interval = setInterval(() => {
      setSandboxMode(getIsSandboxMode());
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  // Fetch initial REST notifications
  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const data = await api.getNotifications();
        setNotifications(data);
        setUnreadCount(data.length);
      } catch (e) {
        console.error("Failed to load notifications", e);
      }
    };
    fetchNotifications();
  }, []);

  // Subscribe to real-time WebSocket notifications (Task 5)
  useEffect(() => {
    const unsubscribe = subscribe("notification", (notif: any) => {
      setNotifications(prev => [notif, ...prev]);
      setUnreadCount(prev => prev + 1);
    });
    return () => unsubscribe();
  }, [subscribe]);

  // Ctrl+K keyboard shortcut listener for Command Palette (Task 3)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const getMenuItems = () => {
    switch (role) {
      case "Platform Admin":
        return [
          { id: "dashboard", label: "Overview Dashboard", icon: LayoutDashboard },
          { id: "dora", label: "DORA Metrics", icon: BarChart2 },
          { id: "architecture", label: "Architecture Topology", icon: GitBranch },
          { id: "catalog", label: "Developer Catalog", icon: Server },
          { id: "vault", label: "Vault Secrets", icon: Lock },
          { id: "opa", label: "OPA Policies", icon: ShieldCheck },
          { id: "kubernetes", label: "Kubernetes Clusters", icon: Database },
          { id: "observability", label: "Observability Hub", icon: Activity },
          { id: "finops", label: "FinOps Cost Control", icon: DollarSign },
          { id: "audit", label: "Immutable Audit Logs", icon: FileText },
          { id: "flags", label: "Feature Flags", icon: Settings },
          { id: "settings", label: "Platform Settings", icon: Settings },
        ];
      case "SRE Engineer":
        return [
          { id: "dashboard", label: "Overview Dashboard", icon: LayoutDashboard },
          { id: "dora", label: "DORA Metrics", icon: BarChart2 },
          { id: "architecture", label: "Architecture Topology", icon: GitBranch },
          { id: "incidents", label: "Active Incidents", icon: AlertTriangle },
          { id: "chaos", label: "Chaos Engineering", icon: Flame },
          { id: "logs", label: "stdout Logs", icon: Terminal },
          { id: "metrics", label: "Metrics Telemetry", icon: Activity },
          { id: "traces", label: "Trace Spans", icon: GitBranch },
          { id: "kubernetes", label: "Kubernetes Nodes", icon: Database },
        ];
      case "Developer":
      default:
        return [
          { id: "dashboard", label: "Overview Dashboard", icon: LayoutDashboard },
          { id: "dora", label: "DORA Metrics", icon: BarChart2 },
          { id: "architecture", label: "Architecture Topology", icon: GitBranch },
          { id: "services", label: "My Services", icon: Server },
          { id: "portal", label: "Developer Portal", icon: LayoutDashboard },
          { id: "pipelines", label: "CI/CD Pipelines", icon: GitBranch },
          { id: "logs", label: "Build Logs", icon: Terminal },
          { id: "marketplace", label: "Self-Service Marketplace", icon: DollarSign },
          { id: "ai_assistant", label: "AI Query Assistant", icon: Bot },
          { id: "settings", label: "Developer Settings", icon: Settings },
        ];
    }
  };

  const menuItems = getMenuItems();

  const renderPageContent = () => {
    switch (activeTab) {
      case "dashboard":
        return <Dashboard initialTab="overview" />;
      case "dora":
        return <DoraDashboard />;
      case "architecture":
        return <ArchitectureTopology />;
      case "observability":
      case "metrics":
      case "traces":
        return <Dashboard initialTab="observability" />;
      case "catalog":
      case "services":
      case "portal":
        return <DeveloperPortal initialPortalTab="catalog" />;
      case "marketplace":
        return <DeveloperPortal initialPortalTab="marketplace" />;
      case "devsecops":
      case "pipelines":
        return <DevSecOps initialSubTab="orchestrator" />;
      case "kubernetes":
        return <Kubernetes />;
      case "incidents":
        return <Incidents initialSubTab="incidents" />;
      case "chaos":
        return <Incidents initialSubTab="chaos" />;
      case "finops":
        return <FinOps />;
      case "aiops":
      case "logs":
        return <AIOps initialTab="classifier" />;
      case "ai_assistant":
        return <AIOps initialTab="nlp" />;
      case "vault":
        return <EnterpriseConsole initialSection="vault" />;
      case "opa":
        return <EnterpriseConsole initialSection="opa" />;
      case "audit":
        return <EnterpriseConsole initialSection="audit" />;
      case "flags":
        return <EnterpriseConsole initialSection="flags" />;
      case "settings":
        return <EnterpriseConsole initialSection="flags" />;
      default:
        return <Dashboard initialTab="overview" />;
    }
  };

  // Predefined system commands for the Command Palette
  const systemCommands = [
    { label: "Go to Dashboard", action: () => setActiveTab("dashboard"), category: "Navigation" },
    { label: "Go to Architecture Topology", action: () => setActiveTab("architecture"), category: "Navigation" },
    { label: "Go to Developer Portal", action: () => setActiveTab("portal"), category: "Navigation" },
    { label: "Go to AI Assistant", action: () => setActiveTab("ai_assistant"), category: "Navigation" },
    { label: "Scale payment-service", action: () => toast.success("Executing: kubectl scale deployment payment-service --replicas=3"), category: "Kubernetes Action" },
    { label: "Trigger PostgreSQL Secret Rotation", action: () => toast.success("Rotating database access vault keys..."), category: "Security Compliance" },
    { label: "Trigger Chaos Latency Experiment", action: () => toast.success("Chaos test started: Injecting 250ms delay in api-gateway ingress."), category: "Chaos Engineering" }
  ];

  const filteredCommands = systemCommands.filter(cmd => 
    cmd.label.toLowerCase().includes(commandQuery.toLowerCase()) ||
    cmd.category.toLowerCase().includes(commandQuery.toLowerCase())
  );

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-800 dark:text-slate-100 overflow-hidden transition-colors">
      
      {/* Animated Sidebar Navigation */}
      <aside className="w-68 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 transition-all duration-300">
        
        {/* Brand Header */}
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className={`p-2.5 rounded-xl text-white shadow-lg ${
            role === "Platform Admin" ? "bg-indigo-600 shadow-indigo-650/10" :
            role === "SRE Engineer" ? "bg-amber-600 shadow-amber-650/10" :
            "bg-emerald-600 shadow-emerald-655/10"
          }`}>
            <Terminal className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h1 className="font-extrabold text-sm text-slate-850 dark:text-white tracking-tight leading-none uppercase">EPDMS Console</h1>
            <span className={`text-[10px] font-extrabold uppercase tracking-widest mt-1.5 inline-block ${
              role === "Platform Admin" ? "text-indigo-500" :
              role === "SRE Engineer" ? "text-amber-500" :
              "text-emerald-500"
            }`}>Platform Control</span>
          </div>
        </div>

        {/* Sidebar Menu items */}
        <nav className="flex-grow p-4 space-y-1 overflow-y-auto">
          {menuItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as TabType)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                  isActive 
                    ? (role === "Platform Admin" ? "bg-indigo-650 text-white shadow-md shadow-indigo-600/10" :
                       role === "SRE Engineer" ? "bg-amber-650 text-white shadow-md shadow-amber-600/10" :
                       "bg-emerald-650 text-white shadow-md shadow-emerald-600/10")
                    : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <item.icon className="w-4.5 h-4.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* User profile details container */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/30 space-y-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl shrink-0 ${
              role === "Platform Admin" ? "bg-indigo-500/10 text-indigo-500" :
              role === "SRE Engineer" ? "bg-amber-500/10 text-amber-500" :
              "bg-emerald-500/10 text-emerald-500"
            }`}>
              <User className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0 flex-grow text-left">
              <span className="font-bold text-xs text-slate-800 dark:text-slate-200 block truncate">{username}</span>
              <span className={`text-[9px] font-extrabold uppercase tracking-wider block truncate ${
                role === "Platform Admin" ? "text-indigo-500" :
                role === "SRE Engineer" ? "text-amber-500" :
                "text-emerald-500"
              }`}>{role}</span>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-850 pt-3">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-650 cursor-pointer transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/15 text-[10px] font-extrabold tracking-wide uppercase transition-all cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Logout
            </button>
          </div>
        </div>

      </aside>

      {/* Main Panel Workspace */}
      <main className="flex-grow flex flex-col min-w-0 relative">
        
        {/* Dashboard Header Bar */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-6 shrink-0 z-20">
          
          {/* Breadcrumbs and role indicator */}
          <div className="flex items-center gap-3 text-xs font-semibold text-slate-400">
            <span className="flex items-center gap-2">
              <span>EPDMS Core Plane</span>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-slate-800 dark:text-slate-200 capitalize font-bold">
                {activeTab.replace("_", " ")}
              </span>
            </span>
          </div>

          {/* Center Search Input Trigger (Command Palette Entry) */}
          <button 
            onClick={() => setIsCommandPaletteOpen(true)}
            className="hidden md:flex items-center gap-2.5 px-3.5 py-1.5 w-64 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-850 hover:border-slate-300 dark:hover:border-slate-800 text-slate-400 text-xs rounded-xl text-left cursor-pointer transition-all"
          >
            <Search className="w-4 h-4 text-slate-400" />
            <span>Search or command...</span>
            <kbd className="ml-auto font-mono text-[9px] bg-slate-150 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-250 dark:border-slate-700/60 text-slate-500">Ctrl K</kbd>
          </button>

          {/* Switchers & Notification bell */}
          <div className="flex items-center gap-4">
            
            {/* Context switchers */}
            <div className="hidden lg:flex items-center gap-2 bg-slate-50 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-850">
              {/* Org dropdown */}
              <div className="relative">
                <button 
                  onClick={() => { setShowOrgDropdown(!showOrgDropdown); setShowTeamDropdown(false); setShowProjectDropdown(false); }}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-550 dark:text-slate-350 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-lg cursor-pointer"
                >
                  <span>Org: {selectedOrg}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {showOrgDropdown && (
                  <div className="absolute top-9 left-0 w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-1 z-35">
                    {orgs.map(org => (
                      <button
                        key={org}
                        onClick={() => {
                          setSelectedOrg(org);
                          const newTeams = teamsMap[org] || [];
                          setSelectedTeam(newTeams[0] || "");
                          const newProjs = projectsMap[newTeams[0] || ""] || [];
                          setSelectedProject(newProjs[0] || "");
                          setShowOrgDropdown(false);
                        }}
                        className="w-full text-left px-4 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold cursor-pointer"
                      >
                        {org}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              
              <div className="w-px h-3.5 bg-slate-200 dark:bg-slate-800"></div>

              {/* Project dropdown */}
              <div className="relative">
                <button 
                  onClick={() => { setShowProjectDropdown(!showProjectDropdown); setShowOrgDropdown(false); setShowTeamDropdown(false); }}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-550 dark:text-slate-350 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-lg cursor-pointer"
                >
                  <span>Project: {selectedProject}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>
                {showProjectDropdown && (
                  <div className="absolute top-9 right-0 w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-1 z-35">
                    {(projectsMap[selectedTeam] || []).map(proj => (
                      <button
                        key={proj}
                        onClick={() => {
                          setSelectedProject(proj);
                          setShowProjectDropdown(false);
                        }}
                        className="w-full text-left px-4 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold cursor-pointer"
                      >
                        {proj}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Live Status indicator */}
            <div className="hidden lg:flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 text-[9px] font-extrabold tracking-wide uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
              Live Node Connected
            </div>

            {/* Notification bell and badge */}
            <div className="relative">
              <button
                onClick={() => {
                  setIsNotificationOpen(true);
                  setUnreadCount(0);
                }}
                className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-650 dark:text-slate-300 cursor-pointer relative border border-slate-250/20"
              >
                <Bell className="w-4.5 h-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute top-[-3px] right-[-3px] px-1.5 py-0.5 text-[8px] font-black bg-red-500 text-white rounded-full border-2 border-white dark:border-slate-900 animate-bounce">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>

          </div>
        </header>

        {/* Local Sandbox alert banner */}
        {sandboxMode && (
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-6 py-2.5 text-xs text-amber-600 dark:text-amber-400 font-bold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping"></span>
              ⚠️ Running in Local Sandbox Simulation Mode (FastAPI backend is offline)
            </span>
            <span className="text-[9px] opacity-75 font-mono">Check port 8000 configurations</span>
          </div>
        )}

        {/* Scrollable View Content container */}
        <div className="flex-grow p-6 overflow-y-auto min-h-0 bg-slate-50 dark:bg-slate-950">
          <div className="max-w-7xl mx-auto h-full">
            {renderPageContent()}
          </div>
        </div>

      </main>

      {/* Notification Center Drawer (Task 5) */}
      {isNotificationOpen && (
        <>
          <div 
            className="fixed inset-0 bg-slate-950/25 dark:bg-slate-950/45 backdrop-blur-xs z-40 transition-opacity"
            onClick={() => setIsNotificationOpen(false)}
          ></div>
          
          <div className="fixed right-0 top-0 bottom-0 w-96 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl z-50 flex flex-col animate-slide-left">
            <div className="p-5 border-b border-slate-200 dark:border-slate-850 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/30">
              <div className="flex items-center gap-2.5">
                <Bell className="w-5 h-5 text-indigo-500 animate-bounce" />
                <div>
                  <h3 className="font-extrabold text-sm text-slate-800 dark:text-white leading-none">Notification Hub</h3>
                  <span className="text-[10px] text-slate-400">WebSocket Live Signals Desk</span>
                </div>
              </div>
              <button 
                onClick={() => setIsNotificationOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-850 text-slate-450 hover:text-slate-650 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Notifications feed */}
            <div className="flex-grow overflow-y-auto p-4 space-y-3">
              {notifications.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                  <span className="text-xs font-semibold">All workspaces fully nominal</span>
                </div>
              ) : (
                notifications.map((notif, index) => {
                  const isCritical = notif.severity === "Critical" || notif.severity === "High" || notif.type === "Incident Created";
                  return (
                    <div 
                      key={notif.id || index}
                      className={`p-3.5 rounded-xl border flex gap-3 text-xs transition-all ${
                        isCritical
                          ? "bg-red-500/5 border-red-500/15 text-red-700 dark:text-red-400"
                          : "bg-slate-50/50 dark:bg-slate-850/30 border-slate-200 dark:border-slate-850/80 text-slate-700 dark:text-slate-350"
                      }`}
                    >
                      <div className="shrink-0 mt-0.5">
                        {isCritical ? (
                          <AlertTriangle className="w-4.5 h-4.5 text-red-500" />
                        ) : (
                          <FileText className="w-4.5 h-4.5 text-indigo-500" />
                        )}
                      </div>
                      <div className="space-y-1 min-w-0 flex-grow text-left">
                        <div className="flex justify-between items-center gap-2">
                          <span className="font-bold truncate">{notif.title || notif.type}</span>
                          <span className="text-[8px] text-slate-400 font-mono">
                            {notif.timestamp ? new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Just Now"}
                          </span>
                        </div>
                        <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">{notif.details}</p>
                        <span className="inline-block text-[8px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-450 mt-1">
                          {notif.type || "Event"}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-slate-850 bg-slate-50/50 dark:bg-slate-950/20">
              <button 
                onClick={() => {
                  setNotifications([]);
                  setUnreadCount(0);
                }}
                className="w-full py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-white hover:bg-slate-200/50 font-extrabold rounded-xl text-[10px] uppercase tracking-wider cursor-pointer transition-colors"
              >
                Clear Notifications Feed
              </button>
            </div>
          </div>
        </>
      )}

      {/* Global search Command Palette (Task 3) */}
      {isCommandPaletteOpen && (
        <>
          <div 
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 transition-opacity"
            onClick={() => setIsCommandPaletteOpen(false)}
          ></div>
          
          <div className="fixed top-[20%] left-1/2 -translate-x-1/2 w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-55 flex flex-col overflow-hidden animate-fade-in">
            <div className="p-4 border-b border-slate-150 dark:border-slate-850 flex items-center gap-3">
              <Command className="w-5 h-5 text-indigo-500" />
              <input
                type="text"
                autoFocus
                placeholder="Type a navigation link or administration command..."
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                className="flex-grow bg-transparent border-none text-sm text-slate-800 dark:text-white placeholder-slate-450 focus:outline-none"
              />
              <kbd className="font-mono text-[9px] bg-slate-100 dark:bg-slate-850 px-2 py-1 rounded text-slate-450 border border-slate-200/60 dark:border-slate-800">ESC</kbd>
            </div>

            <div className="max-h-72 overflow-y-auto p-2.5">
              {filteredCommands.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-450 flex flex-col items-center gap-1">
                  <HelpCircle className="w-6 h-6 stroke-1" />
                  <span>No matching commands found.</span>
                </div>
              ) : (
                filteredCommands.map((cmd, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      cmd.action();
                      setIsCommandPaletteOpen(false);
                      setCommandQuery("");
                    }}
                    className="w-full text-left px-3.5 py-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/40 flex items-center justify-between text-xs transition-colors cursor-pointer"
                  >
                    <span className="font-bold text-slate-800 dark:text-slate-200">{cmd.label}</span>
                    <span className="text-[9px] uppercase tracking-wider font-extrabold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-450">
                      {cmd.category}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}

    </div>
  );
}

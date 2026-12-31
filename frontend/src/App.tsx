import React, { useEffect, useState, useCallback } from "react";
import { loadConfig, type ProjectConfig } from "./bridge";
import { Home } from "./pages/Home";
import { Search } from "./pages/Search";
import { Repo } from "./pages/Repo";
import { SidebarCollapseButton } from "./components/ui/SidebarCollapseButton";
import "./App.css";
import "./components/ui/uiComponents.css";

type ActiveTab = "home" | "search" | "repo";

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>("home");
  const [config, setConfig] = useState<ProjectConfig | null>(null);
  const [repoPathDisplay, setRepoPathDisplay] = useState<string>("Loading...");
  const [notice, setNotice] = useState<string | null>(null);
  const [homeResetCounter, setHomeResetCounter] = useState<number>(0);

  // Sidebar collapse state with localStorage persistence
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem("dsa_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const toggleSidebar = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("dsa_sidebar_collapsed", String(next));
      } catch {
        // ignore localStorage errors in sandboxed environments
      }
      return next;
    });
  }, []);

  // Global Ctrl+B shortcut to toggle sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  useEffect(() => {
    async function init() {
      try {
        const resp = await loadConfig();
        if (resp.ok && resp.data?.success && resp.data.config) {
          const cfg = resp.data.config;
          setConfig(cfg);
          const fullPath = cfg.repository_path || cfg.repository || "Not configured";
          const folderName = fullPath.split(/[\\/]/).filter(Boolean).pop() || fullPath;
          setRepoPathDisplay(folderName);
        } else {
          setRepoPathDisplay("No repository configured");
        }
      } catch {
        setRepoPathDisplay("Connection error");
      }
    }
    init();
  }, []);

  const handleConfigUpdated = (newConfig: ProjectConfig) => {
    setConfig(newConfig);
    const fullPath = newConfig.repository_path || newConfig.repository || "Not configured";
    const folderName = fullPath.split(/[\\/]/).filter(Boolean).pop() || fullPath;
    setRepoPathDisplay(folderName);
  };

  const handleNavClick = (tab: ActiveTab) => {
    if (tab === "home") {
      setActiveTab("home");
      setHomeResetCounter((c) => c + 1);
      setNotice(null);
    } else if (tab === "search") {
      setActiveTab("search");
      setNotice(null);
    } else if (tab === "repo") {
      setActiveTab("repo");
      setNotice(null);
    }
  };

  const repoFullPath = config?.repository_path || config?.repository || "";

  return (
    <div className={`desktop-layout ${isSidebarCollapsed ? "sidebar-is-collapsed" : ""}`}>
      {/* ── 1. PERSISTENT COLLAPSIBLE DESKTOP SIDEBAR ── */}
      <aside className={`desktop-sidebar ${isSidebarCollapsed ? "is-collapsed" : ""}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand">
            {isSidebarCollapsed ? (
              <div className="brand-mark" title="DSA Organizer">
                <img className="brand-logo" src="/dsa-organizer-logo.svg" alt="DSA Organizer" />
              </div>
            ) : (
              <div className="brand-lockup">
                <img className="brand-logo" src="/dsa-organizer-logo.svg" alt="" />
                <div>
                <div className="brand-title">
                  DSA ORGANIZER
                </div>
                <div className="brand-subtitle">DEVELOPER WORKSTATION</div>
                </div>
              </div>
            )}
          </div>
          <SidebarCollapseButton isCollapsed={isSidebarCollapsed} onClick={toggleSidebar} />
        </div>

        <nav className="sidebar-nav">
          <button
            className={`nav-item ${activeTab === "home" ? "active" : ""}`}
            onClick={() => handleNavClick("home")}
            id="nav-home"
            title={isSidebarCollapsed ? "Home (Ctrl+B to toggle sidebar)" : undefined}
          >
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 11l9-8 9 8M5 10v10h14V10"/><circle cx="12" cy="15" r="2"/>
            </svg>
            <span className="nav-text">Home</span>
            {activeTab === "home" && <span className="nav-active-pip" />}
          </button>

          <button
            className={`nav-item ${activeTab === "search" ? "active" : ""}`}
            onClick={() => handleNavClick("search")}
            id="nav-search"
            title={isSidebarCollapsed ? "Search (Ctrl+B to toggle sidebar)" : undefined}
          >
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>
            </svg>
            <span className="nav-text">Search</span>
            {activeTab === "search" && <span className="nav-active-pip" />}
          </button>

          <button
            className={`nav-item ${activeTab === "repo" ? "active" : ""}`}
            onClick={() => handleNavClick("repo")}
            id="nav-repo"
            title={isSidebarCollapsed ? "Repository & Git (Ctrl+B to toggle sidebar)" : undefined}
          >
            <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 6h9M18 6h3M3 12h3M12 12h9M3 18h11M20 18h1"/><circle cx="15" cy="6" r="3"/><circle cx="9" cy="12" r="3"/><circle cx="17" cy="18" r="2.5"/>
            </svg>
            <span className="nav-text">Repository & Git</span>
            {activeTab === "repo" && <span className="nav-active-pip" />}
          </button>
        </nav>

        {/* Sidebar Footer: Repository Indicator */}
        <div className="sidebar-footer">
          <div
            className="repo-indicator"
            title={repoFullPath || "No repository configured"}
          >
            <span className="repo-dot" />
            {!isSidebarCollapsed && (
              <div className="repo-info">
                <span className="repo-label">REPOSITORY</span>
                <span className="repo-name">{repoPathDisplay}</span>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ── 2. MAIN APPLICATION CONTENT WITH SMOOTH TRANSITION ── */}
      <main className="desktop-main">
        {notice && (
          <div className="desktop-global-notice">
            <span>{notice}</span>
            <button className="notice-dismiss-btn" onClick={() => setNotice(null)}>
              ✕
            </button>
          </div>
        )}

        <div key={activeTab} className="page-entrance-container">
          {activeTab === "home" && (
            <Home
              repoPath={repoFullPath}
              onNavigateToRepo={() => handleNavClick("repo")}
              resetViewTrigger={homeResetCounter}
            />
          )}
          {activeTab === "search" && (
            <Search
              repoPath={repoFullPath}
            />
          )}
          {activeTab === "repo" && (
            <Repo
              repoPath={repoFullPath}
              onConfigUpdated={handleConfigUpdated}
            />
          )}
        </div>
      </main>
    </div>
  );
};

export default App;

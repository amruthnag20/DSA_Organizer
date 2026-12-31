import React, { useEffect, useState, useCallback } from "react";
import {
  getDashboardStats,
  scanRepository,
  type DashboardStats,
  type ProblemRecord,
  type ScanResult,
} from "../bridge";
import { rescanAndRefreshDashboard } from "../rescanWorkflow";
import { StatCard } from "../components/dashboard/StatCard";
import { CategoryBreakdown } from "../components/dashboard/CategoryBreakdown";
import { RecentProblems } from "../components/dashboard/RecentProblems";
import { ActivityHeatmap } from "../components/dashboard/ActivityHeatmap";
import { AddProblemModal } from "../components/dashboard/AddProblemModal";
import { CategoryDetailView } from "../components/dashboard/CategoryDetailView";
import { ProblemDetailModal } from "../components/dashboard/ProblemDetailModal";
import { RescanModal } from "../components/dashboard/RescanModal";
import { AddProblemButton } from "../components/ui/AddProblemButton";
import { StatusAlert } from "../components/ui/StatusAlert";

interface HomeProps {
  repoPath?: string;
  onNavigateToRepo?: () => void;
  resetViewTrigger?: number;
}

export const Home: React.FC<HomeProps> = ({ repoPath, resetViewTrigger }) => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [rescanLoading, setRescanLoading] = useState<boolean>(false);
  const [isRescanModalOpen, setIsRescanModalOpen] = useState<boolean>(false);
  const [rescanResult, setRescanResult] = useState<ScanResult | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{
    type: "info" | "success" | "error";
    message: string;
  } | null>(null);

  // Navigation states for Category View and Problem Detail
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedProblem, setSelectedProblem] = useState<ProblemRecord | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(false);

  // If user clicks sidebar 'Home', reset subview navigation to root dashboard
  useEffect(() => {
    if (resetViewTrigger !== undefined) {
      setSelectedCategory(null);
      setSelectedProblem(null);
      setIsDetailOpen(false);
      setIsAddModalOpen(false);
      setIsRescanModalOpen(false);
    }
  }, [resetViewTrigger]);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await getDashboardStats(repoPath);
      if (resp.ok && resp.data && resp.data.success) {
        setStats(resp.data);
      } else {
        setError(resp.error || resp.data?.error || "Failed to load dashboard statistics.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Connection error: ${msg}`);
    } finally {
      setLoading(false);
    }
  }, [repoPath]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleRescan = async () => {
    setRescanLoading(true);
    setActionNotice({ type: "info", message: "Scanning repository for source files..." });
    try {
      const result = await rescanAndRefreshDashboard(repoPath, scanRepository, getDashboardStats);
      if (result.status === "success") {
        // Refresh all dashboard panels using the backend's current repository scan.
        setStats(result.dashboard);
        setRescanResult(result.scanResult);
        setIsRescanModalOpen(true);
        setError(null);
        const total = result.dashboard.total_problems;
        setActionNotice({
          type: "success",
          message: `Rescan complete: ${total} problem${total === 1 ? "" : "s"} recognized.`,
        });
      } else if (result.status === "refresh-failed") {
        setActionNotice({
          type: "error",
          message: `Repository scan completed, but dashboard refresh failed: ${result.error}`,
        });
      } else {
        setActionNotice({
          type: "error",
          message: `Rescan failed: ${result.error}`,
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setActionNotice({ type: "error", message: `Rescan failed: ${msg}` });
    } finally {
      setRescanLoading(false);
    }
  };

  const handleRescanDashboardUpdated = (updatedStats: DashboardStats) => {
    setStats(updatedStats);
    setError(null);
  };

  const handleAddProblem = () => {
    setIsAddModalOpen(true);
  };

  const handleAddProblemSuccess = async (_filePath: string, title: string, category: string) => {
    setActionNotice({
      type: "success",
      message: `Problem '${title}' created successfully in '${category}'. Refreshing dashboard...`,
    });
    // Refresh authoritative backend statistics
    await fetchStats();
  };

  const handleOpenProblem = (problem: ProblemRecord) => {
    setSelectedProblem(problem);
    setIsDetailOpen(true);
  };

  if (loading && !stats) {
    return (
      <div className="home-loading-view">
        <div className="loading-spinner" />
        <p className="loading-text">Loading repository dashboard...</p>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="home-error-view">
        <div className="error-card">
          <div className="error-icon">⚠️</div>
          <h3 className="error-title">Unable to Load Dashboard</h3>
          <p className="error-message">{error}</p>
          <button className="primary-btn" onClick={fetchStats}>
            ↺ Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const isRepoEmpty = !stats || stats.total_problems === 0;

  return (
    <div className="home-dashboard">
      {/* If a category is selected, render CategoryDetailView */}
      {selectedCategory ? (
        <CategoryDetailView
          category={selectedCategory}
          repoPath={repoPath}
          onBackToHome={() => setSelectedCategory(null)}
          onSelectProblem={handleOpenProblem}
          onAddProblem={handleAddProblem}
        />
      ) : (
        <>
          {/* Futuristic Page Header Bar */}
          <div className="dashboard-page-header">
            <div className="page-header-main">
              <div className="page-header-tag">
                <span className="header-tag-bracket">//</span>
                <span className="header-tag-text">OVERVIEW</span>
                <span className="header-tag-pulse" />
              </div>
              <div className="page-header-title-row">
                <span className="page-header-icon" aria-hidden="true">⌂</span>
                <h1 className="page-header-title">DSA Practice Overview</h1>
              </div>
              <p className="page-header-subtitle">
                Real repository statistics and recorded activity
              </p>
            </div>

            <div className="page-header-actions">
              <AddProblemButton id="btn-add-problem" onClick={handleAddProblem} />
              <button
                className="action-btn secondary-action-btn"
                onClick={handleRescan}
                disabled={rescanLoading}
                id="btn-rescan"
              >
                {rescanLoading ? "Rescanning..." : "↺ Rescan"}
              </button>
            </div>
          </div>

          {/* Action Notification Banner */}
          {actionNotice && (
            <StatusAlert variant={actionNotice.type === "error" ? "error" : actionNotice.type === "success" ? "ok" : "info"} className="home-action-alert">
              {actionNotice.message}
              <button
                className="notice-close-btn"
                onClick={() => setActionNotice(null)}
                aria-label="Dismiss message"
              >
                ✕
              </button>
            </StatusAlert>
          )}

          {/* Two-Column Home Layout: Main Activity (Left) + Quick Overview (Right) */}
          <div className="home-two-col-grid">
            {/* Left Column: Recent Problems (or Empty State) + Activity Heatmap */}
            <div className="home-left-col stagger-1">
              {isRepoEmpty ? (
                <div className="empty-repo-card">
                  <div className="empty-repo-icon">📂</div>
                  <h2 className="empty-repo-title">No DSA problems found in repository</h2>
                  <p className="empty-repo-description">
                    Add your first DSA problem to start building your recorded repository
                    activity and dashboard metrics.
                  </p>
                  <div className="empty-repo-actions">
                    <button
                      className="action-btn primary-action-btn"
                      onClick={handleAddProblem}
                    >
                      + Add First Problem
                    </button>
                    <button
                      className="action-btn secondary-action-btn"
                      onClick={handleRescan}
                      disabled={rescanLoading}
                    >
                      {rescanLoading ? "Rescanning..." : "↺ Rescan Repository"}
                    </button>
                  </div>
                </div>
              ) : (
                <RecentProblems
                  problems={stats.recent_problems || []}
                  onSelectProblem={handleOpenProblem}
                />
              )}

              <ActivityHeatmap heatmapWeeks={stats?.heatmap_weeks || []} />
            </div>

            {/* Right Column: Compact Vertical Statistics + Categories */}
            <aside className="home-right-col stagger-2">
              <div className="home-stats-stack" aria-label="Practice statistics">
                <StatCard
                  title="Total Problems"
                  value={stats?.total_problems ?? 0}
                  subtitle="Recognized solutions"
                  accentColor="var(--text-primary)"
                />
                <StatCard
                  title="This Week"
                  value={stats?.this_week ?? 0}
                  subtitle="Mon → Sun activity"
                  accentColor="var(--secondary-accent-text)"
                />
                <StatCard
                  title="Current Streak"
                  value={`${stats?.current_streak ?? 0} ${
                    stats?.current_streak === 1 ? "day" : "days"
                  }`}
                  subtitle={`Best: ${stats?.longest_streak ?? 0} ${
                    stats?.longest_streak === 1 ? "day" : "days"
                  }`}
                  accentColor="var(--accent-text)"
                />
              </div>

              <CategoryBreakdown
                categoryCounts={stats?.category_counts || {}}
                mostPracticed={stats?.most_practiced_categories || []}
                leastPracticed={stats?.least_practiced_categories || []}
                onSelectCategory={(cat) => setSelectedCategory(cat)}
              />
            </aside>
          </div>
        </>
      )}

      {/* Add Problem Desktop Modal */}
      <AddProblemModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={handleAddProblemSuccess}
        repoPath={repoPath}
        initialCategory={selectedCategory || undefined}
      />

      {/* Read-Only Problem Detail Modal */}
      <ProblemDetailModal
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedProblem(null);
        }}
        filePath={selectedProblem?.file_path || selectedProblem?.rel_path || null}
        repoPath={repoPath}
        initialTitle={selectedProblem?.title}
      />
      <RescanModal
        isOpen={isRescanModalOpen}
        onClose={() => setIsRescanModalOpen(false)}
        repoPath={repoPath}
        initialScanResult={rescanResult}
        onDashboardUpdated={handleRescanDashboardUpdated}
      />
    </div>
  );
};

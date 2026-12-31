/**
 * Repo.tsx -- Phase 5 & 5.1: Repository & Git Dashboard
 *
 * Shows:
 *  1. Repository Configuration (Local path, Change Repository folder picker, Git remote URL, Save & Verify)
 *  2. Repository Overview (Path, validation, Git availability/version, branch, remote, clean/dirty status)
 *  3. Working Tree (Staged / modified / untracked file counts and paths)
 *  4. Git Operations (Stage All -> Commit -> Push explicit workflow)
 *  5. Activity Log of operation results
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  getRepositoryStatus,
  getRepositoryConfig,
  selectRepositoryDirectory,
  saveRepositoryConfig,
  gitStageAll,
  gitCommitChanges,
  gitPushChanges,
  type RepositoryStatus,
  type ProjectConfig,
} from "../bridge";
import { AppearanceSection } from "../components/settings/AppearanceSection";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface RepoPageProps {
  repoPath?: string;
  onConfigUpdated?: (newConfig: ProjectConfig) => void;
}

interface LogEntry {
  id: number;
  timestamp: string;
  ok: boolean;
  text: string;
}

interface StatusFile {
  xy: string;       // two-char code e.g. "M ", " M", "??", "A "
  path: string;
  staged: boolean;
  unstaged: boolean;
  untracked: boolean;
}

function parseShortStatus(raw: string): StatusFile[] {
  if (!raw.trim()) return [];
  return raw
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line.length >= 3)
    .map((line) => {
      const xy = line.substring(0, 2);
      const path = line.substring(3);
      const x = xy[0]; // index
      const y = xy[1]; // worktree
      return {
        xy,
        path,
        staged: x !== " " && x !== "?",
        unstaged: y !== " " && y !== "?",
        untracked: xy === "??",
      };
    });
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

const StatusBadge: React.FC<{ ok: boolean; label: string }> = ({ ok, label }) => (
  <span className={"repo-badge " + (ok ? "repo-badge--ok" : "repo-badge--err")}>{label}</span>
);

// ---------------------------------------------------------------------------
// Main Repo component
// ---------------------------------------------------------------------------

export const Repo: React.FC<RepoPageProps> = ({ repoPath, onConfigUpdated }) => {
  // Status & overview state
  const [status, setStatus] = useState<RepositoryStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Configuration state (Phase 5.1)
  const [configuredPath, setConfiguredPath] = useState<string>("");
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [pathValidation, setPathValidation] = useState<{ valid: boolean; text: string } | null>(null);

  const [configuredRemote, setConfiguredRemote] = useState<string>("");
  const [remoteInput, setRemoteInput] = useState<string>("");

  const [configSaving, setConfigSaving] = useState(false);
  const [configNotice, setConfigNotice] = useState<{
    type: "success" | "warning" | "error";
    title: string;
    detail?: string;
  } | null>(null);

  // Git workflow state
  const [opInProgress, setOpInProgress] = useState<string | null>(null); // "stage" | "commit" | "push"
  const [commitMsg, setCommitMsg] = useState("");
  const [commitMsgError, setCommitMsgError] = useState<string | null>(null);
  const [showCommitInput, setShowCommitInput] = useState(false);

  // Activity log
  const [log, setLog] = useState<LogEntry[]>([]);
  const logRef = useRef<HTMLDivElement>(null);
  const logIdRef = useRef(0);

  const addLog = useCallback((ok: boolean, text: string) => {
    const now = new Date();
    const ts = now.toTimeString().slice(0, 8);
    setLog((prev) => [
      ...prev,
      { id: ++logIdRef.current, timestamp: ts, ok, text },
    ]);
    setTimeout(() => {
      if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
    }, 50);
  }, []);

  // ---------------------------------------------------------------------------
  // Load repository configuration
  // ---------------------------------------------------------------------------

  const loadConfigData = useCallback(async () => {
    try {
      const resp = await getRepositoryConfig();
      if (resp.ok && resp.data && resp.data.success) {
        const d = resp.data;
        setConfiguredPath(d.repo_path);
        setConfiguredRemote(d.remote_url || "");
        setRemoteInput(d.remote_url || "");
        setPathValidation({
          valid: d.repo_valid,
          text: d.validation_message,
        });
      }
    } catch (e) {
      console.warn("Failed to load repo config:", e);
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Load repository status (read-only)
  // ---------------------------------------------------------------------------

  const loadStatus = useCallback(async (pathOverride?: string) => {
    setLoading(true);
    setStatusError(null);
    const targetPath = pathOverride || repoPath;
    try {
      const resp = await getRepositoryStatus(targetPath);
      if (resp.ok && resp.data) {
        setStatus(resp.data);
        if (!resp.data.success && resp.data.error) {
          setStatusError(resp.data.error);
        }
      } else {
        setStatusError(resp.error || "Failed to load repository status.");
      }
    } catch (e) {
      setStatusError(String(e));
    } finally {
      setLoading(false);
    }
  }, [repoPath]);

  // Initial load
  useEffect(() => {
    loadConfigData();
    loadStatus();
  }, [loadConfigData, loadStatus]);

  // ---------------------------------------------------------------------------
  // Configuration Actions (Phase 5.1)
  // ---------------------------------------------------------------------------

  const handleBrowse = async () => {
    try {
      const current = pendingPath || configuredPath || repoPath || "";
      const res = await selectRepositoryDirectory(current);
      if (res.cancelled || !res.path) {
        return; // Cancelled by user, leave configuration unchanged
      }

      setPendingPath(res.path);
      setPathValidation({
        valid: res.valid ?? true,
        text: res.message || (res.valid ? "Directory is valid." : "Invalid directory."),
      });
      setConfigNotice({
        type: "warning",
        title: "Folder selected (pending save)",
        detail: `Selected: ${res.path}\nClick 'Save & Verify' to apply configuration.`,
      });
      addLog(true, `Folder selected: ${res.path} (pending save)`);
    } catch (e) {
      setConfigNotice({
        type: "error",
        title: "Folder selection error",
        detail: String(e),
      });
      addLog(false, `Folder selection error: ${e}`);
    }
  };

  const handleCancelConfig = () => {
    setPendingPath(null);
    setRemoteInput(configuredRemote);
    setConfigNotice(null);
    loadConfigData();
    addLog(true, "Cancelled pending configuration changes.");
  };

  const handleSaveAndVerify = async () => {
    const targetPath = (pendingPath || configuredPath || repoPath || "").trim();
    if (!targetPath) {
      setConfigNotice({
        type: "error",
        title: "Path required",
        detail: "Please select a valid repository folder before saving.",
      });
      return;
    }

    setConfigSaving(true);
    setConfigNotice(null);
    addLog(true, `Saving and verifying configuration for '${targetPath}'...`);

    try {
      const resp = await saveRepositoryConfig(targetPath, remoteInput.trim());
      if (resp.ok && resp.data && resp.data.success) {
        const data = resp.data;
        const savedPath = data.repo_path || targetPath;
        const savedRemote = data.remote_url || remoteInput.trim();

        setConfiguredPath(savedPath);
        setPendingPath(null);
        setConfiguredRemote(savedRemote);
        setRemoteInput(savedRemote);
        setPathValidation({ valid: true, text: "Repository path is valid." });

        if (data.config && onConfigUpdated) {
          onConfigUpdated(data.config);
        }

        const verif = data.git_verification;
        if (verif) {
          if (verif.success) {
            setConfigNotice({
              type: "success",
              title: "Git configuration saved & verified successfully!",
              detail: verif.message,
            });
            addLog(true, `Configuration verified:\n${verif.message}`);
          } else if (!verif.is_repo) {
            setConfigNotice({
              type: "warning",
              title: "Configuration saved to project.json",
              detail: "Notice: The configured directory is not inside a Git repository. Solution tracking is enabled, but Git operations will be unavailable.",
            });
            addLog(false, "Configured directory is not inside a Git repository.");
          } else {
            setConfigNotice({
              type: "warning",
              title: "Configuration saved with warnings",
              detail: verif.message,
            });
            addLog(false, `Git verification notice:\n${verif.message}`);
          }
        } else {
          setConfigNotice({
            type: "success",
            title: "Configuration saved",
            detail: data.message,
          });
          addLog(true, data.message);
        }

        // Refresh Git status and overview
        await loadStatus(savedPath);
      } else {
        const err = resp.data?.message || resp.error || "Failed to save configuration.";
        setConfigNotice({
          type: "error",
          title: "Configuration failed",
          detail: err,
        });
        addLog(false, `Configuration failed: ${err}`);
      }
    } catch (e) {
      const err = String(e);
      setConfigNotice({
        type: "error",
        title: "Save & Verify error",
        detail: err,
      });
      addLog(false, `Save & Verify error: ${err}`);
    } finally {
      setConfigSaving(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Stage All
  // ---------------------------------------------------------------------------

  const handleStageAll = async () => {
    setOpInProgress("stage");
    try {
      const resp = await gitStageAll(repoPath);
      if (resp.ok && resp.data) {
        addLog(resp.data.success, resp.data.message);
        if (resp.data.success) {
          await loadStatus();
          setShowCommitInput(true);
        }
      } else {
        addLog(false, resp.error || "Stage failed.");
      }
    } catch (e) {
      addLog(false, String(e));
    } finally {
      setOpInProgress(null);
    }
  };

  // ---------------------------------------------------------------------------
  // Commit
  // ---------------------------------------------------------------------------

  const handleCommit = async () => {
    const msg = commitMsg.trim();
    if (!msg) {
      setCommitMsgError("Commit message is required.");
      return;
    }
    setCommitMsgError(null);
    setOpInProgress("commit");
    try {
      const resp = await gitCommitChanges(msg, repoPath);
      if (resp.ok && resp.data) {
        addLog(resp.data.success, resp.data.message);
        if (resp.data.success) {
          setCommitMsg("");
          setShowCommitInput(false);
          await loadStatus();
        }
      } else {
        addLog(false, resp.error || "Commit failed.");
      }
    } catch (e) {
      addLog(false, String(e));
    } finally {
      setOpInProgress(null);
    }
  };

  // ---------------------------------------------------------------------------
  // Push
  // ---------------------------------------------------------------------------

  const handlePush = async () => {
    setOpInProgress("push");
    try {
      const resp = await gitPushChanges(repoPath);
      if (resp.ok && resp.data) {
        addLog(resp.data.success, resp.data.message);
        if (resp.data.success) await loadStatus();
      } else {
        addLog(false, resp.error || "Push failed.");
      }
    } catch (e) {
      addLog(false, String(e));
    } finally {
      setOpInProgress(null);
    }
  };

  // ---------------------------------------------------------------------------
  // Derived state
  // ---------------------------------------------------------------------------

  const files = parseShortStatus(status?.status_output || "");
  const stagedFiles = files.filter((f) => f.staged);
  const modifiedFiles = files.filter((f) => f.unstaged && !f.untracked);
  const untrackedFiles = files.filter((f) => f.untracked);
  const hasChanges = files.length > 0;
  const hasStagedChanges = stagedFiles.length > 0;
  const hasRemote = !!(status?.remote_url || configuredRemote);

  const displayPath = pendingPath || configuredPath || repoPath || "";
  const hasPathChange = pendingPath !== null && pendingPath !== configuredPath;
  const hasRemoteChange = remoteInput.trim() !== configuredRemote.trim();
  const hasPendingChanges = hasPathChange || hasRemoteChange;

  const busy = opInProgress !== null || configSaving;

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="repo-page-wrapper">
      {/* Futuristic Dashboard Header */}
      <div className="dashboard-page-header">
        <div className="page-header-main">
          <div className="page-header-tag">
            <span className="header-tag-bracket">//</span>
            <span className="header-tag-text">WORKSTATION</span>
            <span className="header-tag-pulse" />
          </div>
          <div className="page-header-title-row">
            <span className="page-header-icon" aria-hidden="true">⚙</span>
            <h1 className="page-header-title">Repository & Git Control</h1>
          </div>
          <p className="page-header-subtitle">
            Local repository path configuration, Git synchronization, working tree management, and appearance settings
          </p>
        </div>
      </div>

      <div className="repo-layout repo-layout--grid">
        {/* ── Left column (68%): Repository Configuration + Working Tree + Activity Log ── */}
        <div className="repo-main-col">

        {/* ── 1. Consolidated Repository Configuration Card ── */}
        <div className="repo-card repo-card--config">
          <div className="repo-card-header">
            <span className="repo-card-title">Repository Configuration</span>
            <div className="repo-card-header-actions">
              {hasPendingChanges && (
                <span className="repo-count-badge repo-count-modified">Unsaved Changes</span>
              )}
              <button
                className={"repo-refresh-btn" + (loading ? " repo-refresh-btn--spin" : "")}
                onClick={() => {
                  loadConfigData();
                  loadStatus();
                }}
                disabled={loading || busy}
                title="Refresh repository status"
                aria-label="Refresh repository status"
              >
                &#8635;
              </button>
            </div>
          </div>

          <div className="repo-config-body">
            {/* Local Repository Path + Inline Validity + Change Repository */}
            <div className="repo-config-group">
              <div className="repo-config-header-row">
                <label className="repo-config-label" htmlFor="repo-path-display">
                  Local Repository Path
                </label>
                {pendingPath && (
                  <span className="repo-pending-badge">Pending Save</span>
                )}
              </div>

              <div className="repo-path-control-row">
                <div
                  className={"repo-path-box " + (pendingPath ? "repo-path-box--pending" : "")}
                  id="repo-path-display"
                  title={displayPath}
                >
                  <span className="repo-path-icon">&#128194;</span>
                  <span className="repo-path-text">{displayPath || "No repository configured"}</span>
                </div>

                {(pathValidation || status) && (
                  <span
                    className={
                      "repo-inline-validity " +
                      ((pendingPath ? pathValidation?.valid : (status?.repo_valid ?? pathValidation?.valid))
                        ? "is-valid"
                        : "is-invalid")
                    }
                    title={pathValidation?.text || status?.error || ""}
                  >
                    {(pendingPath ? pathValidation?.valid : (status?.repo_valid ?? pathValidation?.valid))
                      ? "Valid \u2713"
                      : "Invalid \u2717"}
                  </span>
                )}

                <button
                  id="repo-browse-btn"
                  type="button"
                  className="repo-op-btn repo-browse-btn"
                  onClick={handleBrowse}
                  disabled={busy}
                  title="Choose a repository directory using native folder picker"
                >
                  Change Repository
                </button>
              </div>

              {pathValidation && !pathValidation.valid && (
                <div className="repo-field-hint hint-err">
                  {"\u2717 "}
                  {pathValidation.text}
                </div>
              )}
            </div>

            {/* Git Remote URL */}
            <div className="repo-config-group">
              <label className="repo-config-label" htmlFor="repo-remote-input">
                Git Remote URL (origin)
              </label>
              <div className="repo-input-wrapper">
                <span className="repo-input-icon">&#128279;</span>
                <input
                  id="repo-remote-input"
                  className="repo-text-input"
                  type="text"
                  placeholder="e.g. https://github.com/username/dsa.git"
                  value={remoteInput}
                  onChange={(e) => setRemoteInput(e.target.value)}
                  disabled={busy}
                />
                {remoteInput && (
                  <button
                    type="button"
                    className="repo-input-clear"
                    onClick={() => setRemoteInput("")}
                    title="Clear remote URL"
                    disabled={busy}
                  >
                    &#215;
                  </button>
                )}
              </div>
              <div className="repo-field-desc">
                Configured upstream Git remote for staging, committing, and pushing solutions.
              </div>
            </div>

            {/* Compact Repository Information Strip (replaces separate Overview card) */}
            <div className="repo-meta-strip">
              <div className="repo-meta-strip-header">
                <span className="repo-config-label">Repository Information</span>
              </div>

              {loading && !status && (
                <div className="repo-loading repo-loading--compact">Loading repository status...</div>
              )}

              {statusError && !status && (
                <div className="repo-error-block repo-error-block--compact">&#9888; {statusError}</div>
              )}

              {status && (
                <div className="repo-compact-info-grid">
                  <div className="repo-compact-info-item">
                    <span className="repo-info-label">Git Version</span>
                    <span className="repo-info-value">
                      {status.git_available ? (
                        <StatusBadge ok={true} label={status.git_version || "Available"} />
                      ) : (
                        <StatusBadge ok={false} label="Not installed" />
                      )}
                    </span>
                  </div>

                  <div className="repo-compact-info-item">
                    <span className="repo-info-label">Current Branch</span>
                    <span className="repo-info-value">
                      {status.branch ? (
                        <span className="repo-branch-badge">&#9889; {status.branch}</span>
                      ) : (
                        <span className="repo-path-val">—</span>
                      )}
                    </span>
                  </div>

                  <div className="repo-compact-info-item">
                    <span className="repo-info-label">Remote</span>
                    <span className="repo-info-value repo-remote-name-inline">
                      {(status.remote_url || configuredRemote) ? (
                        <span className="repo-remote-url">{status.remote_name || "origin"}</span>
                      ) : (
                        <span className="repo-path-val">None</span>
                      )}
                    </span>
                  </div>

                  {status.git_available && (
                    <div className="repo-compact-info-item">
                      <span className="repo-info-label">Repository</span>
                      <span className="repo-info-value">
                        <StatusBadge
                          ok={status.is_git_repo}
                          label={status.is_git_repo ? "Git repository" : "Not a Git repo"}
                        />
                      </span>
                    </div>
                  )}
                </div>
              )}

              {status?.error && (
                <div className="repo-error-inline repo-error-inline--compact">&#9888; {status.error}</div>
              )}
            </div>

            {/* Feedback Notice */}
            {configNotice && (
              <div className={`repo-config-notice repo-config-notice--${configNotice.type}`}>
                <div className="notice-header">
                  <span className="notice-icon">
                    {configNotice.type === "success" ? "\u2713" : configNotice.type === "warning" ? "\u26A0" : "\u2717"}
                  </span>
                  <span className="notice-title">{configNotice.title}</span>
                </div>
                {configNotice.detail && (
                  <div className="notice-detail">{configNotice.detail}</div>
                )}
              </div>
            )}

            {/* Actions: Save & Verify, Cancel */}
            <div className="repo-config-actions">
              {hasPendingChanges && (
                <button
                  id="repo-cancel-config-btn"
                  type="button"
                  className="repo-op-btn repo-op-btn--secondary"
                  onClick={handleCancelConfig}
                  disabled={busy}
                >
                  Cancel Changes
                </button>
              )}
              <button
                id="repo-save-config-btn"
                type="button"
                className="repo-op-btn repo-op-btn--primary repo-save-btn"
                onClick={handleSaveAndVerify}
                disabled={busy}
              >
                {configSaving ? "Saving & Verifying..." : "Save & Verify"}
              </button>
            </div>
          </div>
        </div>

        {/* ── 2. Working Tree Card ── */}
        {status?.is_git_repo && (
          <div className="repo-card">
            <div className="repo-card-header">
              <span className="repo-card-title">Working Tree</span>
              <div className="repo-status-counts">
                {stagedFiles.length > 0 && (
                  <span className="repo-count-badge repo-count-staged">
                    {stagedFiles.length} staged
                  </span>
                )}
                {modifiedFiles.length > 0 && (
                  <span className="repo-count-badge repo-count-modified">
                    {modifiedFiles.length} modified
                  </span>
                )}
                {untrackedFiles.length > 0 && (
                  <span className="repo-count-badge repo-count-untracked">
                    {untrackedFiles.length} untracked
                  </span>
                )}
                {!hasChanges && (
                  <span className="repo-count-badge repo-count-clean">clean</span>
                )}
              </div>
            </div>

            {hasChanges ? (
              <div className="repo-file-list">
                {files.map((f, i) => (
                  <div key={i} className="repo-file-row">
                    <span className={"repo-file-xy " + (f.untracked ? "xy-untracked" : f.staged ? "xy-staged" : "xy-modified")}>
                      {f.xy}
                    </span>
                    <span className="repo-file-path">{f.path}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="repo-clean-msg">Working tree is clean. Nothing to stage or commit.</div>
            )}
          </div>
        )}

        {/* ── 3. Activity Log Card ── */}
        <div className="repo-card repo-card--log">
          <div className="repo-card-header">
            <span className="repo-card-title">Activity Log</span>
            {log.length > 0 && (
              <button
                className="repo-log-clear-btn"
                onClick={() => setLog([])}
                title="Clear activity log"
              >
                Clear
              </button>
            )}
          </div>

          <div className="repo-log" ref={logRef}>
            {log.length === 0 ? (
              <div className="repo-log-empty">No operations recorded this session.</div>
            ) : (
              log.map((entry) => (
                <div
                  key={entry.id}
                  className={"repo-log-entry " + (entry.ok ? "repo-log-entry--ok" : "repo-log-entry--err")}
                >
                  <span className="repo-log-ts">{entry.timestamp}</span>
                  <span className={"repo-log-dot " + (entry.ok ? "log-dot--ok" : "log-dot--err")} />
                  <span className="repo-log-text">{entry.text}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ── Right column (32%): Git Operations + Appearance ── */}
      <div className="repo-actions-col">

        {/* ── 4. Git Operations Card ── */}
        {status?.is_git_repo && (
          <div className="repo-card">
            <div className="repo-card-header">
              <span className="repo-card-title">Git Operations</span>
            </div>

            <div className="repo-ops-list">
              {/* Stage All */}
              <div className="repo-op-row">
                <div className="repo-op-info">
                  <span className="repo-op-name">Stage All</span>
                  <span className="repo-op-desc">Stage all modified and untracked files</span>
                </div>
                <button
                  id="repo-stage-all-btn"
                  className="repo-op-btn"
                  onClick={handleStageAll}
                  disabled={busy || !hasChanges}
                  title={!hasChanges ? "Nothing to stage" : "Stage all changes"}
                >
                  {opInProgress === "stage" ? "Staging..." : "Stage All"}
                </button>
              </div>

              {/* Commit */}
              <div className="repo-op-row">
                <div className="repo-op-info">
                  <span className="repo-op-name">Commit</span>
                  <span className="repo-op-desc">
                    {hasStagedChanges
                      ? `${stagedFiles.length} staged change(s)`
                      : "No staged changes to commit"}
                  </span>
                </div>
                {!showCommitInput ? (
                  <button
                    id="repo-commit-btn"
                    className="repo-op-btn repo-op-btn--accent"
                    onClick={() => setShowCommitInput(true)}
                    disabled={busy || !hasStagedChanges}
                    title={!hasStagedChanges ? "Stage changes first" : "Open commit input"}
                  >
                    Commit...
                  </button>
                ) : (
                  <button
                    className="repo-op-btn repo-op-btn--secondary"
                    onClick={() => {
                      setShowCommitInput(false);
                      setCommitMsgError(null);
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>

              {/* Commit message input panel */}
              {showCommitInput && (
                <div className="repo-commit-form">
                  <textarea
                    id="repo-commit-msg-input"
                    className={"repo-commit-msg" + (commitMsgError ? " repo-commit-msg--err" : "")}
                    placeholder="Enter commit message..."
                    rows={3}
                    value={commitMsg}
                    onChange={(e) => {
                      setCommitMsg(e.target.value);
                      if (commitMsgError) setCommitMsgError(null);
                    }}
                    autoFocus
                  />
                  {commitMsgError && (
                    <span className="repo-field-error">{commitMsgError}</span>
                  )}
                  <div className="repo-commit-actions">
                    <button
                      id="repo-commit-confirm-btn"
                      className="repo-op-btn repo-op-btn--primary"
                      onClick={handleCommit}
                      disabled={busy || !commitMsg.trim()}
                    >
                      {opInProgress === "commit" ? "Committing..." : "Commit Changes"}
                    </button>
                  </div>
                </div>
              )}

              {/* Push */}
              <div className="repo-op-row">
                <div className="repo-op-info">
                  <span className="repo-op-name">Push</span>
                  <span className="repo-op-desc">
                    {hasRemote ? (
                      <>Push to <span className="repo-op-remote">{status?.remote_name || "origin"}</span></>
                    ) : (
                      "No remote configured"
                    )}
                  </span>
                </div>
                <button
                  id="repo-push-btn"
                  className="repo-op-btn"
                  onClick={handlePush}
                  disabled={busy || !hasRemote}
                  title={!hasRemote ? "Configure a Git remote first" : "Push to remote"}
                >
                  {opInProgress === "push" ? "Pushing..." : "Push"}
                </button>
              </div>

              {!hasRemote && (
                <div className="repo-no-remote-notice">
                  Configure a Git remote above to enable pushing to GitHub.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Not a git repo notice */}
        {status && !status.is_git_repo && status.repo_valid && (
          <div className="repo-card repo-not-git-notice">
            <div className="repo-not-git-icon">&#128193;</div>
            <div className="repo-not-git-title">Not a Git Repository</div>
            <div className="repo-not-git-sub">
              This folder is not tracked by Git. Problem files are tracked, but Git operations (stage, commit, push) require a Git repository.
            </div>
          </div>
        )}

        {/* ── 5. Appearance / Theme Preference Card ── */}
        <AppearanceSection />

      </div>
    </div>
    </div>
  );
};

export default Repo;

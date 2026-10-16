import React, { useState, useEffect } from "react";
import {
  scanRepository,
  type ScanResult,
  type ProblemRecord,
} from "../../bridge";

interface RescanModalProps {
  isOpen: boolean;
  onClose: () => void;
  repoPath?: string;
  initialScanResult: ScanResult | null;
  onSelectProblem?: (problem: ProblemRecord) => void;
}

type FilterMode =
  | "all"
  | "incomplete"
  | "mismatch"
  | "complete"
  | "unreadable";

export const RescanModal: React.FC<RescanModalProps> = ({
  isOpen,
  onClose,
  repoPath,
  initialScanResult,
  onSelectProblem,
}) => {
  const [scanResult, setScanResult] = useState<ScanResult | null>(initialScanResult);
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [isRescanning, setIsRescanning] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialScanResult) {
      setScanResult(initialScanResult);
    }
  }, [initialScanResult]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !scanResult) return null;

  const handleRescanAgain = async () => {
    setIsRescanning(true);
    setErrorMessage(null);
    try {
      const resp = await scanRepository(repoPath);
      if (resp.ok && resp.data && resp.data.success) {
        setScanResult(resp.data);
      } else {
        setErrorMessage(resp.error || resp.data?.error || "Rescan failed.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(`Rescan connection error: ${msg}`);
    } finally {
      setIsRescanning(false);
    }
  };

  const allProblems = scanResult.problems || [];

  const filteredProblems = allProblems.filter((p) => {
    const status = p.status || "incomplete";
    const isMismatch = Boolean(p.category_mismatch);

    if (filterMode === "incomplete") {
      return status === "incomplete";
    }
    if (filterMode === "mismatch") {
      return isMismatch;
    }
    if (filterMode === "complete") {
      return status === "complete";
    }
    if (filterMode === "unreadable") {
      return status === "unreadable";
    }
    return true;
  });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-container rescan-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rescan-modal-title"
      >
        {/* Modal Header */}
        <div className="modal-header">
          <div className="modal-title-box">
            <h2 id="rescan-modal-title" className="modal-title">
              Repository Metadata Rescan
            </h2>
            <div className="detail-filepath">
              Repository: {scanResult.repo_path || repoPath || "Configured Repository"}
            </div>
          </div>
          <button
            className="modal-close-btn"
            onClick={onClose}
            title="Close (Esc)"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="modal-scrollable-body rescan-modal-body">
          {errorMessage && (
            <div className="modal-notice notice-error">
              <span className="notice-icon">⚠️</span>
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Metric Summary Bar */}
          <div className="rescan-summary-bar">
            <div className="summary-metric total">
              <span className="metric-label">Total Problems</span>
              <span className="metric-count">{scanResult.total_problems}</span>
            </div>
            <div className="summary-metric complete">
              <span className="metric-label">✓ Complete</span>
              <span className="metric-count">{scanResult.complete_count}</span>
            </div>
            <div className="summary-metric incomplete">
              <span className="metric-label">⚠ Incomplete</span>
              <span className="metric-count">{scanResult.incomplete_count}</span>
            </div>
            <div className="summary-metric mismatch">
              <span className="metric-label">⚠ Mismatches</span>
              <span className="metric-count">{scanResult.mismatch_count}</span>
            </div>
            <div className="summary-metric unreadable">
              <span className="metric-label">✗ Unreadable</span>
              <span className="metric-count">{scanResult.unreadable_count}</span>
            </div>
          </div>

          {/* Toolbar: Filter + Rescan Again */}
          <div className="rescan-toolbar">
            <div className="toolbar-filter-group">
              <label htmlFor="rescan-filter-select" className="toolbar-label">
                Filter:
              </label>
              <select
                id="rescan-filter-select"
                className="form-select toolbar-select"
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value as FilterMode)}
              >
                <option value="all">All Problems ({scanResult.total_problems})</option>
                <option value="incomplete">
                  Incomplete / Missing Metadata ({scanResult.incomplete_count})
                </option>
                <option value="mismatch">
                  Category Mismatches ({scanResult.mismatch_count})
                </option>
                <option value="complete">
                  Complete Problems ({scanResult.complete_count})
                </option>
                <option value="unreadable">
                  Unreadable / Unknown Headers ({scanResult.unreadable_count})
                </option>
              </select>
            </div>

            <div className="toolbar-actions">
              <button
                className="action-btn secondary-action-btn"
                onClick={handleRescanAgain}
                disabled={isRescanning}
                id="btn-rescan-again"
              >
                {isRescanning ? "Rescanning..." : "↺ Rescan Again"}
              </button>
            </div>
          </div>

          {/* Scrolled Problems Table */}
          <div className="rescan-table-container">
            <table className="compact-table rescan-table">
              <thead>
                <tr>
                  <th style={{ textAlign: "left", width: "120px" }}>Status</th>
                  <th style={{ textAlign: "left", width: "200px" }}>Problem Title</th>
                  <th style={{ textAlign: "left", width: "140px" }}>Filename</th>
                  <th style={{ textAlign: "left", width: "120px" }}>Primary Category</th>
                  <th style={{ textAlign: "left", width: "110px" }}>Folder Location</th>
                  <th style={{ textAlign: "left" }}>Missing Fields / Warnings</th>
                </tr>
              </thead>
              <tbody>
                {filteredProblems.length > 0 ? (
                  filteredProblems.map((prob, idx) => {
                    const status = prob.status || "incomplete";
                    const isMismatch = Boolean(prob.category_mismatch);

                    let statusText = "✓ Complete";
                    let statusClass = "status-complete";

                    if (status === "incomplete") {
                      statusText = "⚠ Incomplete";
                      statusClass = "status-incomplete";
                    } else if (status === "unreadable") {
                      statusText = "✗ Unreadable";
                      statusClass = "status-unreadable";
                    }

                    if (isMismatch) {
                      statusText += " [Mismatch]";
                      statusClass = "status-mismatch";
                    }

                    const missing = prob.missing_fields || [];
                    const issuesList: string[] = [];
                    if (missing.length > 0) {
                      issuesList.push(`Missing: ${missing.join(", ")}`);
                    }
                    if (isMismatch) {
                      issuesList.push(
                        `Folder '${prob.folder_category || "Uncategorized"}' != Category '${prob.category || "—"}'`
                      );
                    }
                    const issuesText =
                      issuesList.length > 0
                        ? issuesList.join("; ")
                        : "None (Complete)";

                    return (
                      <tr
                        key={`${prob.file_path || prob.rel_path}-${idx}`}
                        className="clickable-problem-row"
                        onClick={() => onSelectProblem?.(prob)}
                        title="Click to inspect problem details"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectProblem?.(prob);
                          }
                        }}
                      >
                        <td className="status-cell">
                          <span className={`status-pill ${statusClass}`}>
                            {statusText}
                          </span>
                        </td>
                        <td className="title-cell">
                          <span className="problem-title">{prob.title || "Untitled"}</span>
                        </td>
                        <td className="filename-cell">
                          <span className="font-mono text-muted">{prob.filename}</span>
                        </td>
                        <td className="category-cell">
                          <span>{prob.category || "—"}</span>
                        </td>
                        <td className="folder-cell">
                          <span className="text-muted">{prob.folder_category || "—"}</span>
                        </td>
                        <td className="issues-cell">
                          <span
                            className={
                              issuesList.length > 0
                                ? "issues-warning"
                                : "issues-clean"
                            }
                          >
                            {issuesText}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="empty-cell">
                      No problems match the selected filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="modal-footer">
          <div className="footer-status-text">
            <span>Click any problem row to view its details and solution code.</span>
          </div>
          <button className="action-btn secondary-action-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

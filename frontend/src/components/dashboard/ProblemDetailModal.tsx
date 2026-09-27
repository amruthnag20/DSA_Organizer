import React, { useEffect, useState } from "react";
import { getProblemDetails, type ProblemDetail } from "../../bridge";

interface ProblemDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  filePath: string | null;
  repoPath?: string;
  initialTitle?: string;
}

export const ProblemDetailModal: React.FC<ProblemDetailModalProps> = ({
  isOpen,
  onClose,
  filePath,
  repoPath,
  initialTitle,
}) => {
  const [detail, setDetail] = useState<ProblemDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !filePath) {
      setDetail(null);
      setError(null);
      return;
    }

    let isMounted = true;
    setLoading(true);
    setError(null);

    async function fetchDetail() {
      try {
        const resp = await getProblemDetails(filePath!, repoPath);
        if (!isMounted) return;
        if (resp.ok && resp.data?.success && resp.data.problem) {
          setDetail(resp.data.problem);
        } else {
          const err =
            resp.error ||
            resp.data?.error ||
            "Unable to load problem details. File may no longer exist.";
          setError(err);
        }
      } catch (err: unknown) {
        if (!isMounted) return;
        const msg = err instanceof Error ? err.message : String(err);
        setError(`Failed to read problem: ${msg}`);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchDetail();

    return () => {
      isMounted = false;
    };
  }, [isOpen, filePath, repoPath]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-container problem-detail-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="problem-detail-title"
      >
        {/* Modal Header */}
        <div className="modal-header">
          <div className="modal-title-box">
            <div className="detail-header-badges">
              {detail?.platform && (
                <span className="badge badge-platform">{detail.platform}</span>
              )}
              {detail?.language && (
                <span className="badge badge-lang">{detail.language}</span>
              )}
              {detail?.category && (
                <span className="badge badge-category">{detail.category}</span>
              )}
              {detail?.importance && (
                <span className="badge badge-importance" title={`Importance: ${detail.importance}/5`}>
                  ★ {detail.importance}
                </span>
              )}
            </div>
            <h2 id="problem-detail-title" className="modal-title">
              {detail?.title || initialTitle || "Problem Details"}
            </h2>
            <div className="detail-filepath">
              {detail?.rel_path || detail?.file_path || filePath}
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
        <div className="modal-scrollable-body problem-detail-body">
          {loading && (
            <div className="detail-loading-box">
              <div className="loading-spinner" />
              <p className="loading-text">Loading problem solution and metadata...</p>
            </div>
          )}

          {error && (
            <div className="modal-notice notice-error">
              <span className="notice-icon">⚠️</span>
              <div className="notice-content">
                <strong>Error Opening Problem</strong>
                <p>{error}</p>
              </div>
            </div>
          )}

          {detail && !loading && (
            <div className="detail-content-layout">
              {/* Metadata Highlights Bar */}
              <div className="detail-metadata-bar">
                <div className="meta-item">
                  <span className="meta-label">Added Date</span>
                  <span className="meta-value">
                    {detail.formatted_date || detail.added_date || "—"}
                  </span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Time Complexity</span>
                  <span className="meta-value font-mono">
                    {detail.time_complexity || "—"}
                  </span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Space Complexity</span>
                  <span className="meta-value font-mono">
                    {detail.space_complexity || "—"}
                  </span>
                </div>
                {detail.concepts && (
                  <div className="meta-item full-width">
                    <span className="meta-label">Concepts / Techniques</span>
                    <span className="meta-value">{detail.concepts}</span>
                  </div>
                )}
                {detail.data_structures && (
                  <div className="meta-item full-width">
                    <span className="meta-label">Data Structures</span>
                    <span className="meta-value">{detail.data_structures}</span>
                  </div>
                )}
                {detail.tags && (
                  <div className="meta-item full-width">
                    <span className="meta-label">Tags</span>
                    <div className="detail-tags-list">
                      {detail.tags.split(",").map((t) => t.trim()).filter(Boolean).map((tag) => (
                        <span key={tag} className="tag-pill">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Problem Description */}
              {detail.description && (
                <div className="detail-section">
                  <h4 className="detail-section-title">Problem Description</h4>
                  <div className="detail-description-box">
                    <p className="description-text">{detail.description}</p>
                  </div>
                </div>
              )}

              {/* Solution Code (Read-Only) */}
              <div className="detail-section">
                <div className="detail-section-header">
                  <h4 className="detail-section-title">Solution Code</h4>
                  <span className="read-only-badge">Read-Only</span>
                </div>
                <div className="code-viewer-container">
                  <pre className="code-block font-mono">
                    <code>{detail.solution_code || "// No solution code present in file"}</code>
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="modal-footer">
          <div className="footer-status-text">
            <span>Read-only inspection • No files modified</span>
          </div>
          <button className="action-btn secondary-action-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState, useCallback } from "react";
import {
  getCategoryView,
  type CategoryViewResult,
  type ProblemRecord,
} from "../../bridge";

interface CategoryDetailViewProps {
  category: string;
  repoPath?: string;
  onBackToHome: () => void;
  onSelectProblem: (problem: ProblemRecord) => void;
  onAddProblem?: () => void;
}

export const CategoryDetailView: React.FC<CategoryDetailViewProps> = ({
  category,
  repoPath,
  onBackToHome,
  onSelectProblem,
  onAddProblem,
}) => {
  const [data, setData] = useState<CategoryViewResult | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCategoryData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await getCategoryView(category, repoPath);
      if (resp.ok && resp.data && resp.data.success) {
        setData(resp.data);
      } else {
        setError(
          resp.error ||
          resp.data?.error ||
          `Failed to load problems for category '${category}'.`
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Connection error: ${msg}`);
    } finally {
      setLoading(false);
    }
  }, [category, repoPath]);

  useEffect(() => {
    fetchCategoryData();
  }, [fetchCategoryData]);

  if (loading && !data) {
    return (
      <div className="category-view-loading">
        <div className="loading-spinner" />
        <p className="loading-text">Loading category details for '{category}'...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="category-view-error">
        <div className="error-card">
          <div className="error-icon">⚠️</div>
          <h3 className="error-title">Unable to Load Category</h3>
          <p className="error-message">{error}</p>
          <div className="error-actions">
            <button className="action-btn primary-action-btn" onClick={fetchCategoryData}>
              ↺ Retry
            </button>
            <button className="action-btn secondary-action-btn" onClick={onBackToHome}>
              ← Back to Overview
            </button>
          </div>
        </div>
      </div>
    );
  }

  const problemCount = data?.problem_count ?? 0;
  const canonicalCategory = data?.category || category;
  const problems = data?.problems || [];

  return (
    <div className="category-detail-view">
      {/* Top Header Bar */}
      <div className="category-view-header">
        <div className="header-left">
          <button
            className="action-btn back-btn"
            onClick={onBackToHome}
            id="btn-back-to-home"
            title="Return to Home Dashboard"
          >
            ← Back to Overview
          </button>
          <div className="category-title-group">
            <h1 className="category-main-title">{canonicalCategory}</h1>
            <span className="category-count-badge">
              {problemCount} {problemCount === 1 ? "Problem" : "Problems"}
            </span>
          </div>
        </div>

        {onAddProblem && (
          <div className="header-right">
            <button
              className="action-btn primary-action-btn"
              onClick={onAddProblem}
              id="btn-add-in-category"
            >
              + Add Problem
            </button>
          </div>
        )}
      </div>

      {/* Category Summary Metric Cards */}
      <div className="category-stats-row">
        <div className="cat-stat-card">
          <span className="cat-stat-label">Total Recorded</span>
          <span className="cat-stat-value">{problemCount}</span>
          <span className="cat-stat-sub">Authoritative category problems</span>
        </div>

        <div className="cat-stat-card">
          <span className="cat-stat-label">Platforms</span>
          <div className="cat-stat-breakdown">
            {data?.platform_counts && Object.keys(data.platform_counts).length > 0 ? (
              Object.entries(data.platform_counts).map(([plat, count]) => (
                <span key={plat} className="breakdown-pill">
                  {plat} <strong>({count})</strong>
                </span>
              ))
            ) : (
              <span className="empty-subtext">—</span>
            )}
          </div>
          <span className="cat-stat-sub">Platform distribution</span>
        </div>

        <div className="cat-stat-card">
          <span className="cat-stat-label">Languages</span>
          <div className="cat-stat-breakdown">
            {data?.language_counts && Object.keys(data.language_counts).length > 0 ? (
              Object.entries(data.language_counts).map(([lang, count]) => (
                <span key={lang} className="breakdown-pill">
                  {lang} <strong>({count})</strong>
                </span>
              ))
            ) : (
              <span className="empty-subtext">—</span>
            )}
          </div>
          <span className="cat-stat-sub">Languages used</span>
        </div>

        <div className="cat-stat-card">
          <span className="cat-stat-label">Latest Activity</span>
          <span className="cat-stat-value small-date">
            {data?.latest_added || "None recorded"}
          </span>
          <span className="cat-stat-sub">Most recent addition</span>
        </div>
      </div>

      {/* Problems Table / List */}
      <div className="category-problems-panel dashboard-panel">
        <div className="panel-header">
          <h3 className="panel-title">PROBLEMS IN {canonicalCategory.toUpperCase()}</h3>
          <span className="panel-badge">{problems.length} Recorded</span>
        </div>

        {problems.length === 0 ? (
          <div className="category-empty-state">
            <div className="empty-icon">📁</div>
            <h3 className="empty-title">No problems recorded in '{canonicalCategory}'</h3>
            <p className="empty-subtext">
              No source files have been categorized under this primary category yet.
            </p>
            <div className="empty-actions">
              {onAddProblem && (
                <button className="action-btn primary-action-btn" onClick={onAddProblem}>
                  + Add First Problem
                </button>
              )}
              <button className="action-btn secondary-action-btn" onClick={onBackToHome}>
                ← Return to Dashboard
              </button>
            </div>
          </div>
        ) : (
          <div className="category-table-wrapper">
            <table className="compact-table category-problems-table">
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>Problem</th>
                  <th style={{ textAlign: "left", width: "130px" }}>Platform</th>
                  <th style={{ textAlign: "left", width: "90px" }}>Language</th>
                  <th style={{ textAlign: "left", width: "95px" }}>Importance</th>
                  <th style={{ textAlign: "left", width: "120px" }}>Added Date</th>
                  <th style={{ textAlign: "left", width: "160px" }}>Tags</th>
                </tr>
              </thead>
              <tbody>
                {problems.map((p, idx) => (
                  <tr
                    key={`${p.file_path || p.rel_path}-${idx}`}
                    className="clickable-problem-row"
                    onClick={() => onSelectProblem(p)}
                    title={`Click to view read-only solution for '${p.title}'`}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectProblem(p);
                      }
                    }}
                  >
                    <td className="title-cell">
                      <div className="problem-title-box">
                        <span className="problem-title">{p.title || "Untitled"}</span>
                        <span className="click-hint-badge">View</span>
                      </div>
                    </td>
                    <td className="platform-cell">
                      <span className="platform-name">{p.platform || "—"}</span>
                    </td>
                    <td className="lang-cell">
                      <span className="lang-badge">{p.language || "—"}</span>
                    </td>
                    <td className="importance-cell">
                      {p.importance ? (
                        <span className="importance-pill">★ {p.importance}</span>
                      ) : (
                        <span className="empty-subtext">—</span>
                      )}
                    </td>
                    <td className="date-cell">
                      <span className="date-text" title={p.formatted_date || p.added_date || ""}>
                        {p.formatted_date || p.added_date || "—"}
                      </span>
                    </td>
                    <td className="tags-cell">
                      {p.tags ? (
                        <div className="row-tags-wrapper">
                          {p.tags.split(",").slice(0, 2).map((t) => t.trim()).filter(Boolean).map((tag) => (
                            <span key={tag} className="tag-pill-sm">
                              {tag}
                            </span>
                          ))}
                          {p.tags.split(",").length > 2 && (
                            <span className="tag-more-pill">+{p.tags.split(",").length - 2}</span>
                          )}
                        </div>
                      ) : (
                        <span className="empty-subtext">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

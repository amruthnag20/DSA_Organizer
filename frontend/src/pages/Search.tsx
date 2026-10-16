/**
 * Search.tsx — Phase 4: Search Dashboard, Metadata Filtering & Read-Only Preview
 *
 * Layout: [Filters sidebar] [Results table] [Preview panel (slide-in)]
 *
 * Supports:
 *  - Full-text query across ALL structured metadata (not solution code)
 *  - Dropdown filters: Category, Platform, Language, Importance
 *  - Tag / Concept / Data Structure token filters (multi-select chips)
 *  - Compact read-only side panel with metadata + solution preview
 *  - "Open File" button -> native Windows Open With (rundll32 OpenAs_RunDLL)
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  searchProblems,
  getProblemDetails,
  openFileWithSystem,
  type ProblemRecord,
  type ProblemDetail,
  type SearchFilterOptions,
  type SearchFilters,
} from "../bridge";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SearchPageProps {
  repoPath?: string;
}

type SortField = "title" | "category" | "platform" | "language" | "importance" | "added_date";
type SortDir = "asc" | "desc";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function importanceLabel(imp: string | number | undefined): string {
  const n = Number(imp);
  if (!imp || isNaN(n)) return "";
  return "★".repeat(Math.min(5, Math.max(1, n)));
}

function importanceClass(imp: string | number | undefined): string {
  const n = Number(imp);
  if (n >= 5) return "imp-5";
  if (n >= 4) return "imp-4";
  if (n >= 3) return "imp-3";
  return "imp-low";
}

function langKey(lang: string): string {
  const l = (lang || "").toLowerCase();
  if (l === "c++" || l === "cpp") return "cpp";
  if (l === "java") return "java";
  if (l === "python") return "py";
  return "other";
}

// ---------------------------------------------------------------------------
// Debounce hook
// ---------------------------------------------------------------------------

function useDebounce<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

// ---------------------------------------------------------------------------
// Chip component
// ---------------------------------------------------------------------------

interface ChipProps {
  label: string;
  selected: boolean;
  onToggle: () => void;
}

const Chip: React.FC<ChipProps> = ({ label, selected, onToggle }) => (
  <button
    className={"search-chip" + (selected ? " search-chip--active" : "")}
    onClick={onToggle}
    title={label}
  >
    {label}
  </button>
);

// ---------------------------------------------------------------------------
// Main Search component
// ---------------------------------------------------------------------------

export const Search: React.FC<SearchPageProps> = ({ repoPath }) => {
  // Filter state
  const [rawQuery, setRawQuery] = useState("");
  const query = useDebounce(rawQuery, 300);
  const [filterCategory, setFilterCategory] = useState("");
  const [filterPlatform, setFilterPlatform] = useState("");
  const [filterLanguage, setFilterLanguage] = useState("");
  const [filterImportance, setFilterImportance] = useState("");
  const [activeTag, setActiveTag] = useState("");
  const [activeConcept, setActiveConcept] = useState("");
  const [activeDS, setActiveDS] = useState("");

  // Results state
  const [results, setResults] = useState<ProblemRecord[]>([]);
  const [filterOptions, setFilterOptions] = useState<SearchFilterOptions>({
    categories: [],
    platforms: [],
    languages: [],
    tags: [],
    concepts: [],
    data_structures: [],
  });
  const [totalMatching, setTotalMatching] = useState(0);
  const [totalRepo, setTotalRepo] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [initialLoad, setInitialLoad] = useState(true);

  // Sort state
  const [sortField, setSortField] = useState<SortField>("title");
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  // Preview panel state
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [preview, setPreview] = useState<ProblemDetail | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [openFileStatus, setOpenFileStatus] = useState<string | null>(null);
  const openFileTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Run search whenever filters change
  const runSearch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filters: SearchFilters = {};
      if (query) filters.query = query;
      if (filterCategory) filters.category = filterCategory;
      if (filterPlatform) filters.platform = filterPlatform;
      if (filterLanguage) filters.language = filterLanguage;
      if (filterImportance) filters.importance = filterImportance;
      if (activeTag) filters.tags = activeTag;
      if (activeConcept) filters.concepts = activeConcept;
      if (activeDS) filters.data_structures = activeDS;

      const resp = await searchProblems(filters, repoPath);
      if (resp.ok && resp.data) {
        const d = resp.data;
        setResults(d.results || []);
        setTotalMatching(d.total_matching ?? 0);
        setTotalRepo(d.total_repository ?? 0);
        if (d.filter_options) setFilterOptions(d.filter_options);
      } else {
        setError(resp.error || "Search failed");
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
      setInitialLoad(false);
    }
  }, [query, filterCategory, filterPlatform, filterLanguage, filterImportance, activeTag, activeConcept, activeDS, repoPath]);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  // Sorting
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const sorted = [...results].sort((a, b) => {
    let av: string;
    let bv: string;
    if (sortField === "importance") {
      av = String(Number(a.importance) || 0).padStart(2, "0");
      bv = String(Number(b.importance) || 0).padStart(2, "0");
    } else if (sortField === "added_date") {
      av = a.parsed_date || a.added_date || "";
      bv = b.parsed_date || b.added_date || "";
    } else {
      av = String(((a as unknown) as Record<string, unknown>)[sortField] ?? "").toLowerCase();
      bv = String(((b as unknown) as Record<string, unknown>)[sortField] ?? "").toLowerCase();
    }
    const cmp = av.localeCompare(bv, undefined, { numeric: true });
    return sortDir === "asc" ? cmp : -cmp;
  });

  // Preview
  const openPreview = async (rec: ProblemRecord) => {
    const fp = rec.file_path || rec.rel_path;
    if (selectedFile === fp && preview) return;
    setSelectedFile(fp);
    setPreview(null);
    setPreviewError(null);
    setOpenFileStatus(null);
    setPreviewLoading(true);
    try {
      const resp = await getProblemDetails(fp, repoPath);
      if (resp.ok && resp.data?.success && resp.data.problem) {
        setPreview(resp.data.problem);
      } else {
        setPreviewError(resp.data?.error || resp.error || "Failed to load details");
      }
    } catch (e) {
      setPreviewError(String(e));
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    setSelectedFile(null);
    setPreview(null);
    setPreviewError(null);
    setOpenFileStatus(null);
  };

  const handleOpenFile = async () => {
    if (!selectedFile) return;
    setOpenFileStatus(null);
    try {
      const resp = await openFileWithSystem(selectedFile, repoPath);
      if (resp.ok && resp.data?.success) {
        setOpenFileStatus("\u2713 " + (resp.data.message || "Opened with system application."));
      } else {
        setOpenFileStatus("\u2717 " + (resp.data?.message || resp.error || "Failed to open file."));
      }
      if (openFileTimerRef.current) clearTimeout(openFileTimerRef.current);
      openFileTimerRef.current = setTimeout(() => setOpenFileStatus(null), 4000);
    } catch (e) {
      setOpenFileStatus("\u2717 " + String(e));
    }
  };

  const clearAllFilters = () => {
    setRawQuery("");
    setFilterCategory("");
    setFilterPlatform("");
    setFilterLanguage("");
    setFilterImportance("");
    setActiveTag("");
    setActiveConcept("");
    setActiveDS("");
  };

  const hasFilters =
    rawQuery || filterCategory || filterPlatform || filterLanguage ||
    filterImportance || activeTag || activeConcept || activeDS;

  const SortTh: React.FC<{ field: SortField; label: string }> = ({ field, label }) => (
    <th
      className={"search-th sortable" + (sortField === field ? " sort-active" : "")}
      onClick={() => handleSort(field)}
    >
      {label}
      <span className="sort-arrow">
        {sortField === field ? (sortDir === "asc" ? " \u25b2" : " \u25bc") : " \u21c5"}
      </span>
    </th>
  );

  return (
    <div className="search-page-wrapper">
      {/* Futuristic Dashboard Header */}
      <div className="dashboard-page-header">
        <div className="page-header-main">
          <div className="page-header-tag">
            <span className="header-tag-bracket">//</span>
            <span className="header-tag-text">EXPLORER</span>
            <span className="header-tag-pulse" />
          </div>
          <div className="page-header-title-row">
            <span className="page-header-icon" aria-hidden="true">🔎</span>
            <h1 className="page-header-title">Search & Filter</h1>
          </div>
          <p className="page-header-subtitle">
            Multi-dimensional search across problem titles, tags, concepts, and platforms
          </p>
        </div>
      </div>

      <div className="search-layout">
        {/* Left: Filters panel */}
        <aside className="search-filters-panel">
          <div className="search-filters-header">
            <span className="search-filters-title">// FILTERS</span>
            {hasFilters && (
              <button className="search-clear-all-btn" onClick={clearAllFilters}>
                Clear all
              </button>
            )}
          </div>

        {/* Text search */}
        <div className="search-filter-group">
          <label className="search-filter-label" htmlFor="search-query-input">Search</label>
          <div className="search-input-wrapper">
            <span className="search-icon">&#128269;</span>
            <input
              id="search-query-input"
              className="search-query-input"
              type="text"
              placeholder="Title, platform, concepts..."
              value={rawQuery}
              onChange={(e) => setRawQuery(e.target.value)}
            />
            {rawQuery && (
              <button className="search-input-clear" onClick={() => setRawQuery("")}>
                &#215;
              </button>
            )}
          </div>
        </div>

        {/* Category */}
        <div className="search-filter-group">
          <label className="search-filter-label" htmlFor="filter-category">Category</label>
          <select
            id="filter-category"
            className="search-select"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
          >
            <option value="">All Categories</option>
            {filterOptions.categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {/* Platform */}
        <div className="search-filter-group">
          <label className="search-filter-label" htmlFor="filter-platform">Platform</label>
          <select
            id="filter-platform"
            className="search-select"
            value={filterPlatform}
            onChange={(e) => setFilterPlatform(e.target.value)}
          >
            <option value="">All Platforms</option>
            {filterOptions.platforms.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        {/* Language */}
        <div className="search-filter-group">
          <label className="search-filter-label" htmlFor="filter-language">Language</label>
          <select
            id="filter-language"
            className="search-select"
            value={filterLanguage}
            onChange={(e) => setFilterLanguage(e.target.value)}
          >
            <option value="">All Languages</option>
            {filterOptions.languages.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>

        {/* Importance */}
        <div className="search-filter-group">
          <label className="search-filter-label" htmlFor="filter-importance">Importance</label>
          <select
            id="filter-importance"
            className="search-select"
            value={filterImportance}
            onChange={(e) => setFilterImportance(e.target.value)}
          >
            <option value="">Any</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={String(n)}>{"★".repeat(n)} ({n})</option>
            ))}
          </select>
        </div>

        {/* Tags */}
        {filterOptions.tags.length > 0 && (
          <div className="search-filter-group">
            <label className="search-filter-label">Tags</label>
            <div className="search-chip-group">
              {filterOptions.tags.map((tag) => (
                <Chip
                  key={tag}
                  label={tag}
                  selected={activeTag === tag}
                  onToggle={() => setActiveTag(activeTag === tag ? "" : tag)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Concepts */}
        {filterOptions.concepts.length > 0 && (
          <div className="search-filter-group">
            <label className="search-filter-label">Concepts</label>
            <div className="search-chip-group">
              {filterOptions.concepts.map((c) => (
                <Chip
                  key={c}
                  label={c}
                  selected={activeConcept === c}
                  onToggle={() => setActiveConcept(activeConcept === c ? "" : c)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Data Structures */}
        {filterOptions.data_structures.length > 0 && (
          <div className="search-filter-group">
            <label className="search-filter-label">Data Structures</label>
            <div className="search-chip-group">
              {filterOptions.data_structures.map((ds) => (
                <Chip
                  key={ds}
                  label={ds}
                  selected={activeDS === ds}
                  onToggle={() => setActiveDS(activeDS === ds ? "" : ds)}
                />
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* Center: Results table */}
      <section className="search-results-section">
        <div className="search-results-header">
          <div className="search-results-count">
            {loading && initialLoad ? (
              <span className="search-loading-text">Loading...</span>
            ) : error ? (
              <span className="search-error-text">&#9888; {error}</span>
            ) : (
              <>
                <span className="search-match-count">{totalMatching}</span>
                <span className="search-count-sep"> / </span>
                <span className="search-total-count">{totalRepo}</span>
                <span className="search-count-label"> problems</span>
                {loading && <span className="search-refreshing"> &#8635;</span>}
              </>
            )}
          </div>
        </div>

        <div className="search-table-wrapper">
          {sorted.length === 0 && !loading ? (
            <div className="search-empty-state">
              {!initialLoad && (
                <>
                  <div className="search-empty-icon">&#128269;</div>
                  <div className="search-empty-title">No problems found</div>
                  <div className="search-empty-sub">
                    {hasFilters
                      ? "Try adjusting or clearing the filters."
                      : "Your repository may be empty or not yet scanned."}
                  </div>
                  {hasFilters && (
                    <button className="search-clear-all-btn search-clear-centered" onClick={clearAllFilters}>
                      Clear all filters
                    </button>
                  )}
                </>
              )}
            </div>
          ) : (
            <table className="search-table" id="search-results-table">
              <thead>
                <tr>
                  <SortTh field="title" label="Title" />
                  <SortTh field="category" label="Category" />
                  <SortTh field="platform" label="Platform" />
                  <SortTh field="language" label="Lang" />
                  <SortTh field="importance" label="&#9733;" />
                  <SortTh field="added_date" label="Added" />
                </tr>
              </thead>
              <tbody>
                {sorted.map((rec) => {
                  const fp = rec.file_path || rec.rel_path;
                  const isSelected = selectedFile === fp;
                  return (
                    <tr
                      key={fp}
                      className={"search-result-row" + (isSelected ? " search-result-row--selected" : "")}
                      onClick={() => openPreview(rec)}
                    >
                      <td className="search-td search-td-title">
                        <span className="search-title-text">{rec.title || rec.filename || fp}</span>
                        {rec.tags && (
                          <span className="search-inline-tags">
                            {rec.tags
                              .split(",")
                              .map((t) => t.trim())
                              .filter(Boolean)
                              .map((t) => (
                                <span key={t} className="search-inline-tag">{t}</span>
                              ))}
                          </span>
                        )}
                      </td>
                      <td className="search-td search-td-category">{rec.category || "\u2014"}</td>
                      <td className="search-td search-td-platform">{rec.platform || "\u2014"}</td>
                      <td className="search-td search-td-lang">
                        <span className={"lang-badge lang-badge--" + langKey(rec.language)}>
                          {rec.language || "\u2014"}
                        </span>
                      </td>
                      <td className="search-td search-td-imp">
                        {rec.importance ? (
                          <span className={"imp-stars " + importanceClass(rec.importance)}>
                            {importanceLabel(rec.importance)}
                          </span>
                        ) : "\u2014"}
                      </td>
                      <td className="search-td search-td-date">
                        {rec.formatted_date || rec.added_date || "\u2014"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Right: Preview panel */}
      {selectedFile && (
        <aside className="search-preview-panel">
          <div className="search-preview-header">
            <span className="search-preview-title">
              {preview?.title || preview?.filename || "Loading..."}
            </span>
            <button className="search-preview-close" onClick={closePreview} title="Close preview">
              &#10005;
            </button>
          </div>

          <div className="search-preview-body">
            {previewLoading && (
              <div className="search-preview-loading">Loading details...</div>
            )}
            {previewError && (
              <div className="search-preview-error">&#9888; {previewError}</div>
            )}
            {preview && !previewLoading && (
              <>
                <section className="preview-section">
                  <div className="preview-meta-grid">
                    <span className="preview-meta-label">Platform</span>
                    <span className="preview-meta-value">{preview.platform || "\u2014"}</span>

                    <span className="preview-meta-label">Category</span>
                    <span className="preview-meta-value">{preview.category || "\u2014"}</span>

                    <span className="preview-meta-label">Language</span>
                    <span className="preview-meta-value">
                      <span className={"lang-badge lang-badge--" + langKey(preview.language)}>
                        {preview.language || "\u2014"}
                      </span>
                    </span>

                    {preview.importance && (
                      <>
                        <span className="preview-meta-label">Importance</span>
                        <span className="preview-meta-value">
                          <span className={"imp-stars " + importanceClass(preview.importance)}>
                            {importanceLabel(preview.importance)}
                          </span>
                        </span>
                      </>
                    )}

                    {preview.formatted_date && (
                      <>
                        <span className="preview-meta-label">Added</span>
                        <span className="preview-meta-value">{preview.formatted_date}</span>
                      </>
                    )}

                    {preview.time_complexity && (
                      <>
                        <span className="preview-meta-label">Time</span>
                        <span className="preview-meta-value preview-mono">{preview.time_complexity}</span>
                      </>
                    )}

                    {preview.space_complexity && (
                      <>
                        <span className="preview-meta-label">Space</span>
                        <span className="preview-meta-value preview-mono">{preview.space_complexity}</span>
                      </>
                    )}
                  </div>
                </section>

                {preview.tags && (
                  <section className="preview-section">
                    <div className="preview-section-label">Tags</div>
                    <div className="preview-tags-row">
                      {preview.tags
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean)
                        .map((t) => (
                          <span key={t} className="preview-tag-chip">{t}</span>
                        ))}
                    </div>
                  </section>
                )}

                {preview.concepts && (
                  <section className="preview-section">
                    <div className="preview-section-label">Concepts</div>
                    <div className="preview-tags-row">
                      {preview.concepts
                        .split(",")
                        .map((c) => c.trim())
                        .filter(Boolean)
                        .map((c) => (
                          <span key={c} className="preview-concept-chip">{c}</span>
                        ))}
                    </div>
                  </section>
                )}

                {preview.data_structures && (
                  <section className="preview-section">
                    <div className="preview-section-label">Data Structures</div>
                    <div className="preview-tags-row">
                      {preview.data_structures
                        .split(",")
                        .map((d) => d.trim())
                        .filter(Boolean)
                        .map((d) => (
                          <span key={d} className="preview-ds-chip">{d}</span>
                        ))}
                    </div>
                  </section>
                )}

                {preview.description && (
                  <section className="preview-section">
                    <div className="preview-section-label">Description</div>
                    <div className="preview-description">{preview.description}</div>
                  </section>
                )}

                <section className="preview-section preview-section--code">
                  <div className="preview-section-label">Solution</div>
                  <pre className="preview-code-block">
                    <code>{preview.solution_code}</code>
                  </pre>
                </section>
              </>
            )}
          </div>

          <div className="search-preview-footer">
            {openFileStatus && (
              <div
                className={
                  "open-file-status " +
                  (openFileStatus.startsWith("\u2713") ? "open-file-ok" : "open-file-err")
                }
              >
                {openFileStatus}
              </div>
            )}
            <button
              id="search-open-file-btn"
              className="search-open-file-btn"
              onClick={handleOpenFile}
              disabled={!preview}
              title="Open with system application (Windows Open With)"
            >
              &#128194; Open File
            </button>
          </div>
        </aside>
      )}
      </div>
    </div>
  );
};

export default Search;

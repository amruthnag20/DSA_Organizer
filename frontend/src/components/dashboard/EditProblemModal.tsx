import React, { useEffect, useRef, useState } from "react";
import {
  getMetadataOptions,
  getProblemDetails,
  saveCustomCategory,
  saveCustomPlatform,
  updateProblemMetadata,
  type ProblemDetail,
  type UpdateProblemMetadataResult,
} from "../../bridge";
import {
  addTokenUnique,
  formatTokenList,
  normalizeImportanceValue,
  parseTokenList,
  removeTokenAt,
  validateEditMetadata,
} from "./editProblemHelpers";

export interface EditProblemModalProps {
  isOpen: boolean;
  filePath: string | null;
  repoPath?: string;
  initialTitle?: string;
  initialPlatform?: string;
  initialLanguage?: string;
  onClose: () => void;
  onSaved: (result: UpdateProblemMetadataResult) => void | Promise<void>;
}

const DEFAULT_PLATFORMS = [
  "LeetCode",
  "CodeChef",
  "HackerRank",
  "Codeforces",
  "GeeksForGeeks",
  "Other",
];

const DEFAULT_CATEGORIES = [
  "Arrays",
  "Strings",
  "LinkedLists",
  "Stacks",
  "Queues",
  "Hashing",
  "Trees",
  "Graphs",
  "Heaps",
  "Recursion",
  "Backtracking",
  "Sorting",
  "Searching",
  "Greedy",
  "DynamicProgramming",
  "Uncategorized",
];

const DEFAULT_TAGS = [
  "Interview",
  "Important",
  "Revision",
  "Tricky",
  "Must-Do",
  "Pattern",
];

interface ChipFieldEditorProps {
  id: string;
  label: string;
  placeholder: string;
  tokens: string[];
  suggestions: string[];
  disabled: boolean;
  onAdd: (value: string) => void;
  onRemove: (value: string) => void;
}

const ChipFieldEditor: React.FC<ChipFieldEditorProps> = ({
  id,
  label,
  placeholder,
  tokens,
  suggestions,
  disabled,
  onAdd,
  onRemove,
}) => {
  const [draft, setDraft] = useState("");

  const commitDraft = () => {
    const parts = draft.split(",").map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      onAdd(part);
    }
    setDraft("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commitDraft();
    }
  };

  const remainingSuggestions = suggestions
    .filter((s) => !tokens.some((t) => t.toLowerCase() === s.toLowerCase()))
    .slice(0, 6);

  return (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>
        {label}
      </label>

      {tokens.length > 0 && (
        <div className="edit-chips-list" aria-label={`Selected ${label.toLowerCase()}`}>
          {tokens.map((tok) => (
            <span key={tok} className="edit-chip">
              <span>{tok}</span>
              <button
                type="button"
                className="edit-chip-remove"
                onClick={() => onRemove(tok)}
                disabled={disabled}
                aria-label={`Remove ${tok}`}
                title={`Remove ${tok}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="inline-add-box">
        <input
          id={id}
          type="text"
          className="form-input"
          placeholder={placeholder}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
        />
        <button
          type="button"
          className="action-btn secondary-action-btn btn-sm"
          onClick={commitDraft}
          disabled={disabled || !draft.trim()}
        >
          Add
        </button>
      </div>

      {remainingSuggestions.length > 0 && (
        <div className="token-pills-row">
          {remainingSuggestions.map((s) => (
            <button
              key={s}
              type="button"
              className="token-pill"
              onClick={() => onAdd(s)}
              disabled={disabled}
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const EditProblemModal: React.FC<EditProblemModalProps> = ({
  isOpen,
  filePath,
  repoPath,
  initialTitle,
  initialPlatform,
  initialLanguage,
  onClose,
  onSaved,
}) => {
  // Read-only context loaded from backend
  const [detail, setDetail] = useState<ProblemDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Editable metadata state
  const [platform, setPlatform] = useState<string>("LeetCode");
  const [customPlatform, setCustomPlatform] = useState<string>("");
  const [category, setCategory] = useState<string>("Uncategorized");
  const [showAddCategory, setShowAddCategory] = useState<boolean>(false);
  const [newCustomCategory, setNewCustomCategory] = useState<string>("");
  const [importance, setImportance] = useState<number>(0);
  const [tags, setTags] = useState<string[]>([]);
  const [concepts, setConcepts] = useState<string[]>([]);
  const [dataStructures, setDataStructures] = useState<string[]>([]);
  const [timeComplexity, setTimeComplexity] = useState<string>("");
  const [spaceComplexity, setSpaceComplexity] = useState<string>("");
  const [description, setDescription] = useState<string>("");

  // Dynamic options
  const [platformsList, setPlatformsList] = useState<string[]>(DEFAULT_PLATFORMS);
  const [categoriesList, setCategoriesList] = useState<string[]>(DEFAULT_CATEGORIES);
  const [builtinTags, setBuiltinTags] = useState<string[]>(DEFAULT_TAGS);
  const [builtinConcepts, setBuiltinConcepts] = useState<string[]>([]);
  const [builtinDs, setBuiltinDs] = useState<string[]>([]);

  // Save state
  const [saving, setSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Load metadata options and selected problem details whenever modal opens or filePath changes
  useEffect(() => {
    if (!isOpen || !filePath) {
      setDetail(null);
      setLoadError(null);
      setSaveError(null);
      setSaveSuccess(null);
      setShowAddCategory(false);
      setNewCustomCategory("");
      return;
    }

    let cancelled = false;

    // Immediately clear previous problem state so switching problems never leaks values
    setDetail(null);
    setLoading(true);
    setLoadError(null);
    setSaveError(null);
    setSaveSuccess(null);
    setShowAddCategory(false);
    setNewCustomCategory("");
    setCustomPlatform("");
    setPlatform(initialPlatform || "LeetCode");
    setCategory("Uncategorized");
    setImportance(0);
    setTags([]);
    setConcepts([]);
    setDataStructures([]);
    setTimeComplexity("");
    setSpaceComplexity("");
    setDescription("");

    async function load() {
      try {
        const [optsResp, detailResp] = await Promise.all([
          getMetadataOptions().catch(() => null),
          getProblemDetails(filePath!, repoPath),
        ]);

        if (cancelled) return;

        let availPlatforms = DEFAULT_PLATFORMS;
        let availCategories = DEFAULT_CATEGORIES;

        if (optsResp?.ok && optsResp.data) {
          const d = optsResp.data;
          if (d.platforms?.length) {
            availPlatforms = d.platforms.includes("Other") ? d.platforms : [...d.platforms, "Other"];
            setPlatformsList(availPlatforms);
          }
          if (d.categories?.length) {
            availCategories = d.categories;
            setCategoriesList(availCategories);
          }
          if (d.tags?.length) setBuiltinTags(d.tags);
          if (d.concepts?.length) setBuiltinConcepts(d.concepts);
          if (d.data_structures?.length) setBuiltinDs(d.data_structures);
        }

        if (detailResp.ok && detailResp.data?.success && detailResp.data.problem) {
          const prob = detailResp.data.problem;
          setDetail(prob);

          const rawPlatform = (prob.platform || "").trim();
          if (rawPlatform) {
            const matchedPlat = availPlatforms.find(
              (p) => p.toLowerCase() === rawPlatform.toLowerCase()
            );
            if (matchedPlat) {
              setPlatform(matchedPlat);
              setCustomPlatform("");
            } else {
              setPlatform("Other");
              setCustomPlatform(rawPlatform);
            }
          } else {
            setPlatform("LeetCode");
            setCustomPlatform("");
          }

          const rawCategory = (prob.category || "").trim() || "Uncategorized";
          const matchedCat = availCategories.find(
            (c) => c.toLowerCase() === rawCategory.toLowerCase()
          );
          if (matchedCat) {
            setCategory(matchedCat);
          } else {
            setCategoriesList((prev) =>
              prev.some((c) => c.toLowerCase() === rawCategory.toLowerCase())
                ? prev
                : [...prev, rawCategory]
            );
            setCategory(rawCategory);
          }

          setImportance(normalizeImportanceValue(prob.importance));
          setTags(parseTokenList(prob.tags));
          setConcepts(parseTokenList(prob.concepts));
          setDataStructures(parseTokenList(prob.data_structures));
          setTimeComplexity(prob.time_complexity || "");
          setSpaceComplexity(prob.space_complexity || "");
          setDescription(prob.description || "");
        } else {
          setLoadError(
            detailResp.data?.error ||
              detailResp.error ||
              "Unable to read this problem file. It may be missing or have an unreadable header."
          );
        }
      } catch (err: unknown) {
        if (cancelled) return;
        setLoadError(
          `Failed to load problem metadata: ${err instanceof Error ? err.message : String(err)}`
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [isOpen, filePath, repoPath, initialPlatform]);

  // ESC to close when not saving
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !saving) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen || !filePath) return null;

  const handleCreateCustomCategory = async () => {
    const cleanName = newCustomCategory.trim();
    if (!cleanName) return;
    setSaveError(null);
    try {
      const resp = await saveCustomCategory(cleanName);
      if (resp.ok && resp.data?.success) {
        setCategoriesList((prev) =>
          prev.some((c) => c.toLowerCase() === cleanName.toLowerCase())
            ? prev
            : [...prev, cleanName]
        );
        setCategory(cleanName);
        setNewCustomCategory("");
        setShowAddCategory(false);
      } else {
        setSaveError(resp.error || resp.data?.message || "Failed to save custom category.");
      }
    } catch (err: unknown) {
      setSaveError(
        `Error saving custom category: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || loading || loadError) return;

    setSaveError(null);
    setSaveSuccess(null);

    const validationError = validateEditMetadata({
      platform,
      customPlatform,
      category,
      importance,
    });
    if (validationError) {
      setSaveError(validationError);
      return;
    }

    setSaving(true);
    try {
      let effectivePlatform = platform.trim();
      if (platform === "Other") {
        effectivePlatform = customPlatform.trim();
        // Best-effort save custom platform to project.json
        try {
          await saveCustomPlatform(effectivePlatform);
        } catch {
          // Non-fatal: update_problem_metadata still persists platform into file header
        }
      }

      const resp = await updateProblemMetadata({
        file_path: detail?.file_path || filePath,
        repo_path: repoPath,
        platform: effectivePlatform,
        category: category.trim(),
        importance: importance > 0 ? importance : "",
        tags: formatTokenList(tags),
        concepts: formatTokenList(concepts),
        data_structures: formatTokenList(dataStructures),
        time_complexity: timeComplexity.trim(),
        space_complexity: spaceComplexity.trim(),
        description: description.trim(),
      });

      if (!isMountedRef.current) return;

      if (resp.ok && resp.data?.success) {
        setSaveSuccess(resp.data.message || "Metadata updated successfully.");
        await onSaved(resp.data);
      } else {
        setSaveError(
          resp.data?.error ||
            resp.data?.message ||
            resp.error ||
            "Failed to save metadata changes."
        );
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) return;
      setSaveError(
        `Failed to save metadata: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      if (isMountedRef.current) {
        setSaving(false);
      }
    }
  };

  const displayTitle = detail?.title || initialTitle || "Problem";
  const displayPlatform = detail?.platform || initialPlatform || "—";
  const displayLanguage = detail?.language || initialLanguage || "—";
  const displayFilename = detail?.filename || filePath.split(/[\\/]/).pop() || filePath;
  const displayPath = detail?.rel_path || detail?.file_path || filePath;

  return (
    <div
      className="modal-backdrop edit-modal-backdrop"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="modal-container edit-problem-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-problem-modal-title"
      >
        {/* Header */}
        <div className="modal-header">
          <div className="modal-title-box">
            <div className="edit-header-eyebrow">Edit Problem</div>
            <h2 id="edit-problem-modal-title" className="modal-title">
              {displayTitle}
            </h2>
            <div className="edit-context-bar" aria-label="Read-only problem context">
              <span className="edit-context-pill" title="Platform">
                {displayPlatform}
              </span>
              <span className="edit-context-pill" title="Language (read-only)">
                {displayLanguage}
              </span>
              <span className="edit-context-filename font-mono" title={displayPath}>
                {displayFilename}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            disabled={saving}
            title="Close (Esc)"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Notices */}
        {saveError && (
          <div className="modal-notice notice-error" role="alert">
            <span className="notice-icon">⚠️</span>
            <span className="notice-text">{saveError}</span>
          </div>
        )}
        {saveSuccess && (
          <div className="modal-notice notice-success" role="status">
            <span className="notice-icon">✓</span>
            <span className="notice-text">{saveSuccess}</span>
          </div>
        )}

        {/* Body */}
        {loading ? (
          <div className="modal-scrollable-body edit-modal-state">
            <div className="loading-spinner" />
            <p className="loading-text">Loading existing metadata...</p>
          </div>
        ) : loadError ? (
          <>
            <div className="modal-scrollable-body edit-modal-state">
              <div className="modal-notice notice-error edit-load-error">
                <span className="notice-icon">⚠️</span>
                <div className="notice-content">
                  <strong>Unable to Edit Problem Metadata</strong>
                  <p>{loadError}</p>
                </div>
              </div>
              <p className="edit-readonly-note">
                Solution code is never modified when metadata cannot be safely parsed.
                Inspect or repair the file manually using Open File if needed.
              </p>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="action-btn secondary-action-btn"
                onClick={onClose}
              >
                Close
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="add-problem-form">
            <div className="modal-scrollable-body">
              {/* Read-only File Information Strip */}
              <div className="edit-readonly-strip">
                <div className="edit-readonly-item">
                  <span className="edit-readonly-label">Title (read-only)</span>
                  <span className="edit-readonly-value">{displayTitle}</span>
                </div>
                <div className="edit-readonly-item">
                  <span className="edit-readonly-label">Language (read-only)</span>
                  <span className="edit-readonly-value">{displayLanguage}</span>
                </div>
                <div className="edit-readonly-item edit-readonly-wide">
                  <span className="edit-readonly-label">Source File (read-only)</span>
                  <span className="edit-readonly-value font-mono" title={detail?.file_path || filePath}>
                    {displayPath}
                  </span>
                </div>
              </div>

              <div className="form-grid">
                {/* Left Column */}
                <div className="form-col left-col">
                  {/* Platform */}
                  <div className="form-group">
                    <label className="form-label" htmlFor="edit-prob-platform">
                      Platform
                    </label>
                    <select
                      id="edit-prob-platform"
                      className="form-select"
                      value={platform}
                      onChange={(e) => setPlatform(e.target.value)}
                      disabled={saving}
                    >
                      {platformsList.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  {platform === "Other" && (
                    <div className="form-group">
                      <label className="form-label" htmlFor="edit-prob-custom-platform">
                        Custom Platform Name <span className="required-star">*</span>
                      </label>
                      <input
                        id="edit-prob-custom-platform"
                        type="text"
                        className="form-input"
                        placeholder="e.g. Codeforces Gym"
                        value={customPlatform}
                        onChange={(e) => setCustomPlatform(e.target.value)}
                        disabled={saving}
                      />
                    </div>
                  )}

                  {/* Primary Category */}
                  <div className="form-group">
                    <div className="label-with-action">
                      <label className="form-label" htmlFor="edit-prob-category">
                        Primary Category
                      </label>
                      <button
                        type="button"
                        className="text-action-btn"
                        onClick={() => setShowAddCategory((prev) => !prev)}
                        disabled={saving}
                      >
                        {showAddCategory ? "Cancel" : "+ New Category"}
                      </button>
                    </div>
                    {showAddCategory ? (
                      <div className="inline-add-box">
                        <input
                          type="text"
                          className="form-input"
                          placeholder="New category name"
                          value={newCustomCategory}
                          onChange={(e) => setNewCustomCategory(e.target.value)}
                          disabled={saving}
                        />
                        <button
                          type="button"
                          className="action-btn primary-action-btn btn-sm"
                          onClick={handleCreateCustomCategory}
                          disabled={saving || !newCustomCategory.trim()}
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <select
                        id="edit-prob-category"
                        className="form-select"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        disabled={saving}
                      >
                        {categoriesList.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    )}
                    <span className="edit-field-hint">
                      Changing category safely relocates the source file into the matching folder.
                    </span>
                  </div>

                  {/* Importance */}
                  <div className="form-group">
                    <div className="label-with-action">
                      <label className="form-label">Importance Level (1–5)</label>
                      {importance === 0 && (
                        <span className="edit-missing-tag">Not set</span>
                      )}
                    </div>
                    <div className="importance-selector" role="group" aria-label="Importance level">
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          className={`importance-btn ${importance === lvl ? "selected" : ""}`}
                          aria-pressed={importance === lvl}
                          onClick={() => setImportance(lvl)}
                          disabled={saving}
                          title={`Importance ${lvl} of 5`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Tags */}
                  <ChipFieldEditor
                    id="edit-prob-tags"
                    label="Tags"
                    placeholder="Add tag and press Enter..."
                    tokens={tags}
                    suggestions={builtinTags}
                    disabled={saving}
                    onAdd={(val) => setTags((prev) => addTokenUnique(prev, val))}
                    onRemove={(val) => setTags((prev) => removeTokenAt(prev, val))}
                  />
                </div>

                {/* Right Column */}
                <div className="form-col right-col">
                  {/* Concepts / Techniques */}
                  <ChipFieldEditor
                    id="edit-prob-concepts"
                    label="Concepts / Techniques"
                    placeholder="Add concept and press Enter..."
                    tokens={concepts}
                    suggestions={builtinConcepts}
                    disabled={saving}
                    onAdd={(val) => setConcepts((prev) => addTokenUnique(prev, val))}
                    onRemove={(val) => setConcepts((prev) => removeTokenAt(prev, val))}
                  />

                  {/* Data Structures */}
                  <ChipFieldEditor
                    id="edit-prob-ds"
                    label="Data Structures"
                    placeholder="Add data structure and press Enter..."
                    tokens={dataStructures}
                    suggestions={builtinDs}
                    disabled={saving}
                    onAdd={(val) => setDataStructures((prev) => addTokenUnique(prev, val))}
                    onRemove={(val) => setDataStructures((prev) => removeTokenAt(prev, val))}
                  />

                  {/* Time & Space Complexity */}
                  <div className="form-row-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="edit-prob-tc">
                        Time Complexity
                      </label>
                      <input
                        id="edit-prob-tc"
                        type="text"
                        className="form-input font-mono"
                        placeholder="e.g. O(n)"
                        value={timeComplexity}
                        onChange={(e) => setTimeComplexity(e.target.value)}
                        disabled={saving}
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="edit-prob-sc">
                        Space Complexity
                      </label>
                      <input
                        id="edit-prob-sc"
                        type="text"
                        className="form-input font-mono"
                        placeholder="e.g. O(1)"
                        value={spaceComplexity}
                        onChange={(e) => setSpaceComplexity(e.target.value)}
                        disabled={saving}
                      />
                    </div>
                  </div>

                  {/* Description */}
                  <div className="form-group">
                    <label className="form-label" htmlFor="edit-prob-desc">
                      Problem Description
                    </label>
                    <textarea
                      id="edit-prob-desc"
                      className="form-textarea desc-textarea"
                      rows={5}
                      placeholder="Problem statement or notes..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      disabled={saving}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="modal-footer">
              <div className="footer-status-text">
                <span>Only the metadata header is updated • Solution code is preserved byte-for-byte</span>
              </div>
              <button
                type="button"
                className="action-btn secondary-action-btn"
                onClick={onClose}
                disabled={saving}
                id="btn-edit-cancel"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="action-btn primary-action-btn"
                disabled={saving}
                id="btn-edit-save"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default EditProblemModal;

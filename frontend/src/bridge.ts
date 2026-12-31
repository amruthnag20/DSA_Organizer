/**
 * bridge.ts — Typed wrappers for calling the Python engine through Tauri.
 *
 * All frontend code should use these functions instead of invoking
 * Tauri commands directly. This provides a single place for:
 * - Type definitions
 * - Request ID generation
 * - Error handling
 */

import { invoke } from "@tauri-apps/api/core";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Standard bridge response envelope from the Python bridge server. */
export interface BridgeResponse<T = unknown> {
  id: string;
  ok: boolean;
  data: T | null;
  error: string | null;
}

/** Project configuration from project.json. */
export interface ProjectConfig {
  repository?: string;
  repository_path?: string;
  default_language?: string;
  platforms?: { custom: string[] };
  categories?: { custom: string[] };
  tags?: { custom: string[] };
  git?: { remote_name: string; remote_url: string };
}

/** Repository validation result. */
export interface ValidateResult {
  valid: boolean;
  message: string;
}

/** Repository scan result. */
export interface ScanResult {
  success: boolean;
  repo_path?: string;
  total_problems: number;
  complete_count: number;
  incomplete_count: number;
  unreadable_count: number;
  mismatch_count: number;
  problems: ProblemRecord[];
  error?: string;
}

/** Individual problem record from a scan or recent problems. */
export interface ProblemRecord {
  file_path: string;
  rel_path: string;
  filename?: string;
  title: string;
  language: string;
  platform: string;
  category: string;
  folder_category?: string;
  status: "complete" | "incomplete" | "unreadable";
  is_complete?: boolean;
  missing_fields?: string[];
  category_mismatch?: boolean;
  metadata?: Record<string, unknown>;
  added_date?: string;
  parsed_date?: string | null;
  formatted_date?: string;
  importance?: string | number;
  tags?: string;
  concepts?: string;
  data_structures?: string;
}

/** Result from get_category_view bridge command. */
export interface CategoryViewResult {
  success: boolean;
  category: string;
  problem_count: number;
  platform_counts: Record<string, number>;
  language_counts: Record<string, number>;
  latest_added: string | null;
  problems: ProblemRecord[];
  error?: string | null;
}

/** Complete read-only problem details including source code and metadata. */
export interface ProblemDetail {
  file_path: string;
  rel_path: string;
  filename: string;
  title: string;
  platform: string;
  language: string;
  category: string;
  concepts?: string;
  data_structures?: string;
  tags?: string;
  importance?: string | number;
  time_complexity?: string;
  space_complexity?: string;
  added_date?: string;
  formatted_date?: string;
  description?: string;
  solution_code: string;
  valid_header?: boolean;
}

/** Result from get_problem_details bridge command. */
export interface ProblemDetailResult {
  success: boolean;
  error?: string | null;
  problem: ProblemDetail | null;
}

/** Filters for the search_problems bridge command. */
export interface SearchFilters {
  query?: string;
  category?: string;
  platform?: string;
  language?: string;
  tags?: string;
  concepts?: string;
  data_structures?: string;
  importance?: string;
}

/** Dynamic filter option lists returned alongside search results. */
export interface SearchFilterOptions {
  categories: string[];
  platforms: string[];
  languages: string[];
  tags: string[];
  concepts: string[];
  data_structures: string[];
}

/** Full result from the search_problems bridge command. */
export interface SearchResult {
  success: boolean;
  error?: string | null;
  total_matching: number;
  total_repository: number;
  results: ProblemRecord[];
  category_counts: Record<string, number>;
  filter_options: SearchFilterOptions;
}

/** Comprehensive repository + Git status returned by get_repository_status. */
export interface RepositoryStatus {
  success: boolean;
  repo_path: string;
  repo_valid: boolean;
  git_available: boolean;
  git_version: string | null;
  is_git_repo: boolean;
  git_root: string | null;
  branch: string | null;
  remote_name: string | null;
  remote_url: string | null;
  status_output: string;
  is_clean: boolean;
  error: string | null;
}

/** Generic result from a Git mutation command (stage, commit, push). */
export interface GitOperationResult {
  success: boolean;
  message: string;
  staged_count?: number;
}

/** Single day data point inside a 12-week activity heatmap. */
export interface HeatmapDay {
  date: string;
  formatted_date: string;
  day_name: string;
  day_number: number;
  month_name: string;
  count: number;
  level: number; // 0 (empty) to 4 (high activity)
  is_today: boolean;
  is_future: boolean;
}

/** Comprehensive dashboard statistics returned by get_dashboard_stats. */
export interface DashboardStats {
  success: boolean;
  repo_path?: string;
  total_problems: number;
  this_week: number;
  this_month: number;
  current_streak: number;
  longest_streak: number;
  category_counts: Record<string, number>;
  most_practiced_categories: [string, number][];
  least_practiced_categories: [string, number][];
  recent_problems: ProblemRecord[];
  activity_by_date: Record<string, number>;
  heatmap_weeks: HeatmapDay[][];
  problems?: ProblemRecord[];
  error?: string;
}

/** Payload for updating editable metadata fields on an existing problem file. */
export interface UpdateProblemMetadataPayload {
  file_path: string;
  repo_path?: string;
  platform?: string;
  category?: string;
  importance?: number | string;
  tags?: string;
  concepts?: string;
  data_structures?: string;
  time_complexity?: string;
  space_complexity?: string;
  description?: string;
}

/** Result from update_problem_metadata bridge command. */
export interface UpdateProblemMetadataResult {
  success: boolean;
  message: string;
  error?: string | null;
  file_path?: string;
  rel_path?: string;
  relocated?: boolean;
  problem?: ProblemDetail | null;
}

/** Payload for creating a new problem file. */
export interface AddProblemPayload {
  title: string;
  platform: string;
  language: string;
  category: string;
  description: string;
  solution_code: string;
  custom_platform?: string;
  repo_path?: string;
  concepts?: string;
  data_structures?: string;
  tags?: string;
  importance?: number | string;
}

/** Result from add_problem bridge command. */
export interface AddProblemResult {
  success: boolean;
  message: string;
  file_path: string | null;
  error?: string | null;
}

/** Result from analyze_complexity bridge command. */
export interface ComplexityResult {
  time_complexity: string;
  space_complexity: string;
}

/** Pre-populated options for Add Problem form. */
export interface MetadataOptions {
  languages: string[];
  platforms: string[];
  categories: string[];
  tags: string[];
  concepts: string[];
  data_structures: string[];
}

// ---------------------------------------------------------------------------
// Request ID generation
// ---------------------------------------------------------------------------

let _reqCounter = 0;

function nextId(prefix: string): string {
  _reqCounter += 1;
  return `${prefix}-${_reqCounter}-${Date.now()}`;
}

// ---------------------------------------------------------------------------
// Core bridge call
// ---------------------------------------------------------------------------

/**
 * Send a command to the Python bridge through Tauri.
 * Returns the parsed response or throws on communication errors.
 */
async function callBridge<T = unknown>(
  cmd: string,
  args: Record<string, unknown> = {}
): Promise<BridgeResponse<T>> {
  const id = nextId(cmd);

  const response = await invoke<BridgeResponse<T>>("bridge_command", {
    cmd,
    args,
    id,
  });

  return response;
}

// ---------------------------------------------------------------------------
// Domain-level API functions
// ---------------------------------------------------------------------------

/** Health check — verify the bridge is alive. */
export async function ping(): Promise<BridgeResponse<{ status: string; message: string }>> {
  return callBridge("ping");
}

/** Load project.json configuration. */
export async function loadConfig(): Promise<
  BridgeResponse<{ success: boolean; error: string | null; config: ProjectConfig | null }>
> {
  return callBridge("load_config");
}

/** Validate whether the repository path is accessible. */
export async function validateRepository(
  repoPath?: string
): Promise<BridgeResponse<ValidateResult>> {
  return callBridge("validate_repository", repoPath ? { repo_path: repoPath } : {});
}

/** Scan the repository for all problem files and metadata. */
export async function scanRepository(repoPath?: string): Promise<BridgeResponse<ScanResult>> {
  return callBridge("scan_repository", repoPath ? { repo_path: repoPath } : {});
}

/** Get dashboard statistics. */
export async function getDashboardStats(
  repoPath?: string
): Promise<BridgeResponse<DashboardStats>> {
  return callBridge("get_dashboard_stats", repoPath ? { repo_path: repoPath } : {});
}

/** Get all available categories. */
export async function getCategories(): Promise<
  BridgeResponse<{ categories: string[] }>
> {
  return callBridge("get_categories");
}

/** Get all available platforms. */
export async function getAllPlatforms(): Promise<
  BridgeResponse<{ platforms: string[] }>
> {
  return callBridge("get_all_platforms");
}

/** Get all available tags. */
export async function getAllTags(): Promise<
  BridgeResponse<{ tags: string[] }>
> {
  return callBridge("get_all_tags");
}

/** Ensure core project directories exist. */
export async function ensureDirectories(): Promise<
  BridgeResponse<{ success: boolean; message: string }>
> {
  return callBridge("ensure_directories");
}

/** Verify Git availability and configuration. */
export async function verifyGit(
  repoPath?: string
): Promise<BridgeResponse<Record<string, unknown>>> {
  return callBridge("verify_git", repoPath ? { repo_path: repoPath } : {});
}

/** Add/create a new problem file with metadata and physical verification. */
export async function addProblem(
  payload: AddProblemPayload
): Promise<BridgeResponse<AddProblemResult>> {
  return callBridge("add_problem", payload as unknown as Record<string, unknown>);
}

/** Analyze code complexity via backend engine. */
export async function analyzeComplexity(
  language: string,
  solutionCode: string
): Promise<BridgeResponse<ComplexityResult>> {
  return callBridge("analyze_complexity", { language, solution_code: solutionCode });
}

/** Get form metadata options (platforms, categories, tags, concepts, data structures). */
export async function getMetadataOptions(): Promise<BridgeResponse<MetadataOptions>> {
  return callBridge("get_metadata_options");
}

/** Save a new custom platform into project.json. */
export async function saveCustomPlatform(
  name: string
): Promise<BridgeResponse<{ success: boolean; message: string }>> {
  return callBridge("save_custom_platform", { name });
}

/** Save a new custom category into project.json. */
export async function saveCustomCategory(
  name: string
): Promise<BridgeResponse<{ success: boolean; message: string }>> {
  return callBridge("save_custom_category", { name });
}

/** Save a new custom tag into project.json. */
export async function saveCustomTag(
  name: string
): Promise<BridgeResponse<{ success: boolean; message: string }>> {
  return callBridge("save_custom_tag", { name });
}

/** Get category-focused view data with normalized category matching. */
export async function getCategoryView(
  category: string,
  repoPath?: string
): Promise<BridgeResponse<CategoryViewResult>> {
  return callBridge("get_category_view", {
    category,
    ...(repoPath ? { repo_path: repoPath } : {}),
  });
}

/** Safely fetch read-only problem details and solution code. */
export async function getProblemDetails(
  filePath: string,
  repoPath?: string
): Promise<BridgeResponse<ProblemDetailResult>> {
  return callBridge("get_problem_details", {
    file_path: filePath,
    ...(repoPath ? { repo_path: repoPath } : {}),
  });
}

/** Safely update editable metadata fields in an existing problem file header. */
export async function updateProblemMetadata(
  payload: UpdateProblemMetadataPayload
): Promise<BridgeResponse<UpdateProblemMetadataResult>> {
  return callBridge("update_problem_metadata", payload as unknown as Record<string, unknown>);
}

/** Search and filter problems across structured metadata. */
export async function searchProblems(
  filters: SearchFilters = {},
  repoPath?: string
): Promise<BridgeResponse<SearchResult>> {
  return callBridge("search_problems", {
    ...filters,
    ...(repoPath ? { repo_path: repoPath } : {}),
  });
}

/** Open a problem file using the native Windows Open With dialog. */
export async function openFileWithSystem(
  filePath: string,
  repoPath?: string
): Promise<BridgeResponse<{ success: boolean; message: string }>> {
  return callBridge("open_file_with_system", {
    file_path: filePath,
    ...(repoPath ? { repo_path: repoPath } : {}),
  });
}

// ---------------------------------------------------------------------------
// Repository & Git API
// ---------------------------------------------------------------------------

/** Get comprehensive repository + Git status (read-only, never mutates). */
export async function getRepositoryStatus(
  repoPath?: string
): Promise<BridgeResponse<RepositoryStatus>> {
  return callBridge("get_repository_status", repoPath ? { repo_path: repoPath } : {});
}

/** Stage all changes in the repository (explicit user action). */
export async function gitStageAll(
  repoPath?: string
): Promise<BridgeResponse<GitOperationResult>> {
  return callBridge("git_stage_all", repoPath ? { repo_path: repoPath } : {});
}

/** Commit staged changes with a user-supplied message (explicit user action). */
export async function gitCommitChanges(
  message: string,
  repoPath?: string
): Promise<BridgeResponse<GitOperationResult>> {
  return callBridge("git_commit_changes", {
    message,
    ...(repoPath ? { repo_path: repoPath } : {}),
  });
}

/** Push committed changes to the configured remote (explicit user action). */
export async function gitPushChanges(
  repoPath?: string
): Promise<BridgeResponse<GitOperationResult>> {
  return callBridge("git_push_changes", repoPath ? { repo_path: repoPath } : {});
}

// ---------------------------------------------------------------------------
// Repository Configuration API (Phase 5.1)
// ---------------------------------------------------------------------------

/** Repository configuration result from get_repository_config. */
export interface RepositoryConfigResult {
  success: boolean;
  repo_path: string;
  repo_valid: boolean;
  validation_message: string;
  remote_url: string;
  remote_name: string;
  config: ProjectConfig | null;
  error?: string | null;
}

/** Directory selection result from native folder picker. */
export interface DirectorySelectResult {
  cancelled: boolean;
  path: string | null;
  valid?: boolean;
  message?: string;
}

/** Result report from backend.verify_git_configuration. */
export interface GitVerificationReport {
  success: boolean;
  steps: [boolean, string][];
  git_available: boolean;
  is_repo: boolean;
  repo_root: string | null;
  remote_name: string | null;
  remote_url: string | null;
  message: string;
}

/** Result from save_repository_config bridge command. */
export interface SaveRepositoryConfigResult {
  success: boolean;
  message: string;
  repo_path?: string;
  remote_url?: string;
  path_valid?: boolean;
  step?: "path_validation" | "save" | "git_verification";
  git_verification?: GitVerificationReport | null;
  config?: ProjectConfig | null;
}

/** Get current repository and Git remote configuration. */
export async function getRepositoryConfig(): Promise<
  BridgeResponse<RepositoryConfigResult>
> {
  return callBridge("get_repository_config");
}

/** Open native folder picker to select repository directory. */
export async function selectRepositoryDirectory(
  initialDir?: string
): Promise<DirectorySelectResult> {
  // Try Tauri dialog plugin first if available
  try {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const result = await open({
      directory: true,
      multiple: false,
      title: "Select DSA Repository Directory",
      defaultPath: initialDir || undefined,
    });
    if (result === null) {
      return { cancelled: true, path: null };
    }
    const folderPath = typeof result === "string" ? result : result[0];
    const valResp = await validateRepository(folderPath);
    return {
      cancelled: false,
      path: folderPath,
      valid: valResp.data?.valid ?? false,
      message: valResp.data?.message ?? "",
    };
  } catch {
    // Fall back to Python bridge
    const resp = await callBridge<DirectorySelectResult>("select_repository_directory", {
      initial_dir: initialDir,
    });
    if (resp.ok && resp.data) {
      return resp.data;
    }
    return {
      cancelled: true,
      path: null,
      valid: false,
      message: resp.error || "Failed to select directory.",
    };
  }
}

/** Save repository path and optional Git remote URL, then verify. */
export async function saveRepositoryConfig(
  repoPath: string,
  remoteUrl?: string
): Promise<BridgeResponse<SaveRepositoryConfigResult>> {
  return callBridge("save_repository_config", {
    repo_path: repoPath,
    remote_url: remoteUrl,
  });
}


"""
bridge_server.py — Long-lived Python process that exposes engine/backend.py
functions via a JSON-RPC-style protocol over stdin/stdout.

Protocol:
  - Reads one JSON object per line from stdin
  - Each request: {"id": <string>, "cmd": <string>, "args": <object>}
  - Each response: {"id": <string>, "ok": <bool>, "data": <any>, "error": <string|null>}
  - Writes one JSON response per line to stdout
  - Uses stderr for debug logging (never stdout)

Lifecycle:
  - Runs until stdin is closed or a "shutdown" command is received
  - Tauri spawns this process on app startup, kills on app exit
"""

import json
import sys
import os
import traceback
from pathlib import Path

# Ensure UTF-8 streams on Windows to prevent UnicodeEncodeError with symbols like ✓
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stdin, "reconfigure"):
    sys.stdin.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

# Ensure the project root (parent of bridge/) is on sys.path
# so that `engine.backend` can be imported regardless of cwd.
BRIDGE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BRIDGE_DIR)
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from engine import backend  # noqa: E402


def log(msg: str) -> None:
    """Write debug messages to stderr (never stdout — that's the data channel)."""
    try:
        sys.stderr.write(f"[bridge] {msg}\n")
        sys.stderr.flush()
    except Exception:
        pass


def send_response(response: dict) -> None:
    """Write a single JSON response line to stdout."""
    line = json.dumps(response, default=str)
    sys.stdout.write(line + "\n")
    sys.stdout.flush()


# ---------------------------------------------------------------------------
# Command handlers — domain-level, not screen-specific
# ---------------------------------------------------------------------------

def handle_ping(args: dict) -> dict:
    """Health check."""
    return {"status": "ok", "message": "Bridge is alive"}


def handle_load_config(args: dict) -> dict:
    """Load project.json configuration."""
    config, error = backend.load_config()
    if error:
        return {"success": False, "error": error, "config": None}
    return {"success": True, "error": None, "config": config}


def handle_validate_repository(args: dict) -> dict:
    """Validate whether the configured repository path is accessible."""
    repo_path = args.get("repo_path")
    if not repo_path:
        # Attempt to load from config
        config, err = backend.load_config()
        if err or not config:
            return {"valid": False, "message": err or "No configuration found"}
        repo_path = config.get("repository_path") or config.get("repository")
    
    is_valid, message = backend.validate_repository(repo_path)
    return {"valid": is_valid, "message": message}


def handle_scan_repository(args: dict) -> dict:
    """Scan the repository for all problem files and metadata."""
    repo_path = args.get("repo_path")
    if not repo_path:
        config, err = backend.load_config()
        if err or not config:
            return {"success": False, "error": err or "No configuration found"}
        repo_path = config.get("repository_path") or config.get("repository")
    
    result = backend.scan_repository(repo_path)
    return result


def handle_get_dashboard_stats(args: dict) -> dict:
    """Get dashboard statistics from the repository."""
    repo_path = args.get("repo_path")
    if not repo_path:
        config, err = backend.load_config()
        if err or not config:
            return {"success": False, "error": err or "No configuration found"}
        repo_path = config.get("repository_path") or config.get("repository")
    
    result = backend.get_dashboard_stats(repo_path)
    return result


def handle_get_categories(args: dict) -> dict:
    """Get all available categories (built-in + custom)."""
    categories = backend.get_categories()
    return {"categories": categories}


def handle_get_all_platforms(args: dict) -> dict:
    """Get all available platforms (built-in + custom)."""
    platforms = backend.get_all_platforms()
    return {"platforms": platforms}


def handle_get_all_tags(args: dict) -> dict:
    """Get all available tags (built-in + custom)."""
    tags = backend.get_all_tags()
    return {"tags": tags}


def handle_ensure_directories(args: dict) -> dict:
    """Ensure core project directories exist."""
    ok, msg = backend.ensure_project_directories()
    return {"success": ok, "message": msg}


def handle_verify_git(args: dict) -> dict:
    """Check Git availability and repository status."""
    repo_path = args.get("repo_path")
    if not repo_path:
        config, err = backend.load_config()
        if err or not config:
            return {"success": False, "error": err or "No configuration found"}
        repo_path = config.get("repository_path") or config.get("repository")
    
    git_ok, git_msg = backend.is_git_available()
    if not git_ok:
        return {"git_available": False, "message": git_msg}
    
    result = backend.verify_git_configuration(repo_path)
    result["git_available"] = True
    return result


def handle_add_problem(args: dict) -> dict:
    """Create a new problem file with standardized metadata and physical verification."""
    repo_path = args.get("repo_path")
    if not repo_path:
        config, err = backend.load_config()
        if err or not config:
            return {"success": False, "error": err or "No configuration found", "message": err or "No configuration found"}
        repo_path = config.get("repository_path") or config.get("repository")

    success, message, target_file = backend.create_problem_file(
        title=args.get("title", ""),
        platform=args.get("platform", ""),
        language=args.get("language", ""),
        category=args.get("category", ""),
        description=args.get("description", ""),
        solution_code=args.get("solution_code", ""),
        custom_platform=args.get("custom_platform"),
        repo_path=repo_path,
        concepts=args.get("concepts"),
        data_structures=args.get("data_structures"),
        tags=args.get("tags"),
        importance=args.get("importance", 3),
    )
    return {
        "success": success,
        "message": message,
        "file_path": str(target_file) if target_file else None,
        "error": None if success else message,
    }


def handle_analyze_complexity(args: dict) -> dict:
    """Analyze solution code complexity using backend complexity engine."""
    language = args.get("language", "")
    solution_code = args.get("solution_code", "")
    if not solution_code.strip():
        return {"time_complexity": "Unable to determine", "space_complexity": "Unable to determine"}
    analysis = backend.analyze_complexity(language, solution_code)
    return {
        "time_complexity": analysis.get("time_complexity", "Unable to determine"),
        "space_complexity": analysis.get("space_complexity", "Unable to determine"),
    }


def handle_get_metadata_options(args: dict) -> dict:
    """Return available options for Add Problem form."""
    return {
        "languages": list(backend.SUPPORTED_LANGUAGES.keys()),
        "platforms": backend.get_all_platforms(),
        "categories": backend.get_categories(),
        "tags": backend.get_all_tags(),
        "concepts": backend.BUILTIN_CONCEPTS,
        "data_structures": backend.BUILTIN_DATA_STRUCTURES,
    }


def handle_save_custom_platform(args: dict) -> dict:
    """Save a new custom platform."""
    name = args.get("name", "")
    ok, msg = backend.save_custom_platform(name)
    return {"success": ok, "message": msg}


def handle_save_custom_category(args: dict) -> dict:
    """Save a new custom category."""
    name = args.get("name", "")
    ok, msg = backend.save_custom_category(name)
    return {"success": ok, "message": msg}


def handle_save_custom_tag(args: dict) -> dict:
    """Save a new custom tag."""
    name = args.get("name", "")
    ok, msg = backend.save_custom_tag(name)
    return {"success": ok, "message": msg}


def handle_get_category_view(args: dict) -> dict:
    """Get category view data for a specified category."""
    category = args.get("category", "")
    repo_path = args.get("repo_path")
    if not repo_path:
        config, err = backend.load_config()
        if err or not config:
            return {"success": False, "error": err or "No configuration found"}
        repo_path = config.get("repository_path") or config.get("repository")

    return backend.get_category_view(repo_path, category)


def handle_get_problem_details(args: dict) -> dict:
    """Safely fetch problem details and solution code for a problem file."""
    file_path = args.get("file_path") or args.get("rel_path") or ""
    repo_path = args.get("repo_path")
    if not repo_path:
        config, err = backend.load_config()
        if err or not config:
            return {"success": False, "error": err or "No configuration found", "problem": None}
        repo_path = config.get("repository_path") or config.get("repository")

    return backend.get_problem_details(file_path, repo_path)


def handle_search_problems(args: dict) -> dict:
    """Search and filter repository problems across structured metadata."""
    repo_path = args.get("repo_path")
    if not repo_path:
        config, err = backend.load_config()
        if err or not config:
            return {"success": False, "error": err or "No configuration found"}
        repo_path = config.get("repository_path") or config.get("repository")

    return backend.search_problems(
        repo_path=repo_path,
        query=args.get("query", ""),
        category=args.get("category", ""),
        platform=args.get("platform", ""),
        language=args.get("language", ""),
        tags=args.get("tags", ""),
        concepts=args.get("concepts", ""),
        data_structures=args.get("data_structures", ""),
        importance=args.get("importance", ""),
    )


def handle_open_file_with_system(args: dict) -> dict:
    """Open a validated DSA problem file with the native OS Open With dialog."""
    file_path = args.get("file_path") or args.get("rel_path") or ""
    repo_path = args.get("repo_path")
    if not repo_path:
        config, err = backend.load_config()
        if err or not config:
            return {"success": False, "message": err or "No configuration found"}
        repo_path = config.get("repository_path") or config.get("repository")

    ok, msg = backend.open_file_with_system(file_path, repo_path)
    return {"success": ok, "message": msg}


def handle_update_problem_metadata(args: dict) -> dict:
    """
    Safely update editable metadata fields in an existing problem file's header
    while preserving the solution code byte-for-byte.

    Enforces repository boundary checks and ignores non-editable fields
    (title, language, filename, file_path, solution_code).
    """
    repo_path, err = _resolve_repo(args)
    if err:
        return {
            "success": False,
            "message": err.get("error", "No configuration found"),
            "error": err.get("error", "No configuration found"),
        }

    raw_file_path = args.get("file_path") or args.get("rel_path") or ""
    is_valid, val_msg, valid_path = backend.validate_file_for_open(repo_path, raw_file_path)
    if not is_valid or not valid_path:
        return {
            "success": False,
            "message": val_msg,
            "error": val_msg,
        }

    # Check whether file has a readable header before attempting normal edit
    orig_meta = backend.parse_problem_metadata(valid_path)
    if not orig_meta.get("valid_header") and orig_meta.get("error"):
        msg = f"Cannot safely edit metadata for unreadable file: {orig_meta['error']}"
        return {
            "success": False,
            "message": msg,
            "error": msg,
        }

    # Allow ONLY editable metadata fields through
    editable_keys = (
        "platform",
        "category",
        "importance",
        "tags",
        "concepts",
        "data_structures",
        "time_complexity",
        "space_complexity",
        "description",
    )
    updated_fields: dict = {}
    for key in editable_keys:
        if key in args and args[key] is not None:
            updated_fields[key] = args[key]

    # Compute expected destination path in case category relocation occurs
    target_category = str(updated_fields.get("category") or orig_meta.get("category") or "Uncategorized").strip()
    if not target_category:
        target_category = "Uncategorized"

    ok, msg = backend.update_problem_metadata(valid_path, updated_fields, repo_path=repo_path)
    if not ok:
        return {
            "success": False,
            "message": msg,
            "error": msg,
            "file_path": str(valid_path),
            "relocated": False,
        }

    # Resolve resulting path (handles category relocation cleanly)
    resolved_repo = Path(repo_path).resolve()
    cat_map = backend.build_canonical_mapping(backend.get_categories(), [])
    canon_category = backend.canonicalize_value(target_category, cat_map)
    dest_dir = backend.resolve_category_dir(resolved_repo, canon_category)
    dest_file = (dest_dir / valid_path.name).resolve()

    final_path = dest_file if dest_file.exists() else valid_path
    relocated = final_path != valid_path

    try:
        rel_path = str(final_path.relative_to(resolved_repo))
    except Exception:
        rel_path = final_path.name

    details_resp = backend.get_problem_details(final_path, resolved_repo)
    updated_problem = details_resp.get("problem") if details_resp.get("success") else None

    return {
        "success": True,
        "message": msg,
        "error": None,
        "file_path": str(final_path),
        "rel_path": rel_path,
        "relocated": relocated,
        "problem": updated_problem,
    }


# ---------------------------------------------------------------------------
# Repository & Git handlers
# ---------------------------------------------------------------------------

def _resolve_repo(args: dict):
    """Helper: resolve repo_path from args or config. Returns (repo_path, error_dict_or_None)."""
    repo_path = args.get("repo_path")
    if not repo_path:
        config, err = backend.load_config()
        if err or not config:
            return None, {"success": False, "error": err or "No configuration found"}
        repo_path = config.get("repository_path") or config.get("repository")
    if not repo_path:
        return None, {"success": False, "error": "No repository path configured."}
    return repo_path, None


def handle_get_repository_status(args: dict) -> dict:
    """
    Comprehensive repository + Git status: validates the repo, checks Git availability,
    verifies it is a Git repo, returns remotes and short status.
    Read-only — does NOT modify any files.
    """
    repo_path, err = _resolve_repo(args)
    if err:
        return err

    result = {
        "success": False,
        "repo_path": str(repo_path),
        "repo_valid": False,
        "git_available": False,
        "git_version": None,
        "is_git_repo": False,
        "git_root": None,
        "branch": None,
        "remote_name": None,
        "remote_url": None,
        "status_output": "",
        "is_clean": False,
        "error": None,
    }

    # 1. Validate repository path
    is_valid, val_msg = backend.validate_repository(repo_path)
    result["repo_valid"] = is_valid
    if not is_valid:
        result["error"] = val_msg
        return result

    # 2. Check Git availability
    git_ok, git_version = backend.is_git_available()
    result["git_available"] = git_ok
    result["git_version"] = git_version if git_ok else None
    if not git_ok:
        result["error"] = git_version
        return result

    # 3. Check if it is a Git repository
    root_ok, root_msg, git_root = backend.get_git_repo_root(repo_path)
    result["is_git_repo"] = root_ok
    if root_ok and git_root:
        result["git_root"] = str(git_root)

    if not root_ok:
        result["error"] = root_msg
        result["success"] = True  # valid repo, just not a git repo — not a fatal error
        return result

    # 4. Get current branch
    try:
        import subprocess
        br = subprocess.run(
            ["git", "-C", str(git_root), "branch", "--show-current"],
            capture_output=True, text=True, timeout=10,
        )
        if br.returncode == 0:
            result["branch"] = br.stdout.strip() or None
    except Exception:
        pass

    # 5. Get remotes
    rem_ok, _, remotes = backend.get_git_remotes(git_root)
    if rem_ok and remotes:
        # Use first remote (typically 'origin')
        first_name = next(iter(remotes))
        result["remote_name"] = first_name
        result["remote_url"] = remotes[first_name]

    # 6. Get short status
    st_ok, st_msg, st_output = backend.get_git_status(repo_path)
    if st_ok:
        result["status_output"] = st_output
        result["is_clean"] = (st_output.strip() == "")
    else:
        result["error"] = st_msg

    result["success"] = True
    return result


def handle_git_stage_all(args: dict) -> dict:
    """
    Stage ALL currently modified and untracked files using 'git add .'
    against the verified repository root.
    This is an explicit user-initiated action. No auto-staging.
    """
    repo_path, err = _resolve_repo(args)
    if err:
        return err

    root_ok, root_msg, git_root = backend.get_git_repo_root(repo_path)
    if not root_ok or not git_root:
        return {"success": False, "message": root_msg}

    try:
        import subprocess
        result = subprocess.run(
            ["git", "-C", str(git_root), "add", "."],
            capture_output=True, text=True, timeout=30,
        )
        if result.returncode == 0:
            # Refresh status to report staged count
            _, _, st = backend.get_git_status(repo_path)
            staged = sum(1 for l in st.splitlines() if l and l[0] not in (" ", "?"))
            return {"success": True, "message": f"Staged {staged} change(s).", "staged_count": staged}
        err_out = result.stderr.strip() or result.stdout.strip()
        return {"success": False, "message": f"git add failed: {err_out}"}
    except FileNotFoundError:
        return {"success": False, "message": "Git is not installed."}
    except Exception as exc:
        return {"success": False, "message": f"git add failed: {exc}"}


def handle_git_commit_changes(args: dict) -> dict:
    """
    Commit currently staged changes with the user-supplied commit message.
    Requires staged changes; refuses empty or whitespace-only messages.
    """
    repo_path, err = _resolve_repo(args)
    if err:
        return err

    message = (args.get("message") or "").strip()
    if not message:
        return {"success": False, "message": "Commit message is required."}

    ok, msg = backend.git_commit(repo_path, message)
    return {"success": ok, "message": msg}


def handle_git_push_changes(args: dict) -> dict:
    """
    Push committed changes to the configured remote.
    Explicit user action only — never triggered automatically.
    """
    repo_path, err = _resolve_repo(args)
    if err:
        return err

    ok, msg = backend.git_push(repo_path)
    return {"success": ok, "message": msg}


def handle_get_repository_config(args: dict) -> dict:
    """Load repository configuration from project.json and validate current state."""
    config, err = backend.load_config()
    if err or not config:
        return {"success": False, "error": err or "Failed to load configuration", "config": None}

    repo_path = config.get("repository_path") or config.get("repository", "")
    git_cfg = config.get("git", {}) if isinstance(config.get("git"), dict) else {}
    remote_url = git_cfg.get("remote_url", "")
    remote_name = git_cfg.get("remote_name", "origin")

    is_val, val_msg = backend.validate_repository(repo_path) if repo_path else (False, "No repository path configured.")

    return {
        "success": True,
        "repo_path": repo_path,
        "repo_valid": is_val,
        "validation_message": val_msg,
        "remote_url": remote_url,
        "remote_name": remote_name,
        "config": config,
    }


def handle_select_repository_directory(args: dict) -> dict:
    """
    Open native Windows directory picker dialog and validate the selection.
    Returns path, validation result, or cancelled indicator.
    """
    initial_dir = args.get("initial_dir", "")
    try:
        import tkinter as tk
        from tkinter import filedialog
        root = tk.Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        init_path = initial_dir if initial_dir and Path(initial_dir).is_dir() else str(PROJECT_ROOT)
        chosen = filedialog.askdirectory(
            title="Select DSA Repository Directory",
            initialdir=init_path,
        )
        root.destroy()
        if not chosen:
            return {"cancelled": True, "path": None, "valid": False, "message": "Selection cancelled."}

        resolved = str(Path(chosen).resolve())
        is_val, val_msg = backend.validate_repository(resolved)
        return {
            "cancelled": False,
            "path": resolved,
            "valid": is_val,
            "message": val_msg,
        }
    except Exception as exc:
        return {"cancelled": True, "path": None, "valid": False, "message": f"Folder picker error: {exc}"}


def handle_save_repository_config(args: dict) -> dict:
    """
    Save repository path and optional Git remote URL, then verify configuration.
    Performs path validation, persistence to project.json, write-back verification,
    and Git remote verification.
    """
    repo_path = args.get("repo_path")
    if not repo_path or not str(repo_path).strip():
        config, err = backend.load_config()
        if err or not config:
            return {"success": False, "message": "Repository path is required.", "step": "path_validation"}
        repo_path = config.get("repository_path") or config.get("repository", "")

    repo_path_clean = str(repo_path).strip()
    remote_url = args.get("remote_url")
    remote_url_clean = str(remote_url).strip() if remote_url is not None else None

    # 1. Validate the path
    is_val, val_msg = backend.validate_repository(repo_path_clean)
    if not is_val:
        return {
            "success": False,
            "message": val_msg,
            "step": "path_validation",
            "path_valid": False,
            "git_verification": None,
        }

    # 2. Save repository config to project.json
    save_ok, save_msg = backend.save_repository_config(repo_path_clean, remote_url_clean)
    if not save_ok:
        return {
            "success": False,
            "message": save_msg,
            "step": "save",
            "path_valid": True,
            "git_verification": None,
        }

    # 3. Verify Git configuration
    git_verif = backend.verify_git_configuration(repo_path_clean, remote_url_clean)

    # 4. Reload updated configuration
    reloaded_cfg, _ = backend.load_config()
    saved_path = reloaded_cfg.get("repository_path") or reloaded_cfg.get("repository", repo_path_clean)
    saved_remote = (reloaded_cfg.get("git") or {}).get("remote_url", "")

    return {
        "success": True,
        "message": save_msg,
        "repo_path": saved_path,
        "remote_url": saved_remote,
        "path_valid": True,
        "git_verification": git_verif,
        "config": reloaded_cfg,
    }


# ---------------------------------------------------------------------------
# Command dispatch table
# ---------------------------------------------------------------------------

COMMANDS = {
    "ping":                         handle_ping,
    "load_config":                  handle_load_config,
    "validate_repository":          handle_validate_repository,
    "scan_repository":              handle_scan_repository,
    "get_dashboard_stats":          handle_get_dashboard_stats,
    "get_categories":               handle_get_categories,
    "get_all_platforms":            handle_get_all_platforms,
    "get_all_tags":                 handle_get_all_tags,
    "ensure_directories":           handle_ensure_directories,
    "verify_git":                   handle_verify_git,
    "add_problem":                  handle_add_problem,
    "analyze_complexity":           handle_analyze_complexity,
    "get_metadata_options":         handle_get_metadata_options,
    "save_custom_platform":         handle_save_custom_platform,
    "save_custom_category":         handle_save_custom_category,
    "save_custom_tag":              handle_save_custom_tag,
    "get_category_view":            handle_get_category_view,
    "get_problem_details":          handle_get_problem_details,
    "update_problem_metadata":      handle_update_problem_metadata,
    "search_problems":              handle_search_problems,
    "open_file_with_system":        handle_open_file_with_system,
    "get_repository_status":        handle_get_repository_status,
    "git_stage_all":                handle_git_stage_all,
    "git_commit_changes":           handle_git_commit_changes,
    "git_push_changes":             handle_git_push_changes,
    "get_repository_config":        handle_get_repository_config,
    "select_repository_directory":  handle_select_repository_directory,
    "save_repository_config":       handle_save_repository_config,
}


# ---------------------------------------------------------------------------
# Main loop
# ---------------------------------------------------------------------------

def process_request(request: dict) -> dict:
    """Dispatch a single request and return a response dict."""
    req_id = request.get("id", "unknown")
    cmd = request.get("cmd")
    args = request.get("args", {})

    if not cmd:
        return {"id": req_id, "ok": False, "data": None, "error": "Missing 'cmd' field"}

    if cmd == "shutdown":
        return {"id": req_id, "ok": True, "data": {"status": "shutting_down"}, "error": None}

    handler = COMMANDS.get(cmd)
    if not handler:
        return {
            "id": req_id, "ok": False, "data": None,
            "error": f"Unknown command: {cmd}. Available: {list(COMMANDS.keys())}"
        }

    try:
        data = handler(args)
        return {"id": req_id, "ok": True, "data": data, "error": None}
    except Exception as exc:
        log(f"Error handling '{cmd}': {traceback.format_exc()}")
        return {"id": req_id, "ok": False, "data": None, "error": str(exc)}


def main() -> None:
    """Run the bridge server: read JSON lines from stdin, dispatch, respond on stdout."""
    log("Bridge server starting...")
    log(f"Project root: {PROJECT_ROOT}")
    log(f"Python: {sys.executable}")

    # Signal readiness
    send_response({"id": "__init__", "ok": True, "data": {"status": "ready"}, "error": None})

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue

        try:
            request = json.loads(line)
        except json.JSONDecodeError as exc:
            send_response({
                "id": "unknown", "ok": False, "data": None,
                "error": f"Invalid JSON: {exc}"
            })
            continue

        response = process_request(request)
        send_response(response)

        # Check for shutdown
        if request.get("cmd") == "shutdown":
            log("Shutdown requested. Exiting.")
            break

    log("Bridge server exiting.")


if __name__ == "__main__":
    main()

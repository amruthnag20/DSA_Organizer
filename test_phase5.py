"""
test_phase5.py - Automated tests for Phase 5: Repository & Git Dashboard bridge operations.

Tests:
  1. get_repository_status: valid git repo, non-git dir, invalid path, no config
  2. git_stage_all: nothing to stage, file staged, non-git dir
  3. git_commit_changes: empty message, nothing staged, successful commit, non-git dir
  4. git_push_changes: no remote, with bare remote
  5. Bridge-level: commands registered and dispatch correctly
  6. Safety: path validation, argument validation
"""

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

from engine import backend

# ---------------------------------------------------------------------------
# Helpers shared with existing test suites
# ---------------------------------------------------------------------------

def _init_git(d: Path) -> None:
    """Initialize a bare git repo with identity configured."""
    subprocess.run(["git", "init", str(d)], check=True, capture_output=True)
    subprocess.run(["git", "-C", str(d), "config", "user.email", "test@test.com"],
                   check=True, capture_output=True)
    subprocess.run(["git", "-C", str(d), "config", "user.name", "Test User"],
                   check=True, capture_output=True)


def _stage_and_commit(d: Path, filename: str = "a.py", msg: str = "init") -> Path:
    f = d / filename
    f.write_text("x = 1", encoding="utf-8")
    backend.git_add_file(d, f)
    backend.git_commit(d, msg)
    return f


# ==============================================================================
# 1. get_repository_status
# ==============================================================================

class TestGetRepositoryStatus:
    """Tests for the bridge-level handle_get_repository_status via backend functions."""

    def _call(self, repo_path, **kwargs):
        """Call the same logic as handle_get_repository_status directly."""
        from bridge.bridge_server import handle_get_repository_status
        return handle_get_repository_status({"repo_path": str(repo_path), **kwargs})

    def test_valid_git_repo(self, tmp_path):
        """Valid git repository returns success=True, is_git_repo=True."""
        _init_git(tmp_path)
        result = self._call(tmp_path)
        assert result["success"] is True
        assert result["repo_valid"] is True
        assert result["git_available"] is True
        assert result["is_git_repo"] is True
        assert result["git_root"] is not None
        assert result["error"] is None

    def test_branch_reported(self, tmp_path):
        """Branch is returned for a git repo with at least one commit."""
        _init_git(tmp_path)
        _stage_and_commit(tmp_path)
        result = self._call(tmp_path)
        assert result["success"] is True
        assert result["branch"] is not None
        assert isinstance(result["branch"], str)

    def test_clean_working_tree(self, tmp_path):
        """Clean working tree after commit is reported correctly."""
        _init_git(tmp_path)
        _stage_and_commit(tmp_path)
        result = self._call(tmp_path)
        assert result["is_clean"] is True
        assert result["status_output"] == ""

    def test_dirty_working_tree(self, tmp_path):
        """Untracked file marks working tree as dirty."""
        _init_git(tmp_path)
        _stage_and_commit(tmp_path)
        (tmp_path / "new.py").write_text("y = 2", encoding="utf-8")
        result = self._call(tmp_path)
        assert result["success"] is True
        assert result["is_clean"] is False
        assert "new.py" in result["status_output"]

    def test_non_git_directory(self, tmp_path):
        """Non-git directory: success=True, is_git_repo=False, clear error."""
        result = self._call(tmp_path)
        assert result["success"] is True
        assert result["repo_valid"] is True
        assert result["is_git_repo"] is False
        assert result["error"] is not None
        assert "not inside a Git repository" in result["error"].lower() or \
               "git" in result["error"].lower()

    def test_invalid_path(self):
        """Non-existent path fails gracefully."""
        from bridge.bridge_server import handle_get_repository_status
        result = handle_get_repository_status({"repo_path": "/no/such/path/xyz123"})
        assert result["success"] is False
        assert result["repo_valid"] is False

    def test_remote_reported(self, tmp_path):
        """Remote URL is included when a remote is configured."""
        _init_git(tmp_path)
        backend.set_git_remote(tmp_path, "https://github.com/test/dsa.git", "origin")
        result = self._call(tmp_path)
        assert result["success"] is True
        assert result["remote_url"] == "https://github.com/test/dsa.git"
        assert result["remote_name"] == "origin"

    def test_no_remote(self, tmp_path):
        """Repository with no remote: remote_name and remote_url are None."""
        _init_git(tmp_path)
        result = self._call(tmp_path)
        assert result["success"] is True
        assert result["remote_url"] is None
        assert result["remote_name"] is None

    def test_read_only_does_not_modify_files(self, tmp_path):
        """Calling get_repository_status does NOT create or modify any files."""
        _init_git(tmp_path)
        _stage_and_commit(tmp_path)
        before = {f.name for f in tmp_path.iterdir() if not f.name.startswith(".")}
        self._call(tmp_path)
        after = {f.name for f in tmp_path.iterdir() if not f.name.startswith(".")}
        assert before == after


# ==============================================================================
# 2. git_stage_all
# ==============================================================================

class TestGitStageAll:

    def _call(self, repo_path):
        from bridge.bridge_server import handle_git_stage_all
        return handle_git_stage_all({"repo_path": str(repo_path)})

    def test_stages_untracked_file(self, tmp_path):
        """Untracked file is staged by git_stage_all."""
        _init_git(tmp_path)
        (tmp_path / "sol.py").write_text("x", encoding="utf-8")
        result = self._call(tmp_path)
        assert result["success"] is True
        # Verify actually staged via git status
        _, _, st = backend.get_git_status(tmp_path)
        assert "sol.py" in st
        # The staged code is in index (first column not space or ?)
        assert any(line and line[0] not in (" ", "?") for line in st.splitlines())

    def test_stages_modified_file(self, tmp_path):
        """Modified tracked file is staged."""
        _init_git(tmp_path)
        f = _stage_and_commit(tmp_path)
        f.write_text("x = 2", encoding="utf-8")
        result = self._call(tmp_path)
        assert result["success"] is True

    def test_nothing_to_stage_clean_repo(self, tmp_path):
        """Stage all on clean repo is successful (git add . on nothing is not an error)."""
        _init_git(tmp_path)
        _stage_and_commit(tmp_path)
        result = self._call(tmp_path)
        # git add . on a clean repo is not an error
        assert result["success"] is True

    def test_non_git_directory_fails(self, tmp_path):
        """Stage all on non-git directory returns success=False."""
        result = self._call(tmp_path)
        assert result["success"] is False
        assert "message" in result


# ==============================================================================
# 3. git_commit_changes
# ==============================================================================

class TestGitCommitChanges:

    def _call(self, repo_path, message):
        from bridge.bridge_server import handle_git_commit_changes
        return handle_git_commit_changes({"repo_path": str(repo_path), "message": message})

    def test_empty_message_rejected(self, tmp_path):
        """Empty commit message is rejected before calling backend."""
        _init_git(tmp_path)
        result = self._call(tmp_path, "")
        assert result["success"] is False
        assert "required" in result["message"].lower()

    def test_whitespace_message_rejected(self, tmp_path):
        """Whitespace-only commit message is rejected."""
        _init_git(tmp_path)
        result = self._call(tmp_path, "   ")
        assert result["success"] is False
        assert "required" in result["message"].lower()

    def test_nothing_staged_fails(self, tmp_path):
        """Commit with nothing staged returns success=False."""
        _init_git(tmp_path)
        result = self._call(tmp_path, "Add solution")
        assert result["success"] is False
        assert "staged" in result["message"].lower() or "nothing" in result["message"].lower()

    def test_successful_commit(self, tmp_path):
        """Staged file + valid message produces a successful commit."""
        _init_git(tmp_path)
        f = tmp_path / "sol.py"
        f.write_text("x = 1", encoding="utf-8")
        backend.git_add_file(tmp_path, f)
        result = self._call(tmp_path, "Add TwoSum solution")
        assert result["success"] is True
        assert "commit successful" in result["message"].lower() or "commit" in result["message"].lower()

    def test_commit_message_in_log(self, tmp_path):
        """Commit message appears in git log after commit."""
        _init_git(tmp_path)
        f = tmp_path / "sol.py"
        f.write_text("x = 1", encoding="utf-8")
        backend.git_add_file(tmp_path, f)
        self._call(tmp_path, "MyUniqueCommit-XYZ")
        log = subprocess.run(
            ["git", "log", "--oneline", "-1"],
            cwd=str(tmp_path), capture_output=True, text=True
        )
        assert "MyUniqueCommit-XYZ" in log.stdout

    def test_non_git_directory_fails(self, tmp_path):
        """Commit on non-git directory returns success=False."""
        result = self._call(tmp_path, "Test")
        assert result["success"] is False


# ==============================================================================
# 4. git_push_changes
# ==============================================================================

class TestGitPushChanges:

    def _call(self, repo_path):
        from bridge.bridge_server import handle_git_push_changes
        return handle_git_push_changes({"repo_path": str(repo_path)})

    def test_no_remote_fails(self, tmp_path):
        """Push with no remote configured fails with clear message."""
        _init_git(tmp_path)
        _stage_and_commit(tmp_path)
        result = self._call(tmp_path)
        assert result["success"] is False
        assert "remote" in result["message"].lower()

    def test_push_to_bare_remote(self, tmp_path, tmp_path_factory):
        """Push to a local bare repository succeeds."""
        bare = tmp_path_factory.mktemp("bare")
        subprocess.run(["git", "init", "--bare", str(bare)], check=True, capture_output=True)
        _init_git(tmp_path)
        _stage_and_commit(tmp_path)
        subprocess.run(
            ["git", "remote", "add", "origin", str(bare)],
            cwd=str(tmp_path), check=True, capture_output=True
        )
        # Set upstream
        br = subprocess.run(
            ["git", "branch", "--show-current"],
            cwd=str(tmp_path), capture_output=True, text=True
        )
        branch = br.stdout.strip() or "master"
        subprocess.run(
            ["git", "push", "--set-upstream", "origin", branch],
            cwd=str(tmp_path), capture_output=True
        )
        result = self._call(tmp_path)
        assert result["success"] is True

    def test_non_git_directory_fails(self, tmp_path):
        """Push on non-git directory returns success=False."""
        result = self._call(tmp_path)
        assert result["success"] is False


# ==============================================================================
# 5. Bridge command registration
# ==============================================================================

class TestBridgeCommandRegistration:
    """Verify the new commands are registered in the dispatch table."""

    def test_get_repository_status_registered(self):
        from bridge.bridge_server import COMMANDS
        assert "get_repository_status" in COMMANDS

    def test_git_stage_all_registered(self):
        from bridge.bridge_server import COMMANDS
        assert "git_stage_all" in COMMANDS

    def test_git_commit_changes_registered(self):
        from bridge.bridge_server import COMMANDS
        assert "git_commit_changes" in COMMANDS

    def test_git_push_changes_registered(self):
        from bridge.bridge_server import COMMANDS
        assert "git_push_changes" in COMMANDS

    def test_existing_commands_still_registered(self):
        """Pre-existing commands must not have been removed."""
        from bridge.bridge_server import COMMANDS
        for cmd in ["ping", "scan_repository", "get_dashboard_stats",
                    "search_problems", "get_problem_details"]:
            assert cmd in COMMANDS, f"Command '{cmd}' was accidentally removed."


# ==============================================================================
# 6. Argument validation and safety
# ==============================================================================

class TestArgumentValidationAndSafety:

    def test_stage_all_missing_repo_path_uses_config(self):
        """git_stage_all with no repo_path argument falls back to config."""
        from bridge.bridge_server import handle_git_stage_all
        # No repo_path — it will use project.json config; should not crash.
        result = handle_git_stage_all({})
        assert "success" in result
        assert "message" in result or "error" in result

    def test_commit_missing_repo_path_uses_config(self):
        """git_commit_changes with no repo_path falls back to config."""
        from bridge.bridge_server import handle_git_commit_changes
        result = handle_git_commit_changes({"message": "test"})
        assert "success" in result

    def test_push_missing_repo_path_uses_config(self):
        """git_push_changes with no repo_path falls back to config."""
        from bridge.bridge_server import handle_git_push_changes
        result = handle_git_push_changes({})
        assert "success" in result

    def test_repository_status_result_schema(self, tmp_path):
        """get_repository_status always returns all expected keys."""
        from bridge.bridge_server import handle_get_repository_status
        result = handle_get_repository_status({"repo_path": str(tmp_path)})
        required_keys = {
            "success", "repo_path", "repo_valid", "git_available",
            "is_git_repo", "status_output", "is_clean"
        }
        for key in required_keys:
            assert key in result, f"Missing key '{key}' in result"

    def test_stage_all_result_schema(self, tmp_path):
        """git_stage_all always returns success and message keys."""
        _init_git(tmp_path)
        from bridge.bridge_server import handle_git_stage_all
        result = handle_git_stage_all({"repo_path": str(tmp_path)})
        assert "success" in result
        assert "message" in result

    def test_commit_result_schema(self, tmp_path):
        """git_commit_changes always returns success and message keys."""
        _init_git(tmp_path)
        from bridge.bridge_server import handle_git_commit_changes
        result = handle_git_commit_changes({"repo_path": str(tmp_path), "message": "test"})
        assert "success" in result
        assert "message" in result

    def test_push_result_schema(self, tmp_path):
        """git_push_changes always returns success and message keys."""
        _init_git(tmp_path)
        from bridge.bridge_server import handle_git_push_changes
        result = handle_git_push_changes({"repo_path": str(tmp_path)})
        assert "success" in result
        assert "message" in result

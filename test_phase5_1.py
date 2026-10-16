"""
test_phase5_1.py - Automated tests for Phase 5.1: Repository Path & Git Remote Configuration Migration.

Tests:
  1. get_repository_config: loads current config, validates path, reports remotes
  2. select_repository_directory: handles selection, cancellation, and validation
  3. save_repository_config:
     - saves valid path to project.json and verifies write-back
     - rejects invalid path and preserves existing config
     - updates Git remote URL in config and in Git repo via set_git_remote
     - handles non-git directories safely with diagnostic warnings
     - does NOT trigger automatic commit, push, or stage
  4. Bridge-level registration & dispatch for Phase 5.1 commands
  5. Regression safety and config isolation
"""

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch

import pytest

from engine import backend
from bridge import bridge_server


# ---------------------------------------------------------------------------
# Test Helpers & Fixtures
# ---------------------------------------------------------------------------

def _init_git(d: Path) -> None:
    """Initialize a git repo with identity configured."""
    subprocess.run(["git", "init", str(d)], check=True, capture_output=True)
    subprocess.run(["git", "-C", str(d), "config", "user.email", "test@test.com"],
                   check=True, capture_output=True)
    subprocess.run(["git", "-C", str(d), "config", "user.name", "Test User"],
                   check=True, capture_output=True)


@pytest.fixture
def isolated_config(tmp_path, monkeypatch):
    """Isolate project.json to a temporary file to avoid altering user workspace."""
    cfg_file = tmp_path / "project.json"
    init_cfg = {
        "repository": str(tmp_path),
        "repository_path": str(tmp_path),
        "default_language": "cpp",
        "platforms": {"custom": ["LeetCode"]},
        "categories": {"custom": ["Arrays"]},
        "tags": {"custom": ["Revision"]},
        "git": {
            "remote_name": "origin",
            "remote_url": "https://github.com/testuser/dsa-test.git"
        }
    }
    cfg_file.write_text(json.dumps(init_cfg, indent=2), encoding="utf-8")
    monkeypatch.setattr(backend, "get_config_path", lambda: cfg_file)
    return cfg_file, init_cfg


# ==============================================================================
# 1. get_repository_config
# ==============================================================================

class TestGetRepositoryConfig:
    """Tests for handle_get_repository_config bridge command."""

    def test_loads_config_correctly(self, isolated_config, tmp_path):
        cfg_file, init_cfg = isolated_config
        resp = bridge_server.handle_get_repository_config({})
        assert resp["success"] is True
        assert resp["repo_path"] == str(tmp_path)
        assert resp["remote_url"] == "https://github.com/testuser/dsa-test.git"
        assert resp["remote_name"] == "origin"
        assert resp["repo_valid"] is True

    def test_validates_invalid_configured_path(self, isolated_config, tmp_path):
        cfg_file, _ = isolated_config
        missing_dir = tmp_path / "nonexistent_repo"
        bad_cfg = {
            "repository_path": str(missing_dir),
            "git": {"remote_url": ""}
        }
        cfg_file.write_text(json.dumps(bad_cfg), encoding="utf-8")

        resp = bridge_server.handle_get_repository_config({})
        assert resp["success"] is True
        assert resp["repo_valid"] is False
        assert "not exist" in resp["validation_message"].lower()


# ==============================================================================
# 2. select_repository_directory
# ==============================================================================

class TestSelectRepositoryDirectory:
    """Tests for handle_select_repository_directory bridge command."""

    def test_cancelled_selection(self):
        with patch("tkinter.filedialog.askdirectory", return_value=""):
            resp = bridge_server.handle_select_repository_directory({})
            assert resp["cancelled"] is True
            assert resp["path"] is None
            assert resp["valid"] is False

    def test_valid_directory_selection(self, tmp_path):
        with patch("tkinter.filedialog.askdirectory", return_value=str(tmp_path)):
            resp = bridge_server.handle_select_repository_directory({"initial_dir": str(tmp_path)})
            assert resp["cancelled"] is False
            assert resp["path"] == str(tmp_path.resolve())
            assert resp["valid"] is True
            assert "repository found" in resp["message"].lower()

    def test_nonexistent_directory_selection(self, tmp_path):
        nonexistent = tmp_path / "does_not_exist"
        with patch("tkinter.filedialog.askdirectory", return_value=str(nonexistent)):
            resp = bridge_server.handle_select_repository_directory({})
            assert resp["cancelled"] is False
            assert resp["valid"] is False
            assert "not exist" in resp["message"].lower()


# ==============================================================================
# 3. save_repository_config & Save & Verify Workflow
# ==============================================================================

class TestSaveRepositoryConfig:
    """Tests for handle_save_repository_config and Save & Verify semantics."""

    def test_save_valid_repository_path(self, isolated_config, tmp_path_factory):
        new_repo = tmp_path_factory.mktemp("new_dsa_repo")
        resp = bridge_server.handle_save_repository_config({
            "repo_path": str(new_repo),
            "remote_url": "https://github.com/newuser/dsa-repo.git",
        })

        assert resp["success"] is True
        assert resp["path_valid"] is True
        assert resp["repo_path"] == str(new_repo.resolve())
        assert resp["remote_url"] == "https://github.com/newuser/dsa-repo.git"

        # Verify physical persistence in isolated project.json
        cfg_file, _ = isolated_config
        with open(cfg_file, "r", encoding="utf-8") as f:
            persisted = json.load(f)
        assert persisted["repository_path"] == str(new_repo.resolve())
        assert persisted["git"]["remote_url"] == "https://github.com/newuser/dsa-repo.git"

    def test_failed_path_validation_does_not_overwrite_config(self, isolated_config, tmp_path):
        cfg_file, init_cfg = isolated_config
        invalid_path = tmp_path / "does_not_exist_dir"

        resp = bridge_server.handle_save_repository_config({
            "repo_path": str(invalid_path),
            "remote_url": "https://github.com/malicious/overwrite.git",
        })

        assert resp["success"] is False
        assert resp["step"] == "path_validation"
        assert "not exist" in resp["message"].lower()

        # Confirm initial config was NOT modified
        with open(cfg_file, "r", encoding="utf-8") as f:
            current = json.load(f)
        assert current["repository_path"] == init_cfg["repository_path"]
        assert current["git"]["remote_url"] == init_cfg["git"]["remote_url"]

    def test_save_in_git_repository_updates_git_remote(self, isolated_config, tmp_path_factory):
        git_repo = tmp_path_factory.mktemp("git_repo")
        _init_git(git_repo)

        new_remote = "https://github.com/activeuser/practicedsa.git"
        resp = bridge_server.handle_save_repository_config({
            "repo_path": str(git_repo),
            "remote_url": new_remote,
        })

        assert resp["success"] is True
        verif = resp["git_verification"]
        assert verif is not None
        assert verif["success"] is True
        assert verif["is_repo"] is True
        assert verif["remote_url"] == new_remote

        # Check git remote command directly on disk
        ok, _, remotes = backend.get_git_remotes(git_repo)
        assert ok is True
        assert remotes.get("origin") == new_remote

    def test_non_git_directory_saves_path_with_diagnostic_notice(self, isolated_config, tmp_path_factory):
        plain_dir = tmp_path_factory.mktemp("plain_dir")
        resp = bridge_server.handle_save_repository_config({
            "repo_path": str(plain_dir),
            "remote_url": "https://github.com/user/any.git",
        })

        assert resp["success"] is True
        assert resp["path_valid"] is True
        verif = resp["git_verification"]
        assert verif is not None
        assert verif["is_repo"] is False
        assert "not inside a git repository" in verif["message"].lower()

    def test_no_git_operations_triggered_automatically(self, isolated_config, tmp_path_factory):
        """Saving config must not stage, commit, or push files."""
        git_repo = tmp_path_factory.mktemp("git_repo_clean")
        _init_git(git_repo)

        # Create an untracked file
        untracked = git_repo / "untracked.py"
        untracked.write_text("print('hello')", encoding="utf-8")

        resp = bridge_server.handle_save_repository_config({
            "repo_path": str(git_repo),
            "remote_url": "https://github.com/test/repo.git",
        })

        assert resp["success"] is True

        # Check git status: file must remain untracked
        _, _, st = backend.get_git_status(git_repo)
        assert "??" in st
        assert "untracked.py" in st

    def test_clear_remote_url(self, isolated_config, tmp_path):
        resp = bridge_server.handle_save_repository_config({
            "repo_path": str(tmp_path),
            "remote_url": "",
        })
        assert resp["success"] is True
        assert resp["remote_url"] == ""


# ==============================================================================
# 4. Bridge Command Registration
# ==============================================================================

class TestBridgeCommandRegistrationPhase51:
    """Verify that Phase 5.1 commands are registered and callable."""

    def test_get_repository_config_registered(self):
        assert "get_repository_config" in bridge_server.COMMANDS

    def test_select_repository_directory_registered(self):
        assert "select_repository_directory" in bridge_server.COMMANDS

    def test_save_repository_config_registered(self):
        assert "save_repository_config" in bridge_server.COMMANDS

    def test_existing_phase5_commands_retained(self):
        for cmd in ["get_repository_status", "git_stage_all", "git_commit_changes", "git_push_changes"]:
            assert cmd in bridge_server.COMMANDS

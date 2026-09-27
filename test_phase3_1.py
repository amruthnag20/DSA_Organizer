"""
test_phase3_1.py - Comprehensive test suite for Phase 3.1:
Home Dashboard Interaction & Action Repair.

Verifies:
1. Rescan:
   - Bridge command execution for valid and invalid repositories.
   - Accurate recognition of total problem counts.
   - Repeated rescanning idempotency.
   - Strict read-only guarantee (no filesystem mutation during scan).
2. Category Interaction:
   - Bridge command execution for category-focused view.
   - Accurate filtering strictly by authoritative Primary Category.
   - Canonical normalization (case and whitespace insensitivity).
   - Clean handling of empty categories.
   - Strict read-only guarantee.
3. Problem Detail:
   - Bridge command execution for safe problem details.
   - Complete metadata and read-only solution code extraction.
   - Rejection of nonexistent files.
   - Rejection of paths outside repository (path traversal security guard).
   - Rejection of unsupported file extensions.
   - Strict read-only guarantee.
"""

from pathlib import Path
import pytest
from engine import backend
from test_bridge import BridgeProcess


@pytest.fixture
def temp_repo(tmp_path):
    """Create a temporary repository directory."""
    repo_dir = tmp_path / "TestDSA"
    repo_dir.mkdir()
    return repo_dir


def create_sample_file(
    repo_dir: Path,
    rel_path: str,
    title: str = "Sample Problem",
    platform: str = "LeetCode",
    language: str = "C++",
    category: str = "Math",
    added_date: str = "2026-09-26",
    tags: str = "Math, Geometry",
    concepts: str = "Number Theory",
    data_structures: str = "Array",
    importance: str = "5",
    time_complexity: str = "O(1)",
    space_complexity: str = "O(1)",
    description: str = "Sample problem description.",
    code: str = "// Solution code\nint main() { return 0; }",
) -> Path:
    target = repo_dir / rel_path
    target.parent.mkdir(parents=True, exist_ok=True)
    content = backend.generate_problem_content(
        title=title,
        platform=platform,
        language=language,
        category=category,
        description=description,
        solution_code=code,
        created_date=added_date,
        concepts=concepts,
        data_structures=data_structures,
        time_complexity=time_complexity,
        space_complexity=space_complexity,
        tags=tags,
        importance=importance,
    )
    target.write_text(content, encoding="utf-8")
    return target


# ==============================================================================
# 1. RESCAN TESTS
# ==============================================================================

class TestRescanInteraction:
    """Tests for Rescan operation and bridge command."""

    def test_rescan_bridge_command_valid_repo(self, temp_repo):
        create_sample_file(temp_repo, "Math/P1.cpp", title="Math Problem 1", category="Math")
        create_sample_file(temp_repo, "Arrays/P2.cpp", title="Array Problem 2", category="Arrays")

        with BridgeProcess() as bridge:
            resp = bridge.send("scan_repository", {"repo_path": str(temp_repo)})
            assert resp["ok"] is True
            data = resp["data"]
            assert data["success"] is True
            assert data["total_problems"] == 2
            assert len(data["problems"]) == 2

    def test_rescan_bridge_command_invalid_repo(self, tmp_path):
        bad_repo = tmp_path / "NonexistentFolder"
        with BridgeProcess() as bridge:
            resp = bridge.send("scan_repository", {"repo_path": str(bad_repo)})
            assert resp["ok"] is True
            data = resp["data"]
            assert data["success"] is False
            assert "error" in data
            assert data["total_problems"] == 0

    def test_rescan_actual_problem_count(self, temp_repo):
        for i in range(5):
            create_sample_file(temp_repo, f"Math/Problem_{i}.cpp", title=f"Problem {i}")

        res = backend.scan_repository(temp_repo)
        assert res["success"] is True
        assert res["total_problems"] == 5

    def test_rescan_repeated_idempotent(self, temp_repo):
        create_sample_file(temp_repo, "Math/A.cpp", title="Problem A")
        create_sample_file(temp_repo, "Arrays/B.cpp", title="Problem B")

        res1 = backend.scan_repository(temp_repo)
        res2 = backend.scan_repository(temp_repo)

        assert res1["total_problems"] == res2["total_problems"] == 2
        assert [p["title"] for p in res1["problems"]] == [p["title"] for p in res2["problems"]]

    def test_rescan_no_filesystem_mutation(self, temp_repo):
        file_path = create_sample_file(temp_repo, "Math/Fixed.cpp", title="Fixed Problem")
        mtime_before = file_path.stat().st_mtime_ns
        content_before = file_path.read_text(encoding="utf-8")

        backend.scan_repository(temp_repo)

        mtime_after = file_path.stat().st_mtime_ns
        content_after = file_path.read_text(encoding="utf-8")
        assert mtime_before == mtime_after
        assert content_before == content_after


# ==============================================================================
# 2. CATEGORY INTERACTION TESTS
# ==============================================================================

class TestCategoryInteraction:
    """Tests for Category-focused view and category normalization."""

    def test_category_view_bridge_command(self, temp_repo):
        create_sample_file(temp_repo, "Math/M1.cpp", title="Math 1", category="Math", platform="LeetCode", language="C++")
        create_sample_file(temp_repo, "Math/M2.cpp", title="Math 2", category="Math", platform="Codeforces", language="C++")
        create_sample_file(temp_repo, "Arrays/A1.cpp", title="Array 1", category="Arrays", platform="LeetCode", language="Java")

        with BridgeProcess() as bridge:
            resp = bridge.send("get_category_view", {"repo_path": str(temp_repo), "category": "Math"})
            assert resp["ok"] is True
            data = resp["data"]
            assert data["success"] is True
            assert data["category"] == "Math"
            assert data["problem_count"] == 2
            assert data["platform_counts"] == {"LeetCode": 1, "Codeforces": 1}
            assert data["language_counts"] == {"C++": 2}
            assert len(data["problems"]) == 2

    def test_category_normalization_case_and_whitespace(self, temp_repo):
        create_sample_file(temp_repo, "Math/M1.cpp", title="Math 1", category="Math")

        with BridgeProcess() as bridge:
            # lowercase
            resp_lower = bridge.send("get_category_view", {"repo_path": str(temp_repo), "category": "math"})
            assert resp_lower["data"]["category"] == "Math"
            assert resp_lower["data"]["problem_count"] == 1

            # uppercase with whitespace
            resp_upper = bridge.send("get_category_view", {"repo_path": str(temp_repo), "category": "  MATH  "})
            assert resp_upper["data"]["category"] == "Math"
            assert resp_upper["data"]["problem_count"] == 1

    def test_category_view_empty_category(self, temp_repo):
        create_sample_file(temp_repo, "Math/M1.cpp", title="Math 1", category="Math")

        with BridgeProcess() as bridge:
            resp = bridge.send("get_category_view", {"repo_path": str(temp_repo), "category": "Graphs"})
            assert resp["ok"] is True
            data = resp["data"]
            assert data["success"] is True
            assert data["problem_count"] == 0
            assert data["problems"] == []
            assert data["platform_counts"] == {}
            assert data["language_counts"] == {}

    def test_category_view_no_source_mutation(self, temp_repo):
        f = create_sample_file(temp_repo, "Math/Sample.cpp", title="Sample")
        mtime_before = f.stat().st_mtime_ns

        with BridgeProcess() as bridge:
            bridge.send("get_category_view", {"repo_path": str(temp_repo), "category": "Math"})

        assert f.stat().st_mtime_ns == mtime_before


# ==============================================================================
# 3. RECENT PROBLEM & PROBLEM DETAIL TESTS
# ==============================================================================

class TestProblemDetailInteraction:
    """Tests for safe read-only Problem Detail retrieval and security validation."""

    def test_get_problem_details_bridge_command(self, temp_repo):
        f = create_sample_file(
            temp_repo,
            "Math/TwoSum.cpp",
            title="Two Sum",
            platform="LeetCode",
            language="C++",
            category="Math",
            added_date="2026-09-27",
            tags="Interview, Tricky",
            concepts="Hash Table",
            data_structures="Array, Map",
            importance="4",
            time_complexity="O(n)",
            space_complexity="O(n)",
            description="Find indices of two numbers that add up to target.",
            code="int main() {\n    // solution\n    return 0;\n}",
        )

        with BridgeProcess() as bridge:
            resp = bridge.send("get_problem_details", {
                "file_path": str(f),
                "repo_path": str(temp_repo),
            })
            assert resp["ok"] is True
            data = resp["data"]
            assert data["success"] is True
            p = data["problem"]
            assert p["title"] == "Two Sum"
            assert p["platform"] == "LeetCode"
            assert p["language"] == "C++"
            assert p["category"] == "Math"
            assert p["importance"] == "4"
            assert p["time_complexity"] == "O(n)"
            assert p["space_complexity"] == "O(n)"
            assert p["concepts"] == "Hash Table"
            assert p["data_structures"] == "Array, Map"
            assert "Tricky" in p["tags"]
            assert "Find indices" in p["description"]
            assert "return 0;" in p["solution_code"]

    def test_get_problem_details_relative_path(self, temp_repo):
        create_sample_file(temp_repo, "Math/RelPath.cpp", title="Relative Path Problem")

        with BridgeProcess() as bridge:
            resp = bridge.send("get_problem_details", {
                "file_path": "Math/RelPath.cpp",
                "repo_path": str(temp_repo),
            })
            assert resp["ok"] is True
            assert resp["data"]["success"] is True
            assert resp["data"]["problem"]["title"] == "Relative Path Problem"

    def test_get_problem_details_missing_file(self, temp_repo):
        with BridgeProcess() as bridge:
            resp = bridge.send("get_problem_details", {
                "file_path": "Math/Nonexistent.cpp",
                "repo_path": str(temp_repo),
            })
            assert resp["ok"] is True
            data = resp["data"]
            assert data["success"] is False
            assert "no longer exists" in data["error"].lower()
            assert data["problem"] is None

    def test_get_problem_details_outside_repository_rejected(self, temp_repo, tmp_path):
        outside_file = tmp_path / "Secret.cpp"
        outside_file.write_text("int main() {}", encoding="utf-8")

        with BridgeProcess() as bridge:
            resp = bridge.send("get_problem_details", {
                "file_path": str(outside_file),
                "repo_path": str(temp_repo),
            })
            assert resp["ok"] is True
            data = resp["data"]
            assert data["success"] is False
            assert "outside the configured repository" in data["error"].lower()
            assert data["problem"] is None

    def test_get_problem_details_unsupported_extension_rejected(self, temp_repo):
        bad_file = temp_repo / "Math" / "hack.exe"
        bad_file.parent.mkdir(parents=True, exist_ok=True)
        bad_file.write_text("binary content", encoding="utf-8")

        with BridgeProcess() as bridge:
            resp = bridge.send("get_problem_details", {
                "file_path": str(bad_file),
                "repo_path": str(temp_repo),
            })
            assert resp["ok"] is True
            data = resp["data"]
            assert data["success"] is False
            assert "unsupported file extension" in data["error"].lower()
            assert data["problem"] is None

    def test_get_problem_details_read_only_no_mutation(self, temp_repo):
        f = create_sample_file(temp_repo, "Math/ReadOnly.cpp", title="Read Only")
        mtime_before = f.stat().st_mtime_ns
        content_before = f.read_text(encoding="utf-8")

        with BridgeProcess() as bridge:
            bridge.send("get_problem_details", {
                "file_path": str(f),
                "repo_path": str(temp_repo),
            })

        assert f.stat().st_mtime_ns == mtime_before
        assert f.read_text(encoding="utf-8") == content_before

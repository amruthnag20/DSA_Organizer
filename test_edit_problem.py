"""Regression tests for editable problem metadata via bridge_server and backend."""

from pathlib import Path
import pytest

from bridge import bridge_server
from engine import backend


CPP_COMPLETE = """/*
==================================================
Problem: Two Sum
Platform: LeetCode
Language: C++

Primary Category: Arrays
Concepts / Techniques: Hashing, Two Pointers
Data Structures: Array, HashMap
Tags: Interview
Importance: 4

Time Complexity: O(n)
Space Complexity: O(n)

Added: 2026-01-10

Problem Description:
Find two indices whose values sum to target.
==================================================
*/

#include <vector>
using namespace std;

vector<int> twoSum(vector<int>& nums, int target) {
    // exact user comment preserved
    return {};
}
"""

CPP_INCOMPLETE = """/*
==================================================
Problem: Binary Search
Platform: LeetCode
Language: C++

Primary Category: Searching
==================================================
*/

int search(int* a, int n, int target) {
    int l = 0, r = n - 1;
    return -1;
}
"""

PY_COMPLETE = '''"""
==================================================
Problem: Valid Parentheses
Platform: LeetCode
Language: Python

Primary Category: Stacks
Concepts / Techniques: Stack
Data Structures: Stack
Tags: Interview
Importance: 3

Time Complexity: O(n)
Space Complexity: O(n)

Added: 2026-01-11

Problem Description:
Check bracket balance.
==================================================
"""

def is_valid(s: str) -> bool:
    stack = []
    return len(stack) == 0
'''


@pytest.fixture
def temp_repo(tmp_path: Path) -> Path:
    (tmp_path / "Arrays").mkdir()
    (tmp_path / "Searching").mkdir()
    (tmp_path / "Stacks").mkdir()
    return tmp_path


def _call(cmd: str, args: dict) -> dict:
    return bridge_server.process_request({"id": "t-1", "cmd": cmd, "args": args})


def test_edit_complete_problem_preserves_solution_and_ignores_readonly_fields(temp_repo: Path):
    f = temp_repo / "Arrays" / "two_sum.cpp"
    f.write_text(CPP_COMPLETE, encoding="utf-8")
    orig_solution = backend.parse_problem_metadata(f)["solution_code"]

    resp = _call(
        "update_problem_metadata",
        {
            "file_path": str(f),
            "repo_path": str(temp_repo),
            # Attempt to spoof non-editable fields (must be ignored)
            "title": "Hacked Title",
            "language": "Python",
            "solution_code": "evil()",
            # Editable updates
            "platform": "Codeforces",
            "importance": 5,
            "tags": "Revision, Must-Do, revision",
            "concepts": "Hash Table, Prefix Sum",
            "data_structures": "HashMap",
            "time_complexity": "O(n log n)",
            "space_complexity": "O(1)",
            "description": "Updated description text.",
        },
    )

    assert resp["ok"] is True
    data = resp["data"]
    assert data["success"] is True
    assert data["relocated"] is False
    assert Path(data["file_path"]) == f.resolve()

    meta = backend.parse_problem_metadata(f)
    assert meta["title"] == "Two Sum"  # preserved
    assert meta["language"] == "C++"  # preserved
    assert meta["platform"] == "Codeforces"
    assert str(meta["importance"]) == "5"
    assert meta["time_complexity"] == "O(n log n)"
    assert meta["space_complexity"] == "O(1)"
    assert meta["description"] == "Updated description text."
    assert meta["solution_code"] == orig_solution  # byte-for-byte unchanged
    assert "Must-Do" in meta["tags"]
    assert meta["tags"].lower().count("revision") == 1  # deduplicated


def test_fill_missing_metadata_turns_incomplete_into_complete_on_rescan(temp_repo: Path):
    f = temp_repo / "Searching" / "binary_search.cpp"
    f.write_text(CPP_INCOMPLETE, encoding="utf-8")

    before = backend.scan_repository(temp_repo)
    assert before["incomplete_count"] == 1
    assert before["complete_count"] == 0

    orig_solution = backend.parse_problem_metadata(f)["solution_code"]

    resp = _call(
        "update_problem_metadata",
        {
            "file_path": str(f),
            "repo_path": str(temp_repo),
            "importance": 4,
            "concepts": "Binary Search",
            "data_structures": "Array",
            "tags": "Interview",
            "time_complexity": "",
            "space_complexity": "",
            "description": "Standard binary search over sorted array.",
        },
    )
    assert resp["ok"] is True
    assert resp["data"]["success"] is True

    after = backend.scan_repository(temp_repo)
    assert after["incomplete_count"] == 0
    assert after["complete_count"] == 1

    meta = backend.parse_problem_metadata(f)
    assert meta["solution_code"] == orig_solution
    assert meta["time_complexity"]  # auto-estimated without crashing
    assert meta["space_complexity"]


def test_category_change_relocates_file_safely_and_updates_path(temp_repo: Path):
    src = temp_repo / "Arrays" / "two_sum.cpp"
    src.write_text(CPP_COMPLETE, encoding="utf-8")
    orig_solution = backend.parse_problem_metadata(src)["solution_code"]

    resp = _call(
        "update_problem_metadata",
        {
            "file_path": str(src),
            "repo_path": str(temp_repo),
            "category": "Hashing",
        },
    )

    assert resp["ok"] is True
    data = resp["data"]
    assert data["success"] is True
    assert data["relocated"] is True

    dest = Path(data["file_path"])
    assert dest.exists()
    assert dest.parent.name == "Hashing"
    assert not src.exists()
    assert data["problem"]["category"] == "Hashing"
    assert backend.parse_problem_metadata(dest)["solution_code"] == orig_solution


def test_relocation_collision_fails_safely_without_corrupting_either_file(temp_repo: Path):
    src = temp_repo / "Arrays" / "two_sum.cpp"
    src.write_text(CPP_COMPLETE, encoding="utf-8")
    hashing_dir = temp_repo / "Hashing"
    hashing_dir.mkdir()
    existing = hashing_dir / "two_sum.cpp"
    existing.write_text("// existing file content", encoding="utf-8")

    resp = _call(
        "update_problem_metadata",
        {
            "file_path": str(src),
            "repo_path": str(temp_repo),
            "category": "Hashing",
        },
    )

    assert resp["ok"] is True
    assert resp["data"]["success"] is False
    assert "collision" in resp["data"]["message"].lower()
    assert src.exists()
    assert existing.read_text(encoding="utf-8") == "// existing file content"


def test_rejects_file_outside_configured_repository(temp_repo: Path, tmp_path_factory):
    outside_dir = tmp_path_factory.mktemp("outside")
    outside_file = outside_dir / "secret.cpp"
    outside_file.write_text(CPP_COMPLETE, encoding="utf-8")

    resp = _call(
        "update_problem_metadata",
        {
            "file_path": str(outside_file),
            "repo_path": str(temp_repo),
            "platform": "HackerRank",
        },
    )

    assert resp["ok"] is True
    assert resp["data"]["success"] is False
    assert "outside" in resp["data"]["message"].lower()
    assert backend.parse_problem_metadata(outside_file)["platform"] == "LeetCode"


def test_python_file_header_update_preserves_solution_code(temp_repo: Path):
    py_file = temp_repo / "Stacks" / "valid_parens.py"
    py_file.write_text(PY_COMPLETE, encoding="utf-8")
    orig_solution = backend.parse_problem_metadata(py_file)["solution_code"]

    resp = _call(
        "update_problem_metadata",
        {
            "file_path": str(py_file),
            "repo_path": str(temp_repo),
            "tags": "",
            "importance": 5,
        },
    )

    assert resp["ok"] is True
    assert resp["data"]["success"] is True
    meta = backend.parse_problem_metadata(py_file)
    assert meta["tags"] == ""
    assert str(meta["importance"]) == "5"
    assert meta["solution_code"] == orig_solution

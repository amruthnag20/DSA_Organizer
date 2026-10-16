# DSA ORGANIZER — COMPREHENSIVE PROJECT, PRODUCT & UI/UX AUDIT

**Audit Date:** October 2026  
**Document Status:** Complete & Final Reference  
**Auditor:** Antigravity Pair Programming Engine  
**Target Delivery:** Standalone Windows 64-bit Desktop Application (`DSA Organizer.exe`)  
**Active Test Suite:** 294 passed, 0 failed  
**Target Repository:** User-configured local Git repository (`C:\Users\jonna\OneDrive\Documents\DSA`)  
**Workspace Directory:** `c:\Users\jonna\OneDrive\Documents\DSAORGANIZER`

---

## 1. Executive Summary

### 1.1 What DSA Organizer Is
DSA Organizer is a local-first Windows desktop developer utility designed to organize, catalog, inspect, and track Data Structures and Algorithms (DSA) solutions written in C++, Java, and Python. Rather than acting as a competitive coding platform, code editor, or online judge, DSA Organizer is an **orchestrator and intelligence layer over a developer’s personal DSA Git repository**.

Every problem is saved as a real source code file directly on the user's filesystem inside a primary category directory (e.g., `Arrays/two_sum.cpp`, `DynamicProgramming/coin_change.py`). The file itself carries structured, standardized metadata in a comment header at the very top of the source code. The application provides an overview dashboard with practice streaks and heatmaps, deep multi-dimensional search with tag filtering, read-only solution previews, controlled external file launching, repository rescanning with metadata validation, and explicit Git lifecycle operations (stage, commit, push).

### 1.2 Current State of Implementation
The project has successfully migrated from a monolithic legacy Tkinter desktop app (`main.py`, 3,670 LOC) to a modern, decoupled desktop architecture:
- **Frontend:** React 19 + TypeScript + Vite (`frontend/src/`)
- **Desktop Shell:** Tauri 2 (`frontend/src-tauri/`) with native window controls and OS-level file execution
- **Inter-Process Communication:** Asynchronous JSON-RPC protocol over stdin/stdout via a long-lived Python bridge (`bridge/bridge_server.py`)
- **Backend & Complexity Engine:** Canonical Python backend (`engine/backend.py`, 3,650 LOC) and AST/structural static complexity analyzer (`engine/complexity.py`, 489 LOC)
- **Configuration:** Local project descriptor (`project.json`) storing repository paths, custom categories, platforms, and Git remotes.

### 1.3 Key Audit Findings

| Category | Finding | Impact / Severity | Redesign Status |
| :--- | :--- | :--- | :--- |
| **Functional** | Home Dashboard, Category Detail View, Read-Only Solution Modal, Add Problem, and Search with multi-dimensional filtering are fully functional and test-verified. | Low risk; high baseline stability. | **Preserve** |
| **Functional Gap** | `RescanModal.tsx` exists as a full-featured dialog for reviewing incomplete metadata and category mismatches, but is currently bypassed in `Home.tsx` (which executes a silent background scan). | Medium severity. User cannot interactively review scanner warnings. | **Must address in UX** |
| **Functional Gap** | Metadata Repair (`update_problem_metadata`, `relocate_problem_file`) and Metadata Duplicates Normalization (`detect_metadata_duplicates`, `normalize_repository_metadata`) are fully implemented and tested in the backend, but lack a React UI. | High value feature currently restricted to legacy Tkinter code. | **Plan UI entry point** |
| **Functional Gap** | Git integration supports `status`, `stage-all`, `commit`, and `push`. It deliberately does not support `pull`, `branch`, or merge conflict resolution. | Expected scope boundary; not a bug. | **Preserve explicit model** |
| **UX / Workflow** | In-app problem preview is strictly read-only. File opening uses native Windows "Open With" dialog (`rundll32.exe`), keeping the app editor-agnostic. | Excellent design choice; respects developer editor preferences. | **Mandatory to preserve** |
| **Visual Design** | Current UI uses a dark, GitHub-inspired palette (`#0D1117`, `#161B22`, `#30363D`, `#58A6FF`). Spacing and typography are functional but utilitarian and developer-tool dense. | Suitable for redesign exploration; lacks visual distinctiveness. | **Open for redesign** |
| **Packaging** | Packaged production distribution requires embedding a standalone Python runtime/sidecar so end-users do not need Python or Node.js installed. | Future packaging milestone; documented in `PACKAGING_REQUIREMENTS.md`. | **Preserve bridge contract** |

---

## 2. Product Definition

### 2.1 Product Identity
DSA Organizer is a **developer workbench for offline algorithm practice**. It is built on the philosophy that developers should own their code locally in clean, human-readable files that live inside a standard Git repository, rather than having their solutions locked inside proprietary cloud databases (like LeetCode, HackerRank, or Notion).

It solves the following problems:
1. **Repository Disorganization:** Without tooling, a DSA repository quickly devolves into a messy dump of random `.cpp` and `.py` files with inconsistent naming, missing notes, and no record of when problems were solved or how difficult they were.
2. **Loss of Solution Context:** Solutions saved on disk often lack the original problem description, the platform it was solved on, the concepts used (e.g., Two Pointers, Monotonic Stack), and the Big-O time and space complexity.
3. **Friction in Tracking Progress:** Developers have to manually maintain markdown tables or spreadsheets to know their category strengths, recent activity, and practice streaks.
4. **Editor Lock-In:** Unlike heavy IDEs or in-browser editors, DSA Organizer does not force a built-in code editor. Developers write code in their favorite editor (VS Code, Neovim, CLion) while DSA Organizer handles cataloging, metadata enforcement, complexity analysis, and Git syncing.

### 2.2 Intended User
The target user is a software engineer or student actively preparing for technical interviews or practicing competitive programming.

#### User Profile & Workflow:
- **Typical Daily Routine:** Solves 1–3 problems a day across platforms (LeetCode, Codeforces, HackerRank, internal training).
- **Core Frustrations:** 
  - Forgetting how a problem was solved 3 months ago.
  - Not knowing which category (e.g., Dynamic Programming vs Graphs) has been neglected.
  - Tedious file creation, manual Git staging, and boilerplate header writing.
  - Broken search in generic file explorers (which match random variables inside solution code instead of problem titles and tags).
- **Information Needed Fast:** Total solved, weekly momentum, streak status, problems tagged `Revision` or `Important`, and exact time/space complexity.
- **Actions Requiring Minimal Effort:** Adding a new problem file with standardized headers, finding a problem by concept/tag, previewing code without launching an IDE, and one-click commit-and-push.

### 2.3 Core Product Principles (Observed & Verified)
1. **Local-First & Offline:** The file system is the single source of truth. No cloud database, no mandatory user accounts, and no telemetry.
2. **One Problem = One Primary Category Folder:** A problem physically lives in exactly one directory representing its primary algorithmic domain (e.g., `C:\Users\...\DSA\Trees\invert_binary_tree.cpp`).
3. **Structured Source-File Headers:** Metadata (Platform, Title, Language, Category, Date, Importance, Complexity, Concepts, Data Structures, Tags, Description) is serialized directly into the top of the source file as native language comments.
4. **Strict Isolation of Code vs. Metadata in Search:** Searching for a tag or concept matches *only* structured header fields, never incidental strings in the solution code body.
5. **Read-Only In-App Inspection:** Viewing a problem inside DSA Organizer is strictly read-only to prevent accidental edits. Code modifications are deferred to the user's external editor.
6. **Explicit User Control Over Git:** Git operations (stage, commit, push) are never automated or backgrounded; they require explicit button clicks and user-supplied commit messages.
7. **Safe File Operations:** Path traversal protection (`..`), destination collision checks, and extension whitelisting (`.cpp`, `.java`, `.py`) are enforced on every disk operation.

### 2.4 Scope and Boundaries

#### Strictly In Scope:
- Scanning and validating local DSA repositories.
- Parsing and writing structured comment headers across C++, Java, and Python.
- Multi-dimensional metadata filtering (Category, Platform, Language, Tags, Concepts, Data Structures, Importance).
- Offline Big-O time and space complexity estimation.
- Activity heatmaps, weekly counts, and streak tracking based on file metadata.
- Launching external editors via Windows native associations.
- Basic Git status, staging, committing, and pushing.

#### Strictly Out of Scope:
- Cloud syncing, user authentication, or social leaderboards.
- Online code execution, unit testing, or test case evaluation (not a judge).
- In-app text editing or syntax-highlighted code editing (use external IDEs).
- Direct browser-based web deployment (desktop-only delivery).
- Automatic Git conflict resolution, branch creation, or Git pulls.

---

## 3. Final Product Goal & User Journey Classification

The table below audits the complete end-to-end user journey against the current codebase:

| Step | User Action / Flow | Implementation Status | Evidence / Verification Location |
| :---: | :--- | :--- | :--- |
| **1** | Launch desktop application | **Verified** | Tauri 2 shell launches `app.exe`, loads embedded assets, spawns Python bridge. |
| **2** | Connect to & validate configured repository | **Verified** | `validate_repository()` in `engine/backend.py:167`, verified in `test_phase1.py`. |
| **3** | Understand practice activity & streaks | **Verified** | `get_dashboard_stats()` computes 12-week heatmap, weekly/monthly counts, streaks. Tested in `test_home.py`. |
| **4** | Browse existing problems by category | **Verified** | `CategoryDetailView.tsx` with platform/language distributions and problem lists. Tested in `test_topic_view.py`. |
| **5** | Search problems by multi-dimensional metadata | **Verified** | `search_problems()` in `engine/backend.py:3317`, tested in `test_search.py` (29 tests). |
| **6** | Inspect problem & code without external editor | **Verified** | `ProblemDetailModal.tsx` & Search preview panel via `get_problem_details()`. |
| **7** | Open problem explicitly in preferred editor | **Verified** | `open_file_with_system()` via `rundll32 shell32.dll,OpenAs_RunDLL`. Tested in `test_search.py`. |
| **8** | Add a new problem with verified header & file creation | **Verified** | `AddProblemModal.tsx` via `create_problem_file()`. Tested in `test_metadata.py`. |
| **9** | Organize problems via tags, concepts, data structures | **Verified** | Dynamic token filtering, custom tags/categories in `project.json`. |
| **10** | Estimate Big-O complexity offline | **Verified** | `analyze_complexity()` in `engine/complexity.py`. AST & structural analyzers. |
| **11** | Rescan repository and detect incomplete metadata | **Partially Implemented** | Backend scanner and `RescanModal.tsx` exist; however, `Home.tsx` triggers a headless scan rather than opening the modal. |
| **12** | Repair incomplete metadata and relocate files | **Partially Implemented** | Backend functions (`update_problem_metadata`, `relocate_problem_file`) fully verified in `test_phase3_5.py`; React UI dialog not yet connected. |
| **13** | Manage Git lifecycle (status, stage, commit, push) | **Verified** | `Repo.tsx` connected to `get_repository_status`, `git_stage_all`, `git_commit`, `git_push`. Tested in `test_phase5.py`. |
| **14** | Persist configuration across app restarts | **Verified** | `project.json` stores path, custom tags, custom categories, Git remote. Atomic write verified. |

---

## 4. Audit of Screens, Dashboards, and UI Components

```
┌────────────────────────────────────────────────────────────────────────┐
│                          DSA ORGANIZER SHELL                           │
├──────────────┬─────────────────────────────────────────────────────────┤
│ SIDEBAR      │ MAIN VIEWPORT                                           │
│ ⌂ Home       │  ┌───────────────────────────────────────────────────┐  │
│ 🔎 Search    │  │ Active Page: Home / Search / Repository & Git     │  │
│ ⚙ Repo & Git │  │                                                   │  │
│              │  │ Sub-views: CategoryDetailView, RescanModal,       │  │
│ ──────────── │  │ ProblemDetailModal, AddProblemModal               │  │
│ REPOSITORY:  │  └───────────────────────────────────────────────────┘  │
│ [DSA] ●      │                                                         │
└──────────────┴─────────────────────────────────────────────────────────┘
```

### 4.1 Home Dashboard (`frontend/src/pages/Home.tsx`)

#### Elements & Functionality:
1. **Header & Actions:**
   - Title: *"DSA Practice Overview"* with subtitle *"Real repository statistics and recorded activity"*.
   - Primary Button: `+ Add New Problem` (opens `AddProblemModal.tsx`).
   - Secondary Button: `↺ Rescan` (triggers repository scan, shows success banner, and updates counts).
2. **Four Metric Stat Cards:**
   - *Total Problems:* Authoritative count of recognized solution files.
   - *This Week:* Number of problems added Monday through Sunday of current week.
   - *This Month:* Number of problems added in the current calendar month.
   - *Current Streak:* Active consecutive practice days (with subtitle showing All-Time Best streak).
3. **Middle Row (Split View):**
   - *Category Breakdown (`CategoryBreakdown.tsx`):*
     - "Most Practiced" category chips (e.g., Arrays 2). Clicking opens `CategoryDetailView`.
     - "Less Practiced" category chips. Clicking opens `CategoryDetailView`.
     - "All Categories Breakdown" summary table with count pills. Clicking any row opens `CategoryDetailView`.
   - *Recent Problems (`RecentProblems.tsx`):*
     - Table listing the most recent 10 additions with Title, Language badge, Category badge, Platform, and Date.
     - Clicking any row opens the read-only `ProblemDetailModal.tsx`.
4. **Bottom Row (Activity Heatmap, `ActivityHeatmap.tsx`):**
   - 12-week GitHub-style commit grid (84 days, Mon–Sun).
   - 5 color levels (`level-0` empty to `level-4` 4+ problems).
   - Interactive hover text displaying exact date and problem count.
5. **Empty State:**
   - If repository has 0 recognized problems, renders an empty state illustration with "+ Add First Problem" and "↺ Rescan Repository" buttons.

### 4.2 Search Dashboard (`frontend/src/pages/Search.tsx`)

#### Layout:
A 3-column desktop layout: `[Filters Sidebar (260px)]` + `[Results Table (Flex-1)]` + `[Slide-in Preview Panel (420px)]`.

#### Filter Controls:
- **Search Query Input:** 300ms debounced input matching Title, Platform, Concepts, Data Structures, and Tags. Strictly isolated from solution code bodies.
- **Dropdown Filters:** Primary Category, Platform, Programming Language (C++, Java, Python), Importance (1 to 5 stars).
- **Multi-Select Tag Chips:** Dynamically populated list of tags (e.g., `Important`, `Interview`, `Tricky`, `Revision`).
- **Concept Chips & Data Structure Chips:** Dynamically populated from metadata present in the repository.
- **Clear All:** Resets all filter fields with a single click.

#### Results Table:
- Columns: Title (with inline tag pills), Category, Platform, Language badge, Importance stars, Added Date.
- Interactive column header sorting (Title, Category, Platform, Language, Importance, Added Date) with ascending/descending indicators.
- Live result count display: `<matching> / <total> problems`.

#### Preview Panel (Slide-in):
- Shows structured metadata grid: Platform, Category, Language badge, Importance, Date, Big-O Time Complexity, Space Complexity.
- Chip lists for Tags, Concepts, and Data Structures.
- Problem Description text box.
- Read-only solution code block with syntax container.
- **"Open File" Action:** Invokes `open_file_with_system()` which triggers the native Windows file launcher (`rundll32.exe`).

### 4.3 Repository & Git Dashboard (`frontend/src/pages/Repo.tsx`)

#### Elements & Capabilities:
1. **Repository & Git Status Card:**
   - Configured absolute repository path.
   - Validation badge (Valid / Invalid).
   - Git binary availability and version (`git version 2.x`).
   - Repository status (`Git repository` vs `Not a Git repo`).
   - Active Git branch badge (e.g., `main`).
   - Remote URL and remote name (`origin -> https://github.com/...`).
   - Clean/Dirty working tree status badge.
2. **Working Tree Card:**
   - Summary badges: count of `staged`, `modified`, and `untracked` files.
   - Short status table displaying file status flags (`M `, ` M`, `??`, `A `) and relative file paths.
   - Clean state message when working tree has no changes.
3. **Git Operations Panel (Explicit Actions Only):**
   - **Stage All:** Runs `git add -A`. Enabled only when modified or untracked files exist.
   - **Commit:** Expands an inline commit message input box. Requires non-empty user message. Runs `git commit -m "<message>"`.
   - **Push:** Runs `git push <remote> <branch>`. Disabled if no remote is configured or if staging is dirty.
4. **Activity Log:**
   - Scrollable terminal-style console logging timestamps and stdout/stderr results of every Git action.

### 4.4 Add Problem Workflow (`AddProblemModal.tsx`)
- Form fields: Title, Platform (with custom platform text entry if "Other"), Language (C++, Java, Python), Primary Category (with inline creation of custom categories), Problem Description, Solution Code, Concepts/Techniques, Data Structures, Tags, Importance rating (1–5).
- **Complexity Analyzer:** "Preview Complexity" button calls `analyzeComplexity()` and renders estimated Time and Space complexity before saving.
- **Validation:** Enforces non-empty title, prevents path traversal (`..`), requires description and solution code.
- **File Generation:** Calls `add_problem` on bridge. Generates formatted header comments, sanitizes title into snake_case filename, verifies physical existence on disk, and auto-refreshes Home stats.

### 4.5 Rescan, Metadata Repair & Normalization
- **Scan Implementation:** `backend.scan_repository()` crawls repository files ending in `.cpp`, `.java`, `.py`.
- **Classification:** Categorizes files into `complete`, `incomplete` (missing required fields), `unreadable` (corrupted headers), and `category_mismatch` (folder name does not match `Category:` header).
- **Rescan Modal (`RescanModal.tsx`):** Exists with filtering tabs (`All`, `Incomplete`, `Mismatches`, `Complete`, `Unreadable`).
- **Gap Identified:** In `Home.tsx`, the `Rescan` button calls `scanRepository()` directly and prints a summary notice instead of opening `RescanModal.tsx`.
- **Repair Backend:** `backend.update_problem_metadata()` can rewrite headers while preserving 100% of solution code, and `backend.relocate_problem_file()` can move files to their canonical directory. These functions are verified in tests but need a React UI interface.

### 4.6 Category & Problem Detail Views
- **Category Detail View (`CategoryDetailView.tsx`):**
  - Triggered by clicking any category on Home.
  - Displays category-specific statistics (total count, platform distribution, language distribution, latest addition date).
  - Lists all problems in that category with Title, Platform, Language, Importance, and Tags.
  - Clicking any problem opens the read-only problem modal.
  - Features a "+ Add Problem" button pre-configured for that category.
- **Problem Detail Modal (`ProblemDetailModal.tsx`):**
  - Fully implemented read-only modal with keyboard `ESC` dismissal.
  - Displays full header metadata, Big-O complexities, problem description, and complete solution code.

### 4.7 Shared Shell Elements (`frontend/src/App.tsx`, `App.css`)
- **Sidebar:** Fixed 220px dark navigation bar (`Home`, `Search`, `Repository & Git`) with active indicators.
- **Footer Repository Indicator:** Green status dot showing current connected repository folder name and tooltip path.
- **Global Notices:** Slide-in alert banner for system feedback and error notifications.
- **Modal Dialogs:** Backdrop blur, scroll-locked viewport, focus trap, and keyboard accessibility.

---

## 5. Feature Inventory & Implementation Status

| Feature Name | Primary Entry Point | Backend Handler / Source | Status | Test Coverage | Known Limitations |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **App Startup & Config Load** | `App.tsx` | `backend.load_config()` | **Verified** | `test_phase1.py` | Config must reside in `project.json` in project root. |
| **Repository Path Validation** | `App.tsx` / `Repo.tsx` | `backend.validate_repository()` | **Verified** | `test_phase1.py` | Path must exist and be accessible. |
| **Dashboard Metrics (Cards)** | `Home.tsx` | `backend.get_dashboard_stats()` | **Verified** | `test_home.py` | Relies on valid date headers in files. |
| **Streak Calculation** | `Home.tsx` | `backend.calculate_streak()` | **Verified** | `test_home.py` | Checks active dates from `Added:` headers. |
| **12-Week Activity Heatmap** | `Home.tsx` | `backend._generate_heatmap_data()` | **Verified** | `test_home.py` | Displays 84-day fixed grid. |
| **Category Breakdown** | `Home.tsx` | `backend.get_dashboard_stats()` | **Verified** | `test_topic_view.py` | Normalized matching (case/whitespace insensitive). |
| **Recent Problems List** | `Home.tsx` | `backend.get_dashboard_stats()` | **Verified** | `test_home.py` | Limited to 10 most recent entries. |
| **Category Detail View** | `Home.tsx` | `backend.get_category_view()` | **Verified** | `test_topic_view.py` | Renders in-place inside Home viewport. |
| **Read-Only Problem Modal** | `Home.tsx` / `CategoryView` | `backend.get_problem_details()` | **Verified** | `test_phase3_1.py` | Read-only; no inline editing. |
| **Add Problem Modal** | Topbar / CategoryView | `backend.create_problem_file()` | **Verified** | `test_metadata.py` | Language limited to C++, Java, Python. |
| **Big-O Complexity Estimation** | `AddProblemModal.tsx` | `complexity.analyze_complexity()` | **Verified** | `test_phase0.py` | Static heuristic analyzer; cannot solve Halting Problem. |
| **Custom Platforms / Categories** | `AddProblemModal.tsx` | `backend.save_custom_*()` | **Verified** | `test_phase2.py` | Persisted to `project.json`. |
| **Multi-Dimensional Search** | `Search.tsx` | `backend.search_problems()` | **Verified** | `test_search.py` (29 tests) | Searches metadata only, never code body. |
| **Token Chip Filtering (Tags/DS)** | `Search.tsx` | `backend.search_problems()` | **Verified** | `test_search.py` | Dynamic options derived from scanned repository. |
| **Slide-in Preview Panel** | `Search.tsx` | `backend.get_problem_details()` | **Verified** | `test_search.py` | Instant preview on row click. |
| **Open File with System Chooser** | `Search.tsx` | `backend.open_file_with_system()` | **Verified** | `test_search.py` | Uses Windows `rundll32 shell32.dll,OpenAs_RunDLL`. |
| **Git Status & Working Tree** | `Repo.tsx` | `backend.get_git_status()` | **Verified** | `test_phase5.py` | Parsed from `git status --porcelain=v1`. |
| **Git Stage All** | `Repo.tsx` | `backend.git_add_file()` | **Verified** | `test_phase5.py` | Stages all modified and untracked files. |
| **Git Commit** | `Repo.tsx` | `backend.git_commit()` | **Verified** | `test_phase5.py` | User must provide non-empty commit message. |
| **Git Push** | `Repo.tsx` | `backend.git_push()` | **Verified** | `test_phase5.py` | Pushes to configured upstream remote. |
| **Repository Rescan (UI Modal)** | `RescanModal.tsx` | `backend.scan_repository()` | **Partial** | `test_phase3_5.py` | Component exists but is not invoked from Home button. |
| **Metadata Incompleteness Review** | Backend only | `backend.scan_repository()` | **Partial** | `test_phase3_5.py` | Detected by backend; needs React display. |
| **Metadata Repair / Relocation** | Backend only | `backend.update_problem_metadata()` | **Partial** | `test_phase3_5.py` | Backend tested; React UI not yet migrated from Tkinter. |
| **Metadata Duplicate Normalization**| Backend only | `backend.normalize_repository_metadata()`| **Partial** | `test_metadata_normalization.py`| Backend tested; React UI not yet migrated from Tkinter. |
| **Git Pull / Sync** | None | None | **Out of Scope** | N/A | Excluded by product design to avoid merge conflicts. |
| **Branch Management** | None | None | **Out of Scope** | N/A | Repository assumed to work on active branch. |

---

## 6. Technical Architecture & Communication Flow

### 6.1 Architectural Stack

```
┌────────────────────────────────────────────────────────┐
│             REACT 19 + TYPESCRIPT FRONTEND             │
│        (Vite Dev Server / Embedded Dist in Prod)       │
└───────────────────────────┬────────────────────────────┘
                            │ Tauri IPC (invoke)
┌───────────────────────────▼────────────────────────────┐
│                    TAURI 2 RUST CORE                   │
│         src-tauri/src/lib.rs (Bridge Process Mgr)      │
└───────────────────────────┬────────────────────────────┘
                            │ stdin / stdout (JSON-RPC)
┌───────────────────────────▼────────────────────────────┐
│               PYTHON BRIDGE SERVER PROCESS             │
│         bridge/bridge_server.py (JSON Dispatcher)      │
└───────────────────────────┬────────────────────────────┘
                            │ Python Function Calls
┌───────────────────────────▼────────────────────────────┐
│                  CANONICAL ENGINE LAYER                │
│    engine/backend.py       │    engine/complexity.py   │
│   (File I/O, Git, Parser)  │  (AST & Structural Big-O) │
└───────────────────────────┬────────────────────────────┘
                            │ OS Filesystem & Git CLI
┌───────────────────────────▼────────────────────────────┐
│   LOCAL DSA REPOSITORY    │       PROJECT.JSON         │
│  (C:\...\DSA\*.cpp/py)    │    (Custom Config Store)   │
└───────────────────────────┴────────────────────────────┘
```

### 6.2 Data Flow Walkthroughs

1. **Application Startup:**
   - Tauri spawns `python bridge/bridge_server.py` as a background child process without a console window.
   - Bridge emits readiness handshake `{"id": "init", "ok": true}`.
   - React invokes `loadConfig()`, reads `project.json`, and updates the sidebar repository indicator.
2. **Dashboard Loading:**
   - React calls `getDashboardStats(repoPath)`.
   - Bridge dispatches to `backend.get_dashboard_stats()`.
   - Backend scans files, extracts header dates, calculates streaks, counts categories, and generates the 12-week heatmap grid.
   - JSON payload is returned across Tauri IPC into React state.
3. **Search & Multi-Dimensional Filtering:**
   - User types query or toggles tag chips.
   - React debounces 300ms, calls `searchProblems(filters)`.
   - Backend filters problem records across Title, Category, Platform, Language, Tags, Concepts, Data Structures, and Importance.
   - Solution code is strictly excluded from search indexing.
   - Filtered results and updated dynamic filter lists are returned.
4. **Controlled File Opening:**
   - User selects problem row; React displays read-only preview panel.
   - User explicitly clicks "Open File".
   - React calls `openFileWithSystem(filePath)`.
   - Backend validates path safety (checks file is inside repository, extension is `.cpp`/`.java`/`.py`).
   - Backend executes `rundll32.exe shell32.dll,OpenAs_RunDLL <abs_path>`, opening the Windows native file association chooser.
5. **Adding a New Problem:**
   - User fills form, previews Big-O complexity via `complexity.analyze_complexity()`.
   - On submit, React calls `addProblem(payload)`.
   - Backend normalizes metadata, generates comment header, derives snake_case filename, checks destination collision, and writes file.
   - Success response triggers Home dashboard reload.
6. **Git Operations:**
   - `Repo.tsx` calls `getRepositoryStatus()`. Backend runs `git status --porcelain=v1` and returns parsed file lists.
   - User clicks "Stage All": calls `gitStageAll()`, backend runs `git add -A`.
   - User enters message and clicks "Commit": calls `gitCommitChanges(message)`, backend executes `git commit -m`.
   - User clicks "Push": calls `gitPushChanges()`, backend runs `git push origin <branch>`.

### 6.3 Layer Responsibility Matrix

| Responsibility | React Frontend | Tauri Rust Shell | Python Bridge | Python Backend (`backend.py`) |
| :--- | :---: | :---: | :---: | :---: |
| **UI Rendering & Layout** | **Primary** | None | None | None |
| **Component Navigation State** | **Primary** | None | None | None |
| **Process Lifecycle Management** | None | **Primary** | None | None |
| **OS Windows Windowing** | None | **Primary** | None | None |
| **JSON-RPC Dispatching** | Caller | Transport | **Primary** | None |
| **Path Traversal & Safety Checks**| Basic UI guard | None | None | **Primary** |
| **Header Parsing & Formatting** | None | None | None | **Primary** |
| **File Creation & Relocation** | None | None | None | **Primary** |
| **Git Command Execution** | None | None | None | **Primary** |
| **Complexity Analysis** | None | None | None | **Primary** |
| **Configuration Persistence** | None | None | None | **Primary** |

*Crucial Architecture Rule:* The frontend must **never duplicate backend business logic** (e.g. filename generation, header formatting, streak mathematics, or Git parsing). All mutations and calculations flow through the canonical Python backend.

---

## 7. Data Model and Metadata Rules

### 7.1 Physical Folder Organization
Every problem file lives in exactly one primary category folder:
```
<REPOSITORY_ROOT>/
├── Arrays/
│   ├── two_sum.cpp
│   └── container_with_most_water.py
├── DynamicProgramming/
│   ├── climbing_stairs.java
│   └── coin_change.cpp
├── Trees/
│   └── invert_binary_tree.py
└── Uncategorized/
    └── problem_without_category.cpp
```
- Custom categories automatically create top-level directories (e.g., `Math/`, `Pattern/`).
- Problems without a valid category fall back to `Uncategorized/`.

### 7.2 Structured Metadata Header Specification
Headers are placed at line 1 of the solution file. Comment syntax adapts to language:
- **C++ and Java:** `/* ... */` multi-line comment block.
- **Python:** `#` single-line comments prefixed to each field.

#### Canonical Field Schema:
```
==============================================================================
Platform:        <Platform Name> (e.g. LeetCode, Codeforces, Smart Interview)
Problem:         <Problem Title> (e.g. Two Sum)
Language:        <Language> (C++, Java, Python)
Category:        <Primary Category> (e.g. Arrays, DynamicProgramming)
Added:           <YYYY-MM-DD> (e.g. 2026-10-15)
Importance:      <1 to 5> (Rating scale)
Time Complexity: <Big-O notation> (e.g. O(n), O(n log n))
Space Complexity:<Big-O notation> (e.g. O(1), O(n))
Concepts:        <Comma-separated tokens> (e.g. Two Pointers, Hash Table)
Data Structures: <Comma-separated tokens> (e.g. Array, Unordered Map)
Tags:            <Comma-separated tokens> (e.g. Interview, Must-Do, Revision)
Description:     <Free-form multi-line problem statement>
==============================================================================
```

### 7.3 Header Parsing & Validation Rules
- **Header Delimiters:** Recognizes `==============================================================================` or leading comment blocks.
- **Required Fields for "Complete" Status:** `Problem`, `Platform`, `Language`, `Category`, `Added`.
- **Optional Fields (Allowed to be empty):** `Concepts`, `Data Structures`, `Tags`, `Importance`, `Time Complexity`, `Space Complexity`, `Description`.
- **Unreadable Classification:** Any file missing a recognized header structure is flagged as `unreadable`, protecting non-problem files or foreign code from corruption.

### 7.4 Metadata Normalization Rules
To prevent fragmentation (e.g. `Leetcode` vs `LeetCode`, `smart interview` vs `Smart Interview`):
- Keys and tags are case-folded and whitespace-trimmed for indexing.
- Display values retain canonical title casing.
- Custom platforms, categories, and tags are persisted in `project.json` under `"custom": [...]`.

---

## 8. Current Visual Design Audit

```
┌──────────────────────────────────────────────────────────────┐
│                   CURRENT VISUAL PALETTE                     │
├──────────────┬──────────────┬──────────────┬─────────────────┤
│ Canvas       │ Surface      │ Border       │ Accent Blue     │
│ #0D1117      │ #1C2128      │ #30363D      │ #58A6FF         │
├──────────────┼──────────────┼──────────────┼─────────────────┤
│ Text Primary │ Text Muted   │ Success      │ Danger          │
│ #E6EDF3      │ #6E7681      │ #3FB950      │ #F85149         │
└──────────────┴──────────────┴──────────────┴─────────────────┘
```

### 8.1 Existing Visual System (Observed in `App.css`)
- **Theme:** Strict Dark Mode (GitHub Primer / Dark Dimmed inspired).
- **Color Tokens:**
  - Background Canvas: `#0D1117`
  - Sidebar Background: `#161B22`
  - Panel / Card Surface: `#1C2128`
  - Subtle Surface: `#21262D`
  - Default Borders: `#30363D`
  - Primary Text: `#E6EDF3` (high contrast white)
  - Secondary Text: `#8B949E` (medium grey)
  - Muted Text: `#6E7681` (dark grey)
  - Accent / Links: `#58A6FF`
  - Success Green: `#3FB950`
  - Heatmap Greens: `#0E4429`, `#006D32`, `#26A641`, `#39D353`
- **Typography:**
  - UI Sans: `-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif`
  - Code / Mono: `ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace`
  - Base Font Size: `13px` with `1.5` line height.
- **Radii & Metrics:** Small, crisp developer-tool rounding (`--radius-sm: 4px`, `--radius-md: 6px`, `--radius-lg: 8px`).

### 8.2 Current Visual Strengths
1. **Information Density:** High data density suited for developers who prefer compact tables and lists over excessive white space.
2. **Cohesive Dark Palette:** Colors blend harmoniously without jarring contrast or neon clashing.
3. **Distinct Badges:** Language badges (`cpp`, `java`, `py`) and status pills use subtle tinting (`rgba(...)`) that looks professional.
4. **Heatmap Polish:** The 12-week activity heatmap closely matches GitHub's polished visual rhythm.

### 8.3 Current Visual Weaknesses & Opportunities for Redesign
1. **Generic Aesthetic:** The interface looks almost identical to standard GitHub dark theme. It lacks an iconic, signature visual identity.
2. **Low Visual Hierarchy on Home:** Stat cards, category tables, and recent problems all compete with similar border weights and surface luminosities.
3. **Dense Table Typography:** Table rows can feel crowded on smaller displays (under 1200px width).
4. **Subdued Interactive States:** Hover effects on table rows and buttons are subtle (`#292E36`), occasionally offering weak affordance.
5. **Modal Contrast:** Modal backdrops use simple dark opacity without progressive elevation or depth layering.

### 8.4 Current Design Identity
The application currently projects a **"Git Client / Terminal Tool" personality**: austere, functional, utilitarian, and distraction-free. Future redesigns can explore cyber-tactical, high-tech engineering, or refined minimalist themes without compromising this developer-focused efficiency.

---

## 9. User Journey Maps

### Journey 1: Daily Practice Momentum (Inspect Activity)
```
User launches App 
  → Lands on Home Dashboard 
  → Inspects Current Streak (e.g. 5 days) & Weekly Count 
  → Hovers over Heatmap cell (verifies today's practice recorded) 
  → Notices "Less Practiced" highlights "DynamicProgramming"
```

### Journey 2: Category Exploration (Drilldown)
```
User clicks "DynamicProgramming" badge on Home 
  → Home transitions into CategoryDetailView 
  → User inspects platform split (LeetCode vs Codeforces) and recent problems 
  → Clicks a problem row 
  → ProblemDetailModal opens with read-only solution & notes 
  → User hits 'ESC' or clicks 'Back to Overview' 
  → Returns to Home state
```

### Journey 3: Search, Filter & External Launch
```
User navigates to Search tab 
  → Types "Monotonic" in query bar 
  → Clicks "Tricky" tag chip and "C++" language dropdown 
  → Table updates instantly (e.g. 2 matches) 
  → Clicks row for "Daily Temperatures" 
  → Slide-in preview panel reveals description & solution 
  → Clicks "Open File" button 
  → Windows "Open With" dialog appears 
  → File opens in VS Code / IDE
```

### Journey 4: Adding a New Problem
```
User clicks "+ Add New Problem" on topbar 
  → AddProblemModal opens 
  → User enters Title, Platform, Category, Description, and Solution Code 
  → Clicks "Preview Complexity" → Engine estimates O(n) Time, O(n) Space 
  → Clicks "Create Problem" 
  → Backend writes file, verifies disk existence 
  → Modal closes with green success toast 
  → Home Dashboard automatically refreshes metrics and heatmap
```

### Journey 5: Git Commit and Sync
```
User finishes solving 3 problems 
  → Navigates to "Repository & Git" tab 
  → Working Tree displays 3 untracked `.cpp` files 
  → Clicks "Stage All" → files move to Staged section 
  → Types commit message: "feat: add daily temperatures and sliding window problems" 
  → Clicks "Commit" → Git activity log confirms commit SHA created 
  → Clicks "Push" → Pushes to GitHub remote; working tree returns to clean state
```

---

## 10. Prioritized Issues, Gaps & Risks

### A. Functional Issues
- **`RescanModal.tsx` Disconnected:** In `Home.tsx`, `handleRescan()` executes the scan silently in the background and sets an alert banner. The full `RescanModal.tsx` dialog (which allows users to inspect incomplete problems, missing fields, and category mismatches) is never mounted.
- **Missing UI for Metadata Repair:** `backend.update_problem_metadata()` and `backend.relocate_problem_file()` are fully implemented and tested in Python, but the React frontend has no screen or button to trigger them.
- **Missing UI for Normalization:** `backend.detect_metadata_duplicates()` and `backend.normalize_repository_metadata()` exist in the engine but have no frontend caller.

### B. UX Issues
- **No Explicit "Edit Problem" Workflow:** Problem details are strictly read-only. While this aligns with the safety philosophy, users who want to update a tag or fix a description must edit the raw comment header in their external text editor.
- **No In-App Search Reset Keyboard Shortcut:** Clearing search filters requires clicking "Clear all". Adding an `Escape` keybinding would streamline navigation.

### C. Visual Issues
- **Search Panel Horizontal Overflow:** On minimum window size (1100px), opening the search preview side panel narrows the search results table, causing table column wrapping.
- **Accent Color Uniformity:** Blue (`#58A6FF`) is used for primary buttons, active tabs, links, and language badges, diminishing its focal strength.

### D. Architectural Risks
- **Packaging / Runtime Sidecar:** Tauri currently assumes `python` is available on the developer's system PATH. For end-user distribution, a portable Python bundle or PyInstaller sidecar must be integrated (as specified in `PACKAGING_REQUIREMENTS.md`).

---

## 11. Non-Negotiable Frontend Redesign Constraints

Any future UI/UX redesign **MUST preserve** the following architectural contracts:

1. **Local-First & Desktop Nature:** Must operate as a native Windows desktop utility via Tauri. No browser-only assumptions or remote cloud dependencies.
2. **Metadata Search Isolation:** Search queries must **NEVER search solution code bodies**. Matches must be computed strictly against structured metadata fields.
3. **Controlled File Opening:** The application must **NEVER immediately launch external editors upon clicking a table row**. Clicking a problem must open an in-app read-only preview. External file launching must remain an explicit user action.
4. **Path Traversal & Safety:** All file paths passed to the bridge must be validated to remain inside the configured repository root. Directory traversal (`..`) is strictly prohibited.
5. **Canonical Python Backend:** The frontend must **NEVER implement file system writing, comment parsing, or Git commands directly**. All operations must route through `bridge.ts` to `engine/backend.py`.
6. **Explicit Git Operations:** Git staging, committing, and pushing must **NEVER occur automatically or silently in the background**. They require explicit button triggers and user-provided messages.
7. **One Problem = One Category Folder:** The physical hierarchy where a file lives inside `<Category>/<filename>` must be respected in all directory presentations.
8. **Preserve All Tested Bridge APIs:** The entire set of bridge endpoints in `bridge.ts` must remain supported without breaking parameter signatures.
9. **Resizing & Responsiveness:** The UI must maintain full functionality at minimum window dimensions (`1100x750`) and scale gracefully to high-DPI monitors.
10. **Keyboard Accessibility:** All modals must support `Escape` to close; all table rows must support `Enter`/`Space` activation.

---

## 12. Recommended Questions for the Future UI/UX Design Exploration

When sharing this audit with designers or other AI systems, consider exploring:

1. **Aesthetic Direction:** Should DSA Organizer adopt a high-tech "Cyberpunk / IDE Terminal" identity (glowing accents, monospace headers, telemetry graphs), or a "Refined Studio / Apple Developer" aesthetic (glassmorphism, subtle borders, warm neutrals)?
2. **Search & Preview Layout:** Is a 3-column split view (Filters | Results | Slide-in Preview) optimal, or would a 2-column master-detail layout with collapsible filter popovers provide better ergonomics on laptop screens?
3. **Repair & Health Dashboard:** How should repository metadata health be visualized? Should it be a dedicated "Repository Health" card on Home with progress rings for "100% Complete Metadata"?
4. **Activity Visualization:** Beyond the 12-week GitHub heatmap, should the redesign introduce category radar charts, streak milestones, or difficulty-distribution rings?
5. **Workflow Acceleration:** What keyboard shortcuts (e.g. `Ctrl+N` for Add Problem, `/` for Search focus, `Ctrl+G` for Git Sync) would make the application feel like a pro developer tool?

---

## 13. Evidence & Verification Appendix

- **Config Schema:** `project.json` (Stores repo path, custom platforms `smart interview`, custom categories `Math`, `Pattern`).
- **Packaging Requirements:** `PACKAGING_REQUIREMENTS.md` (Defines standalone desktop artifact and sidecar requirements).
- **Search Requirements:** `SEARCH_REQUIREMENTS.md` (Mandates metadata-only isolation from code bodies).
- **File Opening Requirements:** `FILE_OPENING_REQUIREMENTS.md` (Mandates controlled in-app preview before external launching).
- **Complexity Engine:** `engine/complexity.py` (AST analyzer for Python; regex/brace tokenizer for C++ and Java).
- **Backend Implementation:** `engine/backend.py` (3,650 lines; source of truth for all parsing, file I/O, Git CLI execution).
- **Bridge Dispatcher:** `bridge/bridge_server.py` (Dispatches 21 JSON-RPC commands over stdin/stdout).
- **Tauri Rust Core:** `frontend/src-tauri/src/lib.rs` (Child process manager, hidden Windows console execution).
- **Test Suite Results:** 294 passing tests across `test_phase0.py`, `test_phase1.py`, `test_phase1_5.py`, `test_phase2.py`, `test_phase2_5.py`, `test_phase3_1.py`, `test_phase3_5.py`, `test_phase5.py`, `test_home.py`, `test_metadata.py`, `test_metadata_normalization.py`, `test_search.py`, `test_topic_view.py`.
- **Working Tree Verification:** No application code was modified during this audit.

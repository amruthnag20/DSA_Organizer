# DSA Organizer

DSA Organizer is a desktop workspace for organizing programming problems in a local repository. It provides a dashboard, metadata search and filters, repository and Git tools, and forms for adding or editing problem metadata.

## Features

- **Home dashboard:** repository statistics, recent problems, category breakdown, activity history, and repository rescan.
- **Problem capture:** create a problem with its platform, language, category, importance, tags, concepts, data structures, complexity, description, and solution. The existing backend creates the standardized metadata header and verifies the saved file.
- **Search & Filter:** search supported problem metadata and combine the query with category, platform, language, importance, and tag filters.
- **Repository & Git:** configure the repository and use the available Git status and operations.
- **Metadata maintenance:** review incomplete, mismatched, and unreadable metadata after a rescan, then edit supported metadata fields.
- **Appearance:** choose Light, Dark, or System. The preference is stored locally, and System follows the operating system appearance setting.
- **Desktop navigation:** collapse the sidebar, with its state saved locally. `Ctrl+B` (or `⌘B` on macOS) toggles it.

The interface uses theme-aware controls, keyboard focus states, and reduced-motion support. Search can be focused with `Ctrl+K` (`⌘K` on macOS) from the Search & Filter page.

## Architecture

The application is a React, TypeScript, and Vite frontend hosted by Tauri 2. Frontend requests go through the existing bridge to Rust/Tauri and the Python JSON bridge, which calls the Python backend:

```text
React UI → Tauri IPC → Rust bridge → Python JSON bridge → Python backend
```

The frontend communicates through `frontend/src/bridge.ts`. The UI components and theme styles live under `frontend/src/components/ui/`, while the dashboard, search, and repository pages are under `frontend/src/pages/`. Backend commands, metadata rules, repository operations, and data handling remain in their existing layers.

## Development

Requirements: Node.js/npm, Python, and the Rust toolchain used by Tauri 2.

Install frontend dependencies:

```powershell
cd frontend
npm install
```

From the project root, run the Vite frontend or build the desktop frontend:

```powershell
npm run dev
npm run build
```

Run the frontend test suite from `frontend/`:

```powershell
npm test
```

Launch the Tauri desktop application from the project root with:

```powershell
npm run tauri
```

## Repository configuration

Use the Repository & Git page to configure the local problem repository. The dashboard and search views operate on the repository selected by the existing application configuration. Problem files and their metadata are stored and managed through the current backend; the frontend does not maintain a separate sample dataset.

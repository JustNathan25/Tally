# Tally

A calm, local-first personal desktop task tracker for Windows combining a month calendar, day inspector, and grouped task board. Built with **Electron, React, Vite, TypeScript, Tailwind CSS, and Three.js** in a **Warm Sage & Stone** design system.

## Features

- **Calendar & Day Inspector** — 7-column month grid (Sunday or Monday start), drag-and-drop task rescheduling across days, Upcoming Tasks strip, and a sticky Day Task Inspector with inline editing.
- **Structured Task Board** — Grouped tables (`Launch`, `Product`, `Life Admin` + custom groups) with status filter tabs, click-to-cycle status & priority pills, inline quick-add, and clickable due dates that jump to the calendar.
- **Warm Sage & Stone Theming** — Light (`Warm Stone`) and Dark (`Deep Sage`) modes, 4 curated color presets, plus live Primary, Secondary, and Accent custom color pickers.
- **Interactive 3D Welcome Screen** — Matte-clay Forest Songbird built with Three.js (cursor tracking, blinking, click reaction) with an animated 2D SVG fallback.
- **Local-First Windows Storage** — Tasks and preferences are saved privately to `%APPDATA%\tally\tally-data.json`.
- **Optional Auto-Updates** — Off by default; enable auto-check in **Settings → Software Updates** or click **Check for updates** anytime.

## Development

```powershell
# Install dependencies
npm install

# Run Electron + Vite in dev mode
npm run dev

# Typecheck
npm run typecheck

# Build Windows NSIS installer (outputs to release/)
npm run dist:win
```

## Releasing Updates

Push a version tag matching `package.json` (e.g. `v1.0.1`) to trigger the GitHub Actions Windows build and publish a GitHub Release automatically:

```powershell
git tag v1.0.1
git push origin v1.0.1
```

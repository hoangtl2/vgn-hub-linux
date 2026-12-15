# VGN Hub Linux — Pro Esports Command Center (Direction B) Design

**Date:** 2026-12-16  
**Branch:** `feat/pro-command-center`  
**Scope:** Visual-first Pro Esports Command Center upgrades built seamlessly atop VGN Hub Linux 2.0 (zero npm/pip, zero new `backdrop-filter`/`blur()`, full-width wallpaper preserved, reduced-motion safe).

---

## 1. Phase 1 — Command Palette (`Ctrl+K`), 1-Click Loadouts & Instrument Precision

### A. Right-Sidebar 1-Click Battle Loadouts (`vgn_hub/web/js/main.js`, `i18n.js`, `style.css`)
- Render a sleek **Quick Loadouts** section in `.sidebar-right` between `#profile-list` and `.telemetry-card` (visually balancing the right column!).
- Three curated 1-click loadouts with crisp inline SVG icons (`aria-hidden="true"`, zero emojis) and tier-colored vertical accent bars:
  1. **Esports Max** (`id: "esports"`): `{ polling_hz: 4000, fps_mode: 1, latency_mode: 1, motion_sync: true }` — triggers full **APEX OVERDRIVE** in 1 click!
  2. **Daily Pro** (`id: "daily"`): `{ polling_hz: 1000, fps_mode: 0, latency_mode: 0, sleep_seconds: 300 }`
  3. **Eco 2.4GHz** (`id: "eco"`): `{ polling_hz: 500, fps_mode: 0, latency_mode: 0, sleep_seconds: 60 }`
- Auto-highlight `.is-active` whenever the mouse's live `store.state` matches a loadout's key settings (updated in-place inside `patchTelemetry()`).
- Clicking a loadout calls a clean sequential `applyLoadout(loadout)` helper that only sends mutations for fields that differ from `store.state` (avoiding redundant HID writes on 2.4GHz!), marks the button `.is-applying` while in flight, refreshes UI smoothly, and shows a single confirmation toast.

### B. Obsidian Glass Command Palette (`vgn_hub/web/js/command_palette.js`, `index.html`, `i18n.js`, `style.css`)
- New vanilla JS module `vgn_hub/web/js/command_palette.js` loaded via `<script defer src="js/command_palette.js">` in `index.html` (packaged by `web/js/*`).
- Triggered by `Ctrl+K` / `Meta+K` anywhere (except while recording a macro) OR clicking a sleek compact `Ctrl+K` pill button (`#btn-cmd-palette`) in the topbar.
- Visual craft:
  - Centered obsidian modal surface with crisp 1px metallic border (plus 4 crimson corner brackets in `body.mode-supreme` / `body.mode-apex`), fast `140ms` `--ease-out` entrance (`scale(0.96) -> 1`, `opacity: 0 -> 1`), zero `backdrop-filter`.
  - Grouped searchable command list covering:
    - **Loadouts:** Esports Max (`APEX`), Daily Pro, Eco 2.4GHz.
    - **Modes & Polling:** Basic Mode, Supreme Competitive 20K, Extreme Latency, Stable Latency, `125Hz`..`8000Hz`.
    - **Quick DPI:** `400`, `800`, `1600`, `3200`, `6400 DPI` (updates active DPI stage).
    - **Profiles:** Profile 1–4 using saved custom names (`store.config.profile_names`).
    - **Navigation & Tools:** Jump to all 7 pages, Refresh, Export Backup, Toggle Glass/Solid, Switch VI/EN, Open Wallpaper Studio.
  - Full keyboard control: `ArrowDown` / `ArrowUp` move selection, `Enter` executes, `Escape` closes. Shows live `ACTIVE` pill on matching current states.

### C. Instrument Precision Polish (`main.js`, `render_perf.js`, `style.css`)
- **Smooth Numeric Roll (`animateNumber(el, target, formatFn)`):** Lightweight `180ms` `--ease-out` interpolation when Active DPI or Polling Hz changes value in sidebar telemetry & hero wings (instant jump when `prefers-reduced-motion: reduce` or first mount).
- **Editorial Section Indices (`01`..`07`):** Subtle tracked monospace index prefixes (`01` through `07`) on `.nav-item` rows in the left sidebar.

---

## 2. Phase 2 — Hardware Lab 2-in-1 (Oscilloscope Hz/Jitter + Mini Tracking Arena)

### A. Dual-Mode Hardware Lab Card (`vgn_hub/web/js/render_perf.js`, `i18n.js`, `style.css`)
- Upgrade the Polling Rate Tester card at the bottom of the Performance page into a sleek **Hardware Lab** with a 2-tab segmented switcher (`Oscilloscope` | `Tracking Arena`):
  - **Tab 1 — Polling Rate & Jitter Oscilloscope:**
    - Crisp tactical dark grid with dashed horizontal target reference lines (`1K`, `2K`, `4K`, `8K` Hz scaled cleanly to peak/8000Hz).
    - Luminous SVG waveform path + matching soft vertical linear-gradient area fill curtain beneath the trace (Cryo-Cyan in Basic, Fiery Crimson in Supreme, White-Hot Chrome in APEX!).
    - Real-time readouts (`tabular-nums`): **Current Hz**, **Peak Hz**, and **Jitter (`±X.XX ms`)** computed from rolling coalesced event inter-arrival standard deviation, plus **Reset** button. Zero background CPU when idle.
  - **Tab 2 — Interactive Mini Tracking Arena (`<canvas>` 2D):**
    - Clean dark precision pad (`#track-arena-canvas`) that runs a lightweight `requestAnimationFrame` loop ONLY while the Tracking Arena tab is active, visible, and connected in DOM (auto-stops when switching back to Oscilloscope, leaving the page, or `document.hidden`).
    - Features a smoothly orbiting/gliding tactical reticle target + glowing pointer trail colored to the active tier (Cryo / Crimson / Chrome) + live **Cursor Speed (`px/s`)**, **On-Target %**, and **Angle Preview** readouts so users can immediately feel their new DPI, Sensor Rotation, and Motion Sync right inside VGN Hub.
    - Respects `prefers-reduced-motion: reduce` (renders a static precision target with pointer trail on move, no auto-drifting loop).

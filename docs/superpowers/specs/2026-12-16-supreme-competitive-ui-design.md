# VGN Hub Linux — UI Design: Crimson Tactical HUD (Pro-Max Edition)

**Date:** 2026-12-16  
**Branch:** `feat/supreme-competitive-ui`  
**Scope:** High-impact, GPU-lightweight full-app Crimson Red visual transformation when **Supreme Competitive (`fps_mode === 1`, ≥20K FPS)** is enabled, replacing the earlier subtle champagne-gold theme.

---

## 1. Visual Direction & Palette (UI/UX Pro-Max Compliant)
- **Color System (High-Contrast Action Crimson on Cinema Dark):**
  - `--accent`: `#ef233c`
  - `--accent-strong`: `#ff3b5c`
  - `--accent-soft`: `#ff758f`
  - `--accent-rgb`: `239, 35, 60`
  - `--accent-light-rgb`: `255, 59, 92`
  - `--accent-glow`: `rgba(255, 42, 75, 0.45)`
  - Text on red primary/active pills & buttons: crisp `#ffffff` (WCAG contrast ≥ 4.5:1).
- **Iconography:** Crisp inline SVG icons (1.5–2px stroke, `aria-hidden="true"` when decorative). No emoji characters as structural UI icons.
- **Typography:** Monospace + `font-variant-numeric: tabular-nums` + tracked uppercase micro-labels (`10px–11px`) for HUD telemetry readouts.

## 2. Six Signature Upgrades

### 1. Ignition Sequence (~500ms, one-shot on `Basic → Supreme` transition)
- Triggered only when transitioning from `fps_mode: 0` → `1` (add temporary `body.mode-supreme-igniting` class, auto-removed after `600ms`).
- **Topbar Laser Sweep:** A bright crimson light streak sweeps horizontally along the bottom edge of `.topbar`.
- **Hero Shockwave Ring:** A thin crimson shockwave ring expands outward from behind the mouse and fades out.
- **HUD Lock-on:** Corner brackets settle crisply (`scale(1.02) → 1`) and the mouse hero lifts subtly (`translateY(-3px)`).

### 2. Precision Telemetry Arena (`.perf-hero` on Performance Page)
- **Crimson Core Underglow:** Two-layer radial-gradient crimson glow behind the Dragonfly 3 Ultra render (pure CSS, no heavy `filter: blur()`).
- **Dual Counter-Rotating SVG Reticle:** Inline SVG behind the mouse with an outer 24-tick degree ring (slow clockwise rotation), inner dashed tactical ring (slow counter-clockwise rotation), and 4 subtle corner crosshairs — visible only when `body.mode-supreme` is active.
- **Symmetrical Floating HUD Telemetry Wings (left & right of mouse, hidden in Basic Mode):**
  - Left wing: `SENSOR` (`s.sensor`, e.g. `PAW3950`), `SCAN` (`≥20K FPS`).
  - Right wing: `POLLING` (`${s.polling_hz} Hz`), `INTERVAL` (`${(1000 / s.polling_hz).toFixed(...)} ms`), `LATENCY` (`EXTREME` / `STABLE`).
  - Updated in-place by `patchPerformance()` whenever polling rate, latency mode, or profile changes.

### 3. Tactile Hardware-Style Mode Cards (`Basic Mode` vs `Supreme Competitive`)
- **Basic Mode (`.mode-card-basic`):** Cool slate/teal glass surface, subtle calm wave SVG texture, inline SVG leaf/eco icon, `ECO · TIẾT KIỆM PIN` / `ECO · BALANCED` badge, calm blue/silver active glow.
- **Supreme Competitive (`.mode-card-supreme`):** Deep obsidian carbon-weave micro-pattern + crimson under-corner sheen, subtle diagonal chamfer accent, inline SVG lightning/reticle icon, `OVERDRIVE · ≥20K FPS` badge, animated crimson border sheen, and glowing red bottom status bar when active.

### 4. Redline Tachometer Polling Rate Bars
- In `body.mode-supreme`, active `.poll-bar.is-active` uses a vivid crimson-to-scarlet-orange gradient with bottom glow.
- High-rate bars (`2000`, `4000`, `8000` Hz) display a crisp crimson redline top-cap indicator.
- Show live theoretical frame interval readout under the polling bars (e.g. `Frame interval: 0.25 ms`, highlighted in crimson when `≤ 0.25 ms`).

### 5. Full-App Battle Cockpit Chrome (Preserving Wallpaper Studio)
- **Battle Atmosphere Layer:** A `pointer-events: none` fixed overlay active only in `body.mode-supreme` providing a subtle dark-crimson edge vignette and ultra-fine tactical micro-dot grid (`opacity: 0.05`) without hiding the user's wallpaper.
- **Tactical HUD Corner Brackets:** Pure CSS 4-corner brackets on `.card`, `.telemetry-card`, and `.perf-hero` when `body.mode-supreme` is active.
- **Active Laser Rail:** 3px glowing crimson vertical accent rail on the left edge of active `.nav-item` and `.profile-btn`.
- **Topbar Tactical Strip:** Glowing crimson hairline under `.topbar` + inline SVG lightning pill (`20K · LIVE`) with a gentle breathing crimson status dot.

### 6. Cross-Tab Consistency
- **Key Binding:** Active mouse hotspots and selected callout cards shift to glowing crimson reticles.
- **DPI Settings:** Active DPI stage row, sliders, and accent buttons shift to crimson with `tabular-nums`.
- **Sensor Rotation:** Active rotation arc (`#rot-active-arc`) and rim shift to crimson.
- **Sensor Params:** Switches, active choice buttons, and borders shift to crimson with crisp white text.

## 3. Performance & Accessibility Constraints
- **Zero new `backdrop-filter` or `filter: blur()` rules** (preserve WebKitGTK6 GPU smoothness).
- All continuous animations use GPU-composited `transform` / `opacity` / lightweight gradient shifts and pause cleanly under `@media (prefers-reduced-motion: reduce)`.
- Switching `Basic Mode` ↔ `Supreme Competitive` patches in-place without rebuilding `#main-stage`.

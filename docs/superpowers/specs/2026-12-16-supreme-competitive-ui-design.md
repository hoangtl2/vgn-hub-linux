# VGN Hub Linux — UI Design: Obsidian Luxury & Full-App Supreme Competitive Mode

**Date:** 2026-12-16  
**Size:** Focused UI/CSS + lightweight JS state toggle (no backend protocol changes, zero external dependencies).

---

## 1. Intent & Why

Currently, **Basic Mode** (`fps_mode === 0`) and **Supreme Competitive** (`fps_mode === 1`, ≥20K FPS) in the Performance tab look like two identical flat buttons with a plain blue border. Switching into Supreme Competitive gives no visual feedback across the app.

The user wants:
- Distinct, tactile card backgrounds and subtle motion for both **Basic Mode** and **Supreme Competitive**.
- **Obsidian Luxury** aesthetic (Direction 3) that **propagates across the entire app** when Supreme Competitive is active — unmistakably elevating the UI without neon eye-strain or clashing with Wallpaper Studio.

## 2. Approaches Considered & Selection

- **Direction 1 (Dragonfly Overdrive — Crimson/Gold, Performance-only):** High energy, but scoped mostly to the Performance tab.
- **Direction 2 (Full Cyber Overclock — Neon Red/Amber full-app):** Dramatic, but visually fatiguing when left on all day.
- **Direction 3+ (Obsidian Luxury Full-App — Picked):** Combines Direction 3's restrained obsidian + brushed champagne-gold luxury aesthetic with full-app state propagation (`body.mode-supreme`). Matches the existing metallic gold VGN Dragonfly emblem on both the mouse and topbar, feels unmistakably "Pro / Competitive" across every tab, and stays comfortable for all-day use.

## 3. Visual & Interaction Design

### A. Global App State (`body.mode-supreme`)
Toggled cleanly whenever `store.state?.fps_mode === 1` (and cleared in lobby/disconnected/Basic Mode):
- **Accent token shift (`--accent`, `--accent-glow`, `--border-active`):**
  - **Basic Mode:** Cool blue (`#3b82f6`) — calm, daily-driver feel.
  - **Supreme Competitive (`body.mode-supreme`):** Warm champagne/metallic gold (`#e6b85c` / `#f5cd6b`, subtle warm glow `rgba(245, 205, 107, 0.28)`). Automatically updates active nav items, profile highlight, toggle switches, active tabs, and sliders across every page.
- **Topbar hair-line accent & `⚡ 20K FPS` pill:**
  - A crisp 1px champagne-gold shimmer hairline along the bottom edge of `.topbar` when `mode-supreme` is active.
  - A compact, tasteful gold-tinted status pill (`⚡ 20K`) in the topbar telemetry group (hidden in Basic Mode).
- **Wallpaper Studio compatibility:** Does **not** override or dim the user's custom wallpaper or preset; only shifts UI chrome/accents and card highlights.

### B. Basic Mode vs Supreme Competitive Cards (`render_perf.js` + `style.css`)
- **Basic Mode card (`.mode-card-basic`):**
  - Subtle frosted slate/cool-teal gradient surface with a fine calm wave/dot SVG background pattern in the corner.
  - Compact top pill badge (`ECO · BALANCED` / `TIẾT KIỆM PIN`), gentle cool-silver/blue border glow on hover and active.
- **Supreme Competitive card (`.mode-card-supreme`):**
  - Deep obsidian carbon-weave micro-pattern background (`repeating-linear-gradient`) with a subtle champagne-gold corner sheen.
  - Compact top pill badge (`⚡ ≥20K FPS`) and a slow, restrained metallic-gold shimmer border (`opacity`/`background-position` only, paused on `prefers-reduced-motion`).
  - Subtle elevation + crisp gold rim when active.

### C. Performance Page Hero & Polling Bars
- **Mouse Hero Rim-Light:** When `mode-supreme` is active on the Performance page, `.dpi-hero` shows a refined champagne-gold radial rim-light + faint concentric precision ring behind the Dragonfly 3 Ultra render (pure CSS radial-gradient + lightweight `transform`/`opacity` breathing pulse, zero heavy `filter: blur()`).
- **Polling Rate Equalizer Bars:**
  - Basic Mode: Cool blue active bar.
  - Supreme Competitive: Metallic gold-to-amber gradient on the active bar, with `4000Hz` and `8000Hz` bars displaying a subtle gold tip highlight.

## 4. Performance & Safety Constraints
- **Zero WebKitGTK6 GPU regressions:** No new `backdrop-filter` or large `filter: blur()` layers. All animations use `opacity` / `transform` / lightweight gradients only, and respect `@media (prefers-reduced-motion: reduce)`.
- **Targeted DOM updates preserved:** Switching `Basic Mode` ↔ `Supreme Competitive` continues to patch in-place (`body.classList.toggle("mode-supreme", ...)` + `patchPerformance()`) without rebuilding `#main-stage`.
- **Files touched:** `vgn_hub/web/style.css`, `vgn_hub/web/js/render_perf.js`, `vgn_hub/web/js/main.js`, `vgn_hub/web/js/rpc.js`, `vgn_hub/web/index.html`, `vgn_hub/web/i18n.js`, plus web asset/smoke verification.

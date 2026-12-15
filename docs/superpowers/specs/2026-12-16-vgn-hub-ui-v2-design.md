# VGN Hub Linux 2.0 — Full-App "Dragonfly Overdrive Studio" UI Upgrade Design

**Date:** 2026-12-16  
**Branch:** `feat/vgn-hub-ui-v2`  
**Scope:** Flagship full-app UI/UX upgrade across every tab (zero npm/pip dependencies, 100% full-width wallpaper preserved, WebKitGTK6 GPU-safe, WCAG ≥ 4.5:1 contrast, reduced-motion compliant).

---

## 1. Unified Design System & Motion Tokens
- **Sensor Branding:** Update `PAW3950` → **`PAW3950 EXTREME`** across `vgn_hub/registry.py`, `vgn_hub/gui.py`, `vgn_hub/web/index.html`, `tests/test_gui_config.py`, and `README.md` (leaving `PAW3395` sibling specs and `lod_options` untouched).
- **Motion Curves (Emil Kowalski / `animate` discipline):**
  - `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`
  - `--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1)`
  - Tactile button press feedback (`120ms`, `scale(0.98)`), subtle card hover elevation (`-2px`), zero layout jitter, `tabular-nums` on every numeric readout.
- **Zero WebKitGTK6 GPU Regressions:** No new `backdrop-filter` or heavy `filter: blur()` rules; preserve translucent sidebars so Wallpaper Studio renders full edge-to-edge in every mode.

---

## 2. Phase 1 — Realtime 2D `<canvas>` Hybrid Aura Engine + `PAW3950 EXTREME`
- **New module:** `vgn_hub/web/js/aura_canvas.js` (loaded via `<script defer src="js/aura_canvas.js">` in `index.html`, packaged in `web/js/*`).
- **Pure Additive Light Blending (`globalCompositeOperation = "lighter"` on a 100% transparent `<canvas>`):**
  - Renders behind `.mouse-photo-wrap` inside `.perf-hero` — **zero muddy red blob, zero rectangular edge, 100% transparent over any wallpaper**.
  - **Harmonious Fusion of All 3 Vibes:**
    1. **Symmetrical Dragonfly Energy Wings:** Wide sweeping layered bezier wing-ribbons fanning outward gracefully left and right behind the Dragonfly 3 Ultra silhouette.
    2. **Liquid-Chrome Plasma Ribbons:** Silk-like luminous light streams with razor-sharp white-hot inner filaments and vibrant metallic color outer bands flowing along the wings.
    3. **Electromagnetic Radial Flare & Micro-Sparks:** Concentric expanding pulse arcs + fine floating/rising metallic light particles + gentle cursor parallax/reactivity when moving the pointer over `.perf-hero`.
  - **3-Tier Real-Time Morphing (smooth parameter interpolation between tiers):**
    - **Basic (`Cryo-Silicon`):** Wide translucent ice-cyan (`#67e8f9`, `#38bdf8`) & silver-white Dragonfly wing filaments + calm drifting frost motes.
    - **Supreme Stable (`Metallic Crimson`):** Wide luminous crimson-ruby (`#ff1744`, `#ff4d6d`) + bright silver-white Dragonfly wings + crisp pulsing specular arcs + rising ruby sparks.
    - **APEX Extreme (`Anodized Crimson Chrome`):** Full-wingspan blazing white-hot core + molten ruby-chrome ribbons + high-energy electromagnetic flare rings + swift metallic ember streaks.
  - **One-Shot Ignition Burst:** Triggers an energetic outward shockwave & spark flare inside the canvas when switching `Basic → Supreme` or `Supreme → APEX`.
  - **Lifecycle & Efficiency Guardrails:**
    - Caps backing resolution at `Math.min(window.devicePixelRatio || 1, 1.5)`.
    - Uses `ResizeObserver` / resize fallback cleanly.
    - Automatically pauses `requestAnimationFrame` on `document.hidden` (`visibilitychange`) or when the canvas is disconnected from DOM (zero background CPU on other tabs!).
    - Under `prefers-reduced-motion: reduce`, renders a single crisp static frame and stops looping.

---

## 3. Phase 2 — DPI Lab, Key Binding Vector Connectors & Rotation Swipe Calibration
- **DPI Lab (`vgn_hub/web/js/render_dpi.js`):**
  - **Piecewise Non-Linear Slider:** Maps slider range `[0..1000]` so `50..3200 DPI` spans **60%** of the track (step 50) and `3200..dpi_max` spans **40%** (step 50), with readable scale ticks (`50`, `800`, `1600`, `3200`, `12000`, `42000`). Works cleanly for both X and Y sliders.
  - **Fine-Step `-50` / `+50` Buttons:** Flanking the numeric DPI input for exact single-step tuning.
  - **Quick LED Color Swatches:** 8 curated vibrant swatches + LED-Off swatch right below/beside the active stage so users can recolor the bottom LED in 1 click.
- **Key Binding (`vgn_hub/web/js/render_keys.js`):**
  - **SVG Leader Connector Lines:** Overlay crisp vector lines connecting each of the 6 callout cards to its corresponding hotspot dot on the top-down mouse render, highlighting the active slot's connector line in the current tier's accent color.
  - **Live Physical Mouse Button Highlight:** `mousedown` inside `.keybind-canvas` flashes the matching mouse button hotspot & callout badge cleanly.
  - **In-Place Slot/Search Updates:** Changing `selectedSlot` or typing in `#key-search` updates active classes and `#action-groups` in-place without rebuilding the mouse hero canvas.
- **Sensor Rotation (`vgn_hub/web/js/render_perf.js`):**
  - **Swipe Calibration Mode:** Toggleable interactive mini-pad beside the wireframe on the Rotation page. Users swipe naturally left-to-right 3 times; the pad computes the average wrist angle (`atan2`, clamped `-90°..+90°`), displays the live swipe stroke & computed recommendation, and provides a 1-click **"Apply suggested angle"** button.

---

## 4. Phase 3 — Lobby Showcase, Live Polling/Debounce Lab, Macro Timeline, Custom Profile Names & Shortcuts
- **Device Lobby (`vgn_hub/web/js/render_lobby.js`):**
  - Upgrade the connected device card with a live mini spec strip (`PAW3950 EXTREME · Active DPI · Polling Hz · Mode`) and subtle metallic edge accent.
- **Performance & Sensor Params (`vgn_hub/web/js/render_perf.js`):**
  - **Live Polling Rate Tester:** Compact interactive test pad right below the Performance grid using `PointerEvent.getCoalescedEvents()` (with fallback to `pointermove`) displaying real-time Hz, peak Hz, and a tiny live SVG/Canvas sparkline.
  - **2.4GHz Battery Impact Meter:** Clean 3-segment visual indicator (`Low` / `Balanced` / `High`) reacting live to Polling Rate + FPS Mode.
  - **Double-Click / Debounce Tester:** Compact click-pad pill right inside the Debounce card on Sensor Params measuring inter-click interval in `ms` and flagging suspicious `< 50ms` double-clicks.
- **Macro Studio (`vgn_hub/web/js/render_macro.js`):**
  - Visual **Event Timeline Bar** displaying proportional down/up blocks and delays, total duration readout (`Total: X ms · N/63 events`), and clean inline SVG icons (replacing raw `↓`/`↑`/`✕` glyphs).
- **Custom Profile Names & Keyboard Shortcuts (`vgn_hub/config.py`, `gui.py`, `main.js`, `render_system.js`):**
  - Persist `profile_names` (4 custom strings, defaulting to `["Profile 1", "Profile 2", "Profile 3", "Profile 4"]`) in `~/.config/vgn-hub-linux/config.json` with pure-stdlib normalization & backward-compatible defaults + unit tests in `tests/test_gui_config.py`.
  - Allow inline renaming of Profile 1–4 in the right sidebar (pencil icon or double-click, `Enter` to save, `Esc` to cancel).
  - Global keyboard shortcuts when no text input is focused: `1`–`7` switch editor pages, `Ctrl+R` refreshes device state, `Escape` closes popovers/modals.
  - Polish System & Backup page with a clean hardware diagnostics strip (`PAW3950 EXTREME`, firmware, dongle firmware, connection state, udev badge) and visual checkmark feedback on copy.

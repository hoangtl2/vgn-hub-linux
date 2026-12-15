# VGN Hub Linux — Full-App Visual Overhaul & VGN Mecha-Blade Aura Design

**Date:** 2026-12-16  
**Scope:** Cohesive, award-caliber visual upgrade across **every screen** (`Performance`, `Lobby`, `Key Binding`, `DPI`, `Sensor Rotation`, `Sensor Params`, `Macro`, `System`) unified under the 3-Tier Hardware Cockpit (*Cryo-Silicon* ↔ *Fiery Metallic Crimson* ↔ *Anodized Crimson Chrome APEX*).

---

## 1. Design Principles (`ui-ux-pro-max` + `design-taste-frontend` + `animate`)
- **Brand-Authentic Geometry:** Derive the hero energy wings directly from the official VGN Dragonfly logo polygon (`viewBox="0 0 180 104"` in `index.html`) with sharp `lineJoin = "miter"` blade tips, serrated feather notches, and split lower daggers — never soft round loops.
- **One Dealt Moment Per Tab:** Every screen earns its own purposeful, hardware-authentic visual signature (never random decoration):
  - *Performance:* 2.5D VGN Mecha-Blade Holographic Canvas Aura.
  - *Lobby:* Mini VGN Blade Crest + cursor-tracked specular glass card sheen.
  - *Key Binding:* Animated signal pulse traveling along the active SVG leader connector line.
  - *DPI:* Live color-synced `PAW3950 EXTREME` optical laser scan field behind the underside mouse.
  - *Sensor Rotation:* Live tilting dual-axis laser crosshair behind the top-down mouse.
  - *Sensor Params:* Reactive inline SVG micro-diagrams for LOD, Latency, Motion Sync, Angle Snap, and Ripple Control.
  - *Macro:* Live REC audio-style signal waveform + 1-click visual timeline timing sweep.
  - *System:* Hardware heartbeat diagnostics + active connected model highlight.
- **Strict Performance & Craft Floor:**
  - Zero `npm`, zero external dependencies, **zero new `backdrop-filter` or `filter: blur()` rules**.
  - 100% full-width Wallpaper Studio preserved across translucent sidebars.
  - Additive light blending (`lighter`) on `<canvas>` so bright fiery red stays translucent and luminous — never a muddy opaque red blob.
  - All continuous animations pause cleanly under `document.hidden`, tab switch, and `@media (prefers-reduced-motion: reduce)`.
  - WCAG ≥ 4.5:1 text contrast on all controls across Basic, Supreme, and APEX tiers.

---

## 2. Phase 1 — VGN Mecha-Blade Holographic Canvas Aura + Lobby Showcase

### A. VGN Mecha-Blade Aura Engine (`vgn_hub/web/js/aura_canvas.js`)
- **Official VGN Wing Polygon Geometry:**
  - Normalize the right wing polygon from the official VGN Dragonfly SVG (`180×104`, mirrored symmetrically left & right from the mouse spine center):
    - Swept-up serrated leading blade reaching needle point `(180, 0)` + split lower dagger `(145.6, 67.9)` + internal faceted cut-outs.
  - Render with `ctx.lineJoin = "miter"` and `ctx.miterLimit = 6` for razor-sharp mecha blade tips.
- **Fiery Blazing Red + Metallic Specular Multi-Pass Rendering (`globalCompositeOperation = "lighter"`):**
  - **Layer 1 — Luminous Furnace Core:** Tight additive radial heat glow right behind the mouse center (`#ff0033` → `#ff2e55` → `#ffffff` pinpoint core in Supreme/APEX; `#0ea5e9` → `#67e8f9` → `#ffffff` in Basic) so red feels intensely vivid and energetic without muddiness.
  - **Layer 2 — 2.5D Rear Ghost-Blades:** Slightly larger (`1.12×`–`1.20×`) fainter outer VGN blade silhouette shifted at deeper pointer parallax (`1.6×` offset), pulsing gently on Supreme and dramatically on APEX.
  - **Layer 3 — Primary Forged Holographic VGN Blades:**
    - Translucent faceted metallic gradient fill (`rgba(255, 0, 51, 0.14)` with a sweeping diagonal bright white-rose **titanium sword-glint** band racing from root to wingtip!).
    - 3-pass laser edge outline: wide fiery red outer bloom (`12px` low alpha) + crisp vivid scarlet blade edge (`3px` `#ff1744`/`#ff2e55`) + razor white-hot inner edge (`1.1px` `#ffffff`/`#ffe4eb`).
    - Crisp internal energy vein strokes tracing from the mouse spine straight out to the upper and lower blade tips.
  - **Layer 4 — Blade-Tip Sparks & Electromagnetic Arcs:**
    - Sparks & ember streaks launch outward directly from the sharp VGN wingtips and serrated notches (not random uniform rectangles).
    - Sharp expanding radial pulse arcs + crisp diagonal metallic glint + 32-ray shockwave burst on tier upgrade ignition.
- **3-Tier Intensity Tuning:**
  - **Basic (`Cryo-Silicon Blades`):** `0.68` span, crisp ice-cyan `#38bdf8`/`#67e8f9` + silver-white `#e0faff` crystal blades, single layer + subtle ice sparks.
  - **Supreme Stable (`Fiery Crimson Blades`):** `0.86` span, intense fiery crimson `#ff0033`/`#ff2e55` + bright white `#fff0f4` laser edges, glowing red crystal fill, active ghost-blade layer, vivid sparks.
  - **APEX Extreme (`Anodized Crimson-Chrome Inferno`):** `0.96` span, blazing `#ff0033`/`#ff335c` + pure `#ffffff` chrome edges, rapid sword-glint sweep, pronounced double-layer 2.5D ghost blades, intense furnace rim & high-speed sparks.

### B. Device Lobby Showcase (`vgn_hub/web/js/render_lobby.js`, `style.css`)
- Add a crisp inline SVG **VGN Mecha-Blade Crest** glowing softly behind the mouse inside `#lobby-device-card` (tinted by current mode/finish, pure vector gradient, lightweight CSS breathing).
- Add subtle **pointer-tracked specular sheen** (`--mx`, `--my` CSS custom properties updated on `pointermove` inside `#lobby-device-card`, gated to `@media (hover: hover) and (pointer: fine)` and disabled on reduced-motion) giving the glass showcase card a refined metallic tilt-free light reflection!
- Enhance the connected hardware spec strip with crisp tier-colored status dot & metallic border accent.

---

## 3. Phase 2 — Hero Arenas for Key Binding, DPI Optical Lab & Sensor Rotation

### A. Key Binding "Circuit Signal Stage" (`vgn_hub/web/js/render_keys.js`, `style.css`)
- **Animated Signal Pulse on Active Connector:** Overlay a second animated SVG path (`.keybind-connector-pulse`) matching the active slot's elbow connector line with a glowing luminous packet (`stroke-dashoffset` animation) streaming smoothly from the selected callout card into the mouse hotspot.
- **Hero Stage Ring & Silhouette Rim-Light:** Add a subtle tactical blueprint ring + tier-matched `drop-shadow` rim-light behind the top-down mouse in `.keybind-hero` so it matches the quality of the Performance stage.
- **Button Assign & Physical Click Ripple:** Trigger a brief crisp expanding ripple ring around the target `.mouse-hotspot` whenever a physical mouse button is pressed or a new action is assigned.

### B. DPI Settings "Optical Sensor Scan Lab" (`vgn_hub/web/js/render_dpi.js`, `style.css`)
- **Live Color-Synced Optical Laser Field:** Behind the bottom-view mouse in `.dpi-hero`, render a crisp **optical sensor coordinate grid + circular scan reticle + sweeping horizontal laser scanline** driven by `--dpi-led` (automatically synced in-place to the active DPI stage LED color, falling back to `var(--accent-strong)` when LED is `#000000`/off!).
- **Underside Mouse Color Rim-Light:** Subtle silhouette `drop-shadow` hugging the bottom-view mouse photo tinted dynamically by `--dpi-led`.
- **Glowing Slider Progress Track:** Drive `--slider-pct` on `#dpi-x-slider` and `#dpi-y-slider` so the left portion of the track illuminates crisply in the active tier accent color (`--accent-strong`) up to the thumb.

### C. Sensor Rotation "Gyro Axis Alignment Arena" (`vgn_hub/web/js/render_perf.js`, `style.css`)
- **Live Rotating Dual-Axis Laser Crosshair:** Behind the top-down mouse in `.dpi-hero` on the Rotation page, add a crisp inline SVG gyro crosshair & degree ring whose crosshair axes rotate live (`transform: rotate(${angle}deg)`) in lockstep with the dial and Swipe Calibration!
- **Top-down Mouse Silhouette Rim-Light & Crisp Dial Glow:** Match the active Cryo / Crimson / APEX tier rim-light and highlight the dial's active angular sector cleanly.

---

## 4. Phase 3 — Live SVG Micro-Diagrams (Sensor Params), Macro Timing Preview & System Polish

### A. Sensor Params Live Signal Micro-Diagrams (`vgn_hub/web/js/render_perf.js`, `style.css`)
- **LOD Card Visual (`0.7mm` / `1mm` / `2mm`):** Compact crisp inline SVG diagram (`140×46`) showing a sleek side-profile mouse silhouette hovering above a surface pad with a glowing optical sensor beam — smoothly adjusting the vertical lift gap & beam cone height (`data-lod="0|1|2"`) whenever you switch LOD!
- **Latency Mode Waveform (`Stable` vs `Extreme`):** Compact inline SVG pulse track next to the Latency choice buttons switching between calm smooth pulses (`Stable`) and razor-tight high-frequency crimson pulses (`Extreme` / `APEX`).
- **Sensor Toggle Micro-Visuals (`Motion Sync`, `Angle Snap`, `Ripple Control`):** Clean `52×24` inline SVG mini-waveforms beside each toggle switch that visually morph when toggled ON/OFF (aligned clock ticks for Motion Sync, straightened vector line for Angle Snap, smoothed high-DPI curve for Ripple Control).

### B. Macro Studio Signal Sequencer (`vgn_hub/web/js/render_macro.js`, `i18n.js`, `style.css`)
- **Live REC Signal Waveform:** When `store.isRecording` is active, display a crisp 7-bar animated crimson signal equalizer inside `#rec-box` alongside the pulsing REC badge.
- **Visual Timeline Timing Preview:** Add a compact **Preview (`Xem nhịp` / `Preview`)** button on the Macro Timeline header that sweeps a glowing playhead line across the timeline bars matching the macro's actual relative event delays (pure UI visualization — zero OS keystroke injection, cancellable on re-click or leaving page).

### C. System Command Diagnostics & Global Shell Choreography (`vgn_hub/web/js/render_system.js`, `main.js`, `style.css`)
- **Live Hardware Heartbeat & Active Model Badge:** Add a gentle glowing heartbeat dot next to Connection State in Hardware Diagnostics, and highlight the currently connected device row inside **Supported Models** with a crisp `ACTIVE` / `ĐANG KẾT NỐI` tier-colored badge.
- **Global Shell Polish:**
  - Crisp `200ms` `--ease-out` entrance transition on `#main-stage` content when switching between the 7 pages (only on actual page navigation, never on in-place state patches!).
  - Refined subtle top-edge metallic specular highlight on `.card:hover` and `.nav-item:hover`.

---

## 5. Verification Plan (Per Phase)
- Full Python unit test suite: `python3 -m unittest discover -s tests -v`.
- JS syntax check (`node --check` on every `.js` file) + Node DOM smoke tests (`node tests/smoke_phase3.js` + new assertions).
- Native GTK4 + WebKitGTK6 launch check: `./vgn-hub-gui --smoke-test`.
- Strict GPU audit: verify `git diff vgn_hub/web/style.css` introduces **0** new `backdrop-filter` / `filter: blur()` rules and preserves translucent `--bg-sidebar`.

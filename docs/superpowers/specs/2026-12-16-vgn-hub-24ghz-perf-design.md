# VGN Hub Linux — Upgrade Design: Approach A + 2.4GHz First-Class Support

**Date:** 2026-12-16  
**Scope:** Mouse-focused performance, smoothness, and backend resilience upgrade (zero external pip/npm dependencies).

---

## 1. Intent & Why

`vgn-hub-linux` already works well as a lightweight Linux GUI (GTK4 + WebKitGTK6) and CLI tool for VGN mice (`Dragonfly 3 Ultra` and `vgn-ry-mouse` siblings). However, daily use — especially on **2.4GHz wireless dongle mode** — exposes four structural weaknesses:

1. **Backend concurrency & thread churn:** `VgnHubWindow` spawns an unbounded `threading.Thread` per JS IPC message plus a periodic battery thread, while mutating `_last_state` across `_hw_lock` and `_rpc_lock`.
2. **2.4GHz wireless fragility & latency:** Dongle reads always sleep fixed intervals (`30ms` before first status poll, `15ms` between every command, `20ms` per feature transfer), sleep/wake transitions throw raw `ProtocolError` without automatic recovery, and unplugging/switching Wired ↔ 2.4GHz kills the DPI event thread silently.
3. **UI render & GPU overhead:** Almost every state mutation rebuilds the entire page via `stage.innerHTML = ...` and stacks heavy `backdrop-filter: blur(22px..24px)` layers in WebKitGTK6.
4. **Frontend maintainability:** `vgn_hub/web/app.js` (~2,066 LOC) is a single monolith, slowing down iteration and making targeted DOM updates harder.

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Rock-solid 2.4GHz experience:** Explicit connection lifecycle (`disconnected` / `connecting` / `ready` / `sleeping`), automatic sleep/wake recovery, and automatic Wired ↔ 2.4GHz hotplug reconnection.
- **Faster 2.4GHz & wired HID responsiveness:** Single-threaded hardware worker/actor with latest-wins coalescing for rapid slider changes, cached static device metadata per session, and adaptive dongle polling.
- **Noticeably smoother & lighter UI:** Targeted DOM patching for high-frequency interactions (DPI stage/LED, battery/sleep badge, toggles, rotation) and reduced WebKitGTK6 compositor blur cost.
- **Zero-contention Waybar battery sharing (lightweight):** Optional `$XDG_RUNTIME_DIR/vgn-hub-battery.json` runtime cache written by GUI/CLI so Waybar avoids unnecessary hidraw contention when GUI is open, without requiring a persistent systemd daemon.
- **100% pure stdlib backend + zero npm/pip:** Preserve fast unit testing without PyGObject or physical hardware.

### Non-Goals
- Adding non-mouse peripherals (keyboards, headsets, Bluetooth protocol).
- Rewriting the UI in pure GTK4/Libadwaita (drops Dark Glass / Wallpaper Studio aesthetics).
- Introducing a mandatory background systemd daemon (`vgn-hubd`) in this phase (kept as a clean future Phase 2 on top of `DeviceController`).

### Anti-Goals
- Breaking existing CLI flags/JSON schemas (`vgn-hub status`, `vgn-hub battery --waybar`, backup JSON v1).
- Adding build toolchains (`node`, `npm`, `vite`, `pip` runtime deps).
- Running mutating HID commands against live hardware during automated tests.

## 3. Constraints
- Python `>= 3.11` stdlib only for all non-GUI modules (`vgn_hub/controller.py`, `transport.py`, `protocols/`, `config.py`, `cli.py`).
- All hardware/protocol behavior verified via mock transports in `unittest` (Linux CI on Python 3.11–3.13 without PyGObject).
- Frontend stays vanilla HTML/CSS/ES modules served via `file://` or `user_content_manager` IPC (note: verify WebKitGTK6 `file://` ES module behavior; keep fallback/clean script split if `file://` CORS blocks `type="module"`).

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **A — In-place Backend Actor + 2.4GHz First-Class + UI Perf** | Dedicated single-thread `DeviceController`, Linux netlink hotplug, sleep/wake recovery, adaptive dongle poll, runtime battery cache, incremental DOM + blur reduction. | Keeps WebKitGTK6 (~150–250MB while GUI is open), no background profile auto-switching when GUI is closed. | **Picked** — Best ROI, keeps zero-dep & Dark Glass UI, directly fixes 2.4GHz + smoothness pain points. |
| **B — Background Daemon (`vgn-hubd` over Unix socket)** | All of A + persistent systemd user daemon holding `/dev/hidraw*`. | Adds service lifecycle & socket IPC complexity; overkill unless user wants desktop low-battery alerts or per-app auto-profile switching. | Deferred as optional Phase 2 (made easy because A isolates `DeviceController`). |
| **C — Pure GTK4 / Libadwaita Rewrite** | Drop WebKitGTK6 completely for native GTK4 widgets. | Lowest RAM (~40MB) and native 144Hz, but huge rewrite effort and loses rich Wallpaper Studio / Glassmorphism UI. | Rejected for now. |

---

## 5. Architecture & Detailed Design

### Phase 1 — Backend Core: `DeviceController` (Single-Thread HID Actor)
Introduce a pure-stdlib `vgn_hub/controller.py` that owns the entire hardware lifecycle so `gui.py` becomes a thin UI bridge (and `controller.py` is 100% unit-testable without PyGObject):

- **Single worker thread + command queue:**
  - All HID reads/writes execute sequentially on one dedicated thread — eliminates thread-per-IPC spawning and cross-lock `_last_state` races.
  - **Latest-wins coalescing** for high-frequency actions keyed by coalesce key:
    - `set_current_dpi`, `set_dpi_stage:<idx>`, `set_dpi_color:<idx>`, `set_sensor_rotation`.
    - Superseded pending requests resolve cleanly with a coalesced/superseded status or latest state so sliders never backlog the 2.4GHz dongle.
- **Explicit Connection State Machine:**
  - States: `disconnected` → `connecting` → `ready` ↔ `sleeping`.
  - Emits structured callbacks (`on_state_change`, `on_connection_change`, `on_battery`, `on_dpi_changed`) to `gui.py`.
- **2.4GHz Sleep / Wake Auto-Recovery:**
  - When `get_battery()` or a command detects `is_sleep=True`, transition cleanly to `sleeping` (keep last known `MouseState` visible in UI with a non-intrusive "Sleeping — move mouse to wake" indicator instead of wiping the screen or throwing an error dialog).
  - While `sleeping`, poll lightweight dongle status (`0xF7`) at a gentle cadence (e.g. every `2–3s` while GUI window is focused/open, or immediately on hardware DPI event). As soon as `status[4] == 0` (awake), transition back to `ready` and resync state automatically.

### Phase 2 — 2.4GHz Protocol & Transport Optimizations
1. **Adaptive Dongle Polling (`vgn_hub/protocols/ry_mouse.py`):**
   - Replace flat `0.03s` upfront sleep in `_get_dongle_data()` with stepped backoff: `(0.008, 0.012, 0.020, 0.030, ...)` — preserves total timeout budget while cutting typical 2.4GHz round-trip time by ~30–50%.
   - Cache static session fields (`firmware`, `dongle_firmware`) on `RyMouseClient` once read, skipping redundant reads on `set_profile` / `refresh` (cleared on reconnect or `restore_factory`).
   - Tighten unnecessary inter-command `0.015s` sleeps on wired USB while keeping safe margins on 2.4GHz.
2. **Linux Netlink Hotplug Watcher (`vgn_hub/transport.py`):**
   - Pure-stdlib `socket.socket(socket.AF_NETLINK, socket.SOCK_DGRAM, socket.NETLINK_KOBJECT_UEVENT)` listener (graceful fallback if unavailable in restricted sandboxes).
   - Filters `SUBSYSTEM=hidraw` `add`/`remove` events, debounces `350ms` (USB enumeration settles across multiple hidraw interfaces), re-runs `discover_devices()`, and notifies `DeviceController`.
   - Seamlessly handles **Wired ↔ 2.4GHz switching** (e.g. plugging in USB to charge, unplugging back to dongle) and automatically restarts the `vgn-dpi-events` listener thread.
3. **Runtime Battery Cache (`vgn_hub/config.py` + `cli.py`):**
   - When GUI or CLI successfully reads battery, atomically write `$XDG_RUNTIME_DIR/vgn-hub-battery.json` (`timestamp`, `vid_pid`, `battery_info`).
   - `vgn-hub battery --waybar` (optional `--no-cache` flag to force live read) can serve cached telemetry if fresher than `15s` and matching the active hidraw node — avoiding `flock` contention with an open GUI.

### Phase 3 — Frontend Smoothness & Maintainability
1. **Targeted DOM Patching (`vgn_hub/web/`):**
   - Add fine-grained patchers for:
     - Active DPI stage selection & bottom-view LED glow (no full page `innerHTML` rebuild).
     - Sidebar telemetry (battery %, connection/sleep pill, active DPI badge).
     - Toggle switches & Sensor Rotation dial.
   - Keep full page render only when actually switching pages/views (`lobby` ↔ `app`, changing tabs, profile switch).
2. **WebKitGTK6 GPU / Compositor Lightening (`vgn_hub/web/style.css`):**
   - Audit and trim nested `backdrop-filter: blur(22px..24px)` layers (keep blur on primary surface or lower radius `10–14px`, disable blur on small child cards/badges and during drag).
   - Ensure `solid` theme has zero `backdrop-filter` cost and add a lightweight "Low-GPU / Crisp" behavior automatically when blur is `0`.
3. **Modularize Frontend JS:**
   - Split `app.js` (2,066 LOC) into focused files under `vgn_hub/web/js/` (`rpc.js`, `state.js`, `render_lobby.js`, `render_dpi.js`, `render_keys.js`, `render_macro.js`, `render_perf.js`, `render_system.js`, `main.js`) loaded cleanly via `<script defer>` (guaranteed zero `file://` CORS issues in WebKitGTK6, zero npm/bundler).

---

## 6. Verification Plan
- **Unit tests (mock transports, pure stdlib, zero live writes):**
  - `tests/test_controller.py`: Worker serialization, slider coalescing, `ready` ↔ `sleeping` ↔ `ready` auto-wake recovery, hotplug disconnect/reconnect state transitions.
  - `tests/test_ry_protocol.py`: Adaptive dongle poll timing, firmware/dongle cache reuse across profile switches & invalidation on factory reset.
  - `tests/test_cli_and_registry.py`: Runtime battery cache freshness/expiry and `--no-cache` behavior.
- **GUI smoke test:** `./vgn-hub-gui --smoke-test` (demo mode) + manual check in `--demo` for targeted DOM updates and modular JS loading.
- **Read-only live hardware sanity check (only if user requests):** `vgn-hub status` and `vgn-hub battery --waybar`.

## 7. Open Decisions Left to Builder
- Exact debounce window (`300–400ms`) for netlink uevent bursts during USB re-enumeration.
- Exact stepped backoff array for `_get_dongle_data()` within the existing total retry timeout budget.
- Exact CSS blur radii in Glass mode so visual quality stays close to current screenshots while cutting GPU overhead.

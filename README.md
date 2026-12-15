<div align="center">

<img src="vgn_hub/web/assets/dragonfly3-top.png" alt="VGN Dragonfly 3 Ultra" height="156" />

# 🖱️ VGN Hub Linux

**Native Linux Pro Esports Command Center (GTK4 + Libadwaita + WebKitGTK6 Dark Glass) & HID CLI for VGN Dragonfly 3 Ultra (`PAW3950 EXTREME`) and `vgn-ry-mouse` siblings** — talks directly to `/dev/hidraw*` using pure Python stdlib, tuned for **2.4GHz wireless**, with **zero external `pip` or `npm` dependencies**.

<p>
  <a href="https://github.com/hoangtl2/vgn-hub-linux/actions/workflows/test.yml">
    <img src="https://github.com/hoangtl2/vgn-hub-linux/actions/workflows/test.yml/badge.svg" alt="CI Tests" />
  </a>
  <img src="https://img.shields.io/badge/python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white" alt="Python 3.11+" />
  <img src="https://img.shields.io/badge/UI-GTK4%20%C2%B7%20WebKitGTK6-4A86CF?style=flat-square&logo=gtk&logoColor=white" alt="GTK4 WebKitGTK6" />
  <img src="https://img.shields.io/badge/2.4GHz-8000Hz%20%C2%B7%20Netlink%20Hotplug-ff1744?style=flat-square" alt="2.4GHz 8000Hz Ready" />
  <img src="https://img.shields.io/badge/dependencies-Zero%20pip%20%2F%20npm-10b981?style=flat-square" alt="Zero pip or npm" />
  <img src="https://img.shields.io/badge/tests-49%20Unit%20%2B%205%20JS%20Smoke-0ea5e9?style=flat-square" alt="Tests" />
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-8b5cf6?style=flat-square" alt="MIT License" />
  </a>
</p>

<p>
  <a href="#screenshots">🖼️ Screenshots</a> ·
  <a href="#cockpit">⚡ 3-Tier Cockpit</a> ·
  <a href="#features">✨ Features</a> ·
  <a href="#shortcuts">⌨️ Shortcuts</a> ·
  <a href="#devices">🖱️ Devices</a> ·
  <a href="#install">📦 Install</a> ·
  <a href="#usage">🚀 CLI & Waybar</a> ·
  <a href="#architecture">🏗️ Architecture</a>
</p>

</div>

---

<a id="screenshots"></a>
## 🖼️ Interface Showcase

| ⚡ Performance — APEX OVERDRIVE & VGN Mecha-Blade Aura | 🏠 Device Lobby & Wallpaper Studio |
|---|---|
| ![APEX OVERDRIVE Performance](docs/screenshots/04-performance-apex.png) | ![Device Lobby & Wallpaper Studio](docs/screenshots/01-lobby-wallpaper.png) |
| **🎯 DPI Optical Scan Lab & Live LED** | **🖱️ Key Binding — Circuit Signal Stage** |
| ![DPI Optical Scan Lab](docs/screenshots/03-dpi.png) | ![Key Binding Circuit Signal Stage](docs/screenshots/02-keybinding.png) |
| **🧭 Sensor Rotation — Gyro Axis Alignment** | **🔍 Command Palette (`Ctrl+K`) & Sensor Micro-Diagrams** |
| ![Sensor Rotation Gyro Arena](docs/screenshots/05-rotation.png) | ![Command Palette and Sensor Params](docs/screenshots/06-command-palette.png) |

> [!TIP]
> Explore the full interface — including the realtime **Canvas 2D VGN Mecha-Blade Aura**, **`Ctrl+K` Command Palette**, and **Hardware Lab** — without a physical mouse attached using `vgn-hub-gui --demo`.

---

<a id="cockpit"></a>
## ⚡ 3-Tier Hardware Cockpit & VGN Mecha-Blade Aura

The entire application adapts in-place to your mouse's live optical scan rate and latency mode while keeping **100% full-width Wallpaper Studio** and lightweight GPU compositing on WebKitGTK6:

| ❄️ Basic Mode — *Cryo-Silicon* | 🔥 Supreme Competitive — *Fiery Crimson* | ⚡ APEX OVERDRIVE — *Crimson Chrome* |
|---|---|---|
| <img src="vgn_hub/web/assets/mode-basic-bg.jpg" alt="Basic Mode Cryo-Silicon" width="260" /> | <img src="vgn_hub/web/assets/mode-supreme-bg.jpg" alt="Supreme Competitive Molten Plasma" width="260" /> | **`≥20K FPS` + `Extreme Latency`** |
| **Ice-Cyan & Brushed Silver:** Translucent crystal VGN blade wings, `ECO · SMART` topbar badge, optimized for daily work and long 2.4GHz battery life. | **Fiery VGN Mecha-Blades:** Official serrated VGN dragonfly blade geometry with additive crimson glow, sweeping titanium sword-glint, and 2.5D parallax ghost wings. | **Flagship Synergy Tier:** Full 96% wingspan anodized crimson-chrome inferno, `APEX · 20K + EXTREME` badge, quick Extreme toggle beside the mouse, and 600ms ignition burst. |

---

<a id="features"></a>
## ✨ Key Features

### 🎨 Pro Esports Command Center UI
- **🔍 Command Palette (`Ctrl+K`) & 🎯 1-Click Battle Loadouts:** Instant obsidian command bar for loadouts, polling rates, quick DPI, custom-named profiles, all 7 pages, backup/restore, and theme toggles; right sidebar includes 3 one-click loadouts (*Esports Max · Daily Pro · Eco 2.4GHz*) that only transmit changed HID settings.
- **📊 2-in-1 Hardware Lab (Performance):**
  - *Polling Rate & Jitter Oscilloscope:* Auto-scaling `1K / 2K / 4K / 8K` reference grid, glowing gradient waveform, and live **Current Hz**, **Peak Hz**, and **Jitter (`±ms`)** computed via `getCoalescedEvents()`.
  - *Interactive Mini Tracking Arena:* Lightweight `<canvas>` 2D precision target with tier-colored pointer trail, live **Speed (`px/s`)**, and **On-Target `%`** to test DPI, sensor rotation, and Motion Sync right inside the app.
- **🎯 DPI Optical Scan Lab (`50–42,000 DPI`, 1–6 stages):** Piecewise **non-linear slider** (allocating 60% of track width to the `50–3200 DPI` esports range), `±50` steppers, 9 one-click LED color swatches, independent `X / Y` split, and an underside optical laser grid **color-synced live** to the active stage LED.
- **🖱️ Key Binding — Circuit Signal Stage (6 buttons):** Animated luminous signal pulse streaming along vector SVG leader lines from each card to its mouse hotspot, with click/assign ripples and support for Mouse, DPI, Scroll/Tilt, up to 3-key combos, Media/System, Macro, and Disable.
- **🧭 Sensor Rotation (`-90°..+90°`) & Swipe Calibration:** Live rotating dual-axis laser crosshair behind the mouse, interactive rotary dial, plus a **3-swipe natural wrist calibration pad** (`atan2`) with one-click apply.
- **🔧 Sensor Parameters + Reactive SVG Micro-Diagrams:** `LOD (0.7 / 1 / 2mm)`, `Latency (Stable / Extreme)`, `Motion Sync`, `Debounce (1..20ms)`, `Angle Snap`, `Ripple Control`, and `Sleep Timer (10s..10m)` paired with **5 live reactive SVG micro-diagrams** and a built-in **Double-Click / Debounce Tester**.
- **🎹 Macro Studio (16 onboard slots):** Real-delay keyboard & mouse recorder with a 7-bar live **REC equalizer**, proportional **Event Timeline**, and a visual **Timing Preview** playhead (UI-only visualization, never injects OS keystrokes).
- **🏠 Device Lobby, Custom Profile Names & 🖼️ Wallpaper Studio:** Holographic VGN crest with pointer-tracked specular card sheen, 4 shell finishes (*Obsidian / Frost / Sakura / Sunset*), inline renaming for Profiles 1–4 persisted in `config.json`, 6 gradient presets + custom image upload (`PNG/JPG/WEBP/AVIF/BMP/GIF`, up to 30 MB, auto-downscaled `≤2560px`), **Glass / Solid** toggle, and **EN / VI** localization.

### ⚙️ 2.4GHz-First Backend & Reliability
- **🧵 Single-Thread `DeviceController` (HID Actor):** Serializes all `/dev/hidraw*` operations cleanly on a dedicated worker with **latest-wins coalescing** so rapid slider drags never flood a 2.4GHz dongle.
- **📡 2.4GHz Wireless Optimization:** Stepped adaptive dongle polling (`8ms → 12ms → 20ms → 30ms`), per-session firmware metadata caching, and an explicit connection state machine (`ready` / `sleeping` / `disconnected`) with **automatic wake detection & resync**.
- **🔌 Pure-Stdlib Linux Netlink Hotplug (`AF_NETLINK`):** Automatically detects Wired USB ↔ 2.4GHz receiver switches, reconnects cleanly, and restarts the hardware DPI button event listener.
- **🔋 Zero-Contention Runtime Battery Cache:** While the GUI is open, `vgn-hub battery --waybar` reads fresh telemetry (<15s) from `$XDG_RUNTIME_DIR/vgn-hub-battery.json` without contending for `flock` on the dongle (pass `--no-cache` to force a direct hardware read).

---

<a id="shortcuts"></a>
## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+K` *(or `Meta+K`)* | Open **Command Palette** (fuzzy search loadouts, Hz, DPI, profiles, pages & tools) |
| `1` – `7` | Switch editor pages: *Key Binding · DPI · Performance · Macros · Rotation · Parameters · System* |
| `Ctrl+R` | Refresh & resync full device state from hardware |
| `Esc` | Close Command Palette, Wallpaper Studio, or active dialog |

---

<a id="devices"></a>
## 🖱️ Supported Devices

Supports the `vgn-ry-mouse` HID Feature Report protocol family (USB Vendor ID `391d`):

| Device | Sensor | Max DPI | Polling | USB Wired | 2.4GHz Dongle | Status |
|---|---|---|---|---|---|---|
| **VGN Dragonfly 3 Ultra** | `PAW3950 EXTREME` | `42,000` | `8000Hz` | `391d:1028` | `391d:1a25` | ✅ Hardware Verified |
| **VGN Dragonfly F1 V5 Ultra** | `PAW3950 EXTREME` | `42,000` | `8000Hz` | `391d:102f` | `391d:1a2b` | 🧪 Same Protocol |
| **VGN Dragonfly F2 V2 Ultra** | `PAW3950 EXTREME` | `42,000` | `8000Hz` | `391d:1048` | `391d:1a41` | 🧪 Same Protocol |
| **VGN Dragonfly 3 Pro Max** | `PAW3395` | `36,000` | `8000Hz` | `391d:1004` | `391d:1a04` | 🧪 Same Protocol |
| **VGN Dragonfly Y2 V2 Pro Max** | `PAW3395` | `36,000` | `8000Hz` | `391d:1008` | `391d:1a08` | 🧪 Same Protocol |
| **VGN Dragonfly F1 V2 Pro Max** | `PAW3395` | `36,000` | `8000Hz` | `391d:1015` | `391d:1a13` | 🧪 Same Protocol |

> [!NOTE]
> `PAW3950 EXTREME` supports LOD `0.7 / 1 / 2mm`; `PAW3395` supports `1 / 2mm`. Currently supports USB wired and 2.4GHz wireless receivers (Bluetooth mode is not supported).

---

<a id="install"></a>
## 📦 Installation

Requires Linux (`/dev/hidraw*`), **Python `>= 3.11`**, and system **GTK4 + Libadwaita + WebKitGTK6** packages *(GUI only — the CLI runs purely on Python stdlib)*:

| Distro | System Packages |
|---|---|
| 🎩 **Fedora** | `sudo dnf install python3-gobject gtk4 libadwaita webkitgtk6.0` |
| 🏔️ **Arch Linux** | `sudo pacman -S python-gobject gtk4 libadwaita webkitgtk-6.0` |
| 🟠 **Ubuntu / Debian** | `sudo apt install python3-gi gir1.2-gtk-4.0 gir1.2-adw-1 gir1.2-webkit-6.0` |

```bash
git clone https://github.com/hoangtl2/vgn-hub-linux.git
cd vgn-hub-linux
./scripts/install.sh

# Grant non-root hidraw access for VGN devices (VID 391d)
sudo cp packaging/99-vgn-hub.rules /etc/udev/rules.d/99-vgn-hub.rules
sudo udevadm control --reload-rules && sudo udevadm trigger
```

> [!TIP]
> After installing the `udev` rule, **unplug and replug your mouse or 2.4GHz dongle once**. Run `./scripts/uninstall.sh` to remove launchers/symlinks; user settings (profile names, wallpaper, local macro library) live in `~/.config/vgn-hub-linux/`.

---

<a id="usage"></a>
## 🚀 Usage — CLI & Waybar

```bash
# 🖥️ Desktop GUI
vgn-hub-gui                              # Launch GUI (or simply run: vgn-hub)
vgn-hub-gui --demo                       # Interactive demo mode without hardware

# ⌨️ Fast CLI
vgn-hub status                           # Print hardware info, battery, DPI & settings (--json)
vgn-hub battery --waybar                 # Output Waybar JSON (uses fresh runtime cache)
vgn-hub battery --no-cache               # Bypass cache and query hardware directly
vgn-hub profile 1                        # Switch onboard Profile 1..4
vgn-hub dpi set 2 1600 --y 1800 --color "#00e5ff"
vgn-hub polling 4000                     # 125 | 250 | 500 | 1000 | 2000 | 4000 | 8000
vgn-hub angle -12                        # Sensor rotation (-90..90 degrees)
vgn-hub params --lod 0.7 --debounce 4 --sleep 300 --motion-sync on --latency extreme --fps 20k
vgn-hub backup dragonfly-backup.json     # Export / restore: vgn-hub restore <file>
```

<details>
<summary>📖 Full CLI Reference</summary>

| Command | Arguments / Valid Values | Description |
|---|---|---|
| `status` | `--json`, `--device <path>` | Display hardware info, firmware, battery, DPI, and active profile state |
| `battery` | `--waybar`, `--json`, `--no-cache`, `--device <path>` | Read mouse battery level (Waybar JSON & runtime cache aware) |
| `profile` | `[1\|2\|3\|4]`, `--device <path>` | Read or switch active onboard profile (1–4) |
| `dpi` | `list` \| `active <1..6>` \| `count <1..6>` \| `set <1..6> <val> [--y <val>] [--color <#RRGGBB>]` | Manage DPI stages, X/Y split, and stage LED colors |
| `polling` | `[125\|250\|500\|1000\|2000\|4000\|8000]` | Read or set USB / 2.4GHz polling rate (Hz) |
| `angle` | `[-90..90]` | Read or set sensor rotation angle in degrees |
| `params` | `--lod [0.7\|1\|2]`, `--debounce [1\|2\|3\|4\|8\|15\|20]`, `--sleep [10\|30\|60\|120\|300\|600]`, `--motion-sync`, `--angle-snap`, `--ripple [on\|off]`, `--latency [stable\|extreme]`, `--fps [basic\|20k]` | Read or configure sensor parameters and wireless sleep timer |
| `backup` / `restore` | `<file>`, `--device <path>` | Export or restore complete profile configuration JSON |
| `gui` | `--demo`, `--smoke-test` | Launch the GTK4 + WebKitGTK6 GUI (demo or automated smoke test) |

</details>

### 📊 Waybar Integration (`~/.config/waybar/config.jsonc`)

```jsonc
"custom/vgn-mouse": {
  "exec": "vgn-hub battery --waybar",
  "return-type": "json",
  "interval": 30
}
```

*(The GUI's **System & Backup** page also includes a one-click **Copy Config** button along with hardware diagnostics and shortcut hints.)*

---

<a id="architecture"></a>
## 🏗️ Architecture & 🧪 Testing

```text
vgn-hub-linux/
├── vgn-hub / vgn-hub-gui       # CLI & GUI launchers
├── vgn_hub/
│   ├── registry.py             # VID:PID DeviceSpec registry (PAW3950 EXTREME / PAW3395)
│   ├── transport.py            # /dev/hidraw* ioctl, flock, DPI event listener & Netlink hotplug
│   ├── controller.py           # Single-thread HID Actor: coalescing, sleep/wake & hotplug recovery
│   ├── keycodes.py             # USB HID keycodes & button binding codec
│   ├── config.py               # Pure-stdlib JSON config, profile names, Wallpaper Studio & battery cache
│   ├── cli.py / gui.py         # CLI & GTK4 + WebKitGTK6 coroutine IPC host + DemoMouseSession
│   ├── protocols/              # Protocol family implementations (base.py, ry_mouse.py)
│   └── web/                    # Vanilla HTML/CSS/SVG + 12 deferred JS modules in web/js/ + assets/
├── packaging/ & scripts/       # udev rule, .desktop launcher, install.sh & uninstall.sh
└── docs/ & tests/              # Screenshots, design specs, 49 Python unit tests & 5 Node smoke suites
```

The frontend in `vgn_hub/web/` communicates directly over WebKitGTK's `user_content_manager` IPC (no local HTTP port opened) and loads 12 modular vanilla JS files via `<script defer>` with zero bundler. All backend and protocol modules (`controller.py`, `transport.py`, `protocols/`, `config.py`) are pure Python stdlib so unit tests and CI run cleanly without `PyGObject` or physical hardware.

```bash
python3 -m unittest discover -s tests -v       # 49 pure-stdlib Python unit tests
for f in tests/smoke_*.js; do node "$f"; done  # 5 Node DOM smoke suites for the UI
./vgn-hub-gui --smoke-test                     # GTK4 + WebKitGTK6 demo window smoke test
```

GitHub Actions CI ([`.github/workflows/test.yml`](.github/workflows/test.yml)) runs automatically across Python **3.11**, **3.12**, and **3.13**.

---

## 📄 License

[MIT License](LICENSE) · [CHANGELOG.md](CHANGELOG.md)

<div align="center">

<img src="vgn_hub/web/assets/dragonfly3-top.png" alt="VGN Dragonfly 3 Ultra" height="156" />

# 🖱️ VGN Hub Linux

**Pro Esports Command Center (GTK4 + Libadwaita + WebKitGTK6 Dark Glass) & CLI thuần Linux cho chuột VGN Dragonfly 3 Ultra (`PAW3950 EXTREME`) và họ `vgn-ry-mouse`** — giao tiếp trực tiếp `/dev/hidraw*` bằng Python stdlib, tối ưu chuyên sâu cho **2.4GHz**, **không cần `pip` hay `npm` ngoài**.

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
  <a href="#demo">🖼️ Demo</a> ·
  <a href="#cockpit">⚡ 3-Tier Cockpit</a> ·
  <a href="#features">✨ Tính năng</a> ·
  <a href="#shortcuts">⌨️ Phím tắt</a> ·
  <a href="#devices">🖱️ Thiết bị</a> ·
  <a href="#install">📦 Cài đặt</a> ·
  <a href="#usage">🚀 CLI & Waybar</a> ·
  <a href="#architecture">🏗️ Kiến trúc</a>
</p>

</div>

---

<a id="demo"></a>
## 🖼️ Demo giao diện

| 🏠 Device Lobby & Wallpaper Studio | 🖱️ Gán nút (Circuit Signal Stage) |
|---|---|
| ![Device Lobby & Wallpaper Studio](docs/screenshots/01-lobby-wallpaper.png) | ![Key Binding](docs/screenshots/02-keybinding.png) |
| **🎯 DPI Optical Scan Lab & Live LED** | **🧭 Xoay cảm biến & Swipe Calibration** |
| ![DPI Settings](docs/screenshots/03-dpi.png) | ![Sensor Rotation](docs/screenshots/04-rotation.png) |

> [!TIP]
> Trải nghiệm ngay toàn bộ giao diện — bao gồm **Canvas 2D VGN Mecha-Blade Aura**, **`Ctrl+K` Command Palette** và **Hardware Lab** — mà không cần cắm chuột bằng lệnh `vgn-hub-gui --demo`.

---

<a id="cockpit"></a>
## ⚡ 3-Tier Hardware Cockpit & VGN Mecha-Blade Aura

Giao diện toàn app chuyển đổi mượt tại chỗ theo đúng chế độ cảm biến và độ trễ của chuột — giữ **Wallpaper Studio full-width 100%** và tối ưu GPU cho WebKitGTK6:

| ❄️ Basic Mode — *Cryo-Silicon* | 🔥 Supreme Competitive — *Fiery Crimson* | ⚡ APEX OVERDRIVE — *Crimson Chrome* |
|---|---|---|
| <img src="vgn_hub/web/assets/mode-basic-bg.jpg" alt="Basic Mode Cryo-Silicon" width="260" /> | <img src="vgn_hub/web/assets/mode-supreme-bg.jpg" alt="Supreme Competitive Molten Plasma" width="260" /> | **`≥20K FPS` + `Extreme Latency`** |
| **Năng lượng xanh băng – bạc ánh kim:** Cánh kiếm VGN pha lê xanh băng, pill topbar `ECO · SMART`, tiết kiệm pin cho công việc hằng ngày. | **Cánh kiếm VGN đỏ rực:** Đa giác cánh kiếm răng cưa từ logo VGN + lõi lửa `#ff0033` + vệt *titanium sword-glint* + cánh ảo 2.5D parallax. | **Mở khóa tầng tối thượng:** Sải cánh 96% chrome đỏ-trắng rực cháy, pill `APEX · 20K + EXTREME`, nút bật nhanh ngay cạnh chuột & ignition burst 600ms. |

---

<a id="features"></a>
## ✨ Tính năng nổi bật

### 🎨 Giao diện & Công cụ Thực chiến (Pro Command Center)
- **🔍 Command Palette (`Ctrl+K`) & 🎯 1-Click Battle Loadouts:** Bật bảng lệnh nhanh kính obsidian ở mọi màn hình để tìm/áp dụng tức thì Loadout, Polling Rate, DPI, Profile theo tên tùy chỉnh, chuyển 7 tab hay sao lưu JSON; cột phải tích hợp 3 thẻ 1-click (*Esports Max · Daily Pro · Eco 2.4GHz*) chỉ ghi phần tham số thay đổi.
- **📊 Hardware Lab 2-in-1 (Hiệu năng):**
  - *Polling Rate & Jitter Oscilloscope:* Lưới chuẩn `1K / 2K / 4K / 8K`, sóng gradient sáng + đo trực tiếp **Current Hz**, **Peak Hz** và **Jitter `±ms`** qua `getCoalescedEvents()`.
  - *Interactive Mini Tracking Arena:* Sân khấu `<canvas>` 2D có mục tiêu reticle di chuyển + vệt sáng đổi màu theo tầng, đo tốc độ `px/s` và tỷ lệ bám mục tiêu `%` để test ngay DPI, góc xoay & Motion Sync trong app.
- **🎯 DPI Optical Scan Lab (`50–42,000 DPI`, 1–6 nấc):** Thanh trượt **phi tuyến** (dải Esports `50–3200 DPI` chiếm 60% chiều dài), nút bước nhỏ `-50 / +50`, 9 swatch màu LED 1-click, tách trục `X / Y`, và lưới quét quang học mặt đáy **đổi màu LIVE** theo LED từng nấc.
- **🖱️ Gán nút (Circuit Signal Stage — 6 nút):** 6 đường nối vector SVG có xung tín hiệu sáng chạy động vào hotspot đang chọn, hiệu ứng ripple khi bấm nút chuột vật lý hoặc gán chức năng (Chuột, DPI, Cuộn/Nghiêng, Tổ hợp ≤3 phím, Media/System, Macro, Disable).
- **🧭 Xoay cảm biến (`-90°..+90°`) & Swipe Calibration:** Tâm ngắm trục X/Y laser xoay realtime sau thân chuột, núm xoay vạch chia, cộng chế độ **quẹt ngang 3 lần** tự tính góc cầm cổ tay tự nhiên (`atan2`) và áp dụng 1-click.
- **🔧 Thông số cảm biến + Biểu đồ SVG vi mô:** `LOD (0.7 / 1 / 2mm)`, `Latency (Stable / Extreme)`, `Motion Sync`, `Debounce (1..20ms)`, `Angle Snap`, `Ripple Control`, `Sleep Timer (10s..10m)` kèm **5 biểu đồ SVG tương tác thật** + **Double-Click / Debounce Tester**.
- **🎹 Macro Studio (16 slot):** Ghi phím/chuột kèm độ trễ thực tế, sóng **REC equalizer 7 thanh**, thanh **Timeline trực quan** + nút **Xem nhịp (Preview)** quét playhead mô phỏng độ trễ (không gửi phím ra hệ thống).
- **🏠 Device Lobby, Đổi tên Profile 1–4 & 🖼️ Wallpaper Studio:** Huy hiệu cánh kiếm VGN mini + ánh specular theo con trỏ, đổi 4 màu vỏ (*Obsidian / Frost / Sakura / Sunset*), đặt tên riêng cho Profile 1–4 lưu `config.json`, 6 nền gradient + ảnh tùy chỉnh (`PNG/JPG/WEBP/AVIF/BMP/GIF`, ≤30 MB, tự downscale `≤2560px`), chuyển **Glass / Solid** và **VI / EN**.

### ⚙️ Kiến trúc Backend 2.4GHz & Độ ổn định
- **🧵 `DeviceController` 1 luồng (HID Actor):** Tuần tự hóa toàn bộ thao tác `/dev/hidraw*` qua hàng đợi, gộp lệnh mới nhất (*latest-wins coalescing*) khi kéo slider DPI / LED / Rotation để không bao giờ nghẽn dongle 2.4GHz.
- **📡 Tối ưu 2.4GHz chuyên sâu:** Adaptive dongle polling (`8ms → 12ms → 20ms → 30ms`), cache firmware theo phiên, và vòng đời kết nối rõ ràng (`ready` / `sleeping` / `disconnected`) **tự phát hiện & đồng bộ lại khi chuột thức dậy**.
- **🔌 Linux Netlink Hotplug (`AF_NETLINK`):** Tự phát hiện rút/cắm cáp USB ↔ receiver 2.4GHz, tự kết nối lại và khởi động lại luồng lắng nghe nút DPI vật lý.
- **🔋 Runtime Battery Cache cho Waybar:** Khi GUI đang mở, `vgn-hub battery --waybar` đọc cache tươi (<15s) tại `$XDG_RUNTIME_DIR/vgn-hub-battery.json` mà không tranh `flock` với dongle (thêm `--no-cache` nếu muốn đọc trực tiếp).

---

<a id="shortcuts"></a>
## ⌨️ Phím tắt nhanh trong GUI

| Phím tắt | Tác dụng |
|---|---|
| `Ctrl+K` *(hoặc `Meta+K`)* | Mở **Command Palette** (tìm nhanh Loadout, Hz, DPI, Profile, tab & công cụ) |
| `1` – `7` | Chuyển nhanh 7 mục: *Gán nút · DPI · Hiệu năng · Macro · Xoay cảm biến · Thông số · Hệ thống* |
| `Ctrl+R` | Đồng bộ lại trạng thái trực tiếp từ chuột |
| `Esc` | Đóng Command Palette, Wallpaper Studio hoặc hộp thoại đang mở |

---

<a id="devices"></a>
## 🖱️ Thiết bị hỗ trợ

Hỗ trợ họ giao thức `vgn-ry-mouse` (Vendor ID `391d`):

| Thiết bị | Sensor | DPI tối đa | Polling | USB Wired | Dongle 2.4GHz | Trạng thái |
|---|---|---|---|---|---|---|
| **VGN Dragonfly 3 Ultra** | `PAW3950 EXTREME` | `42,000` | `8000Hz` | `391d:1028` | `391d:1a25` | ✅ Đã kiểm chứng |
| **VGN Dragonfly F1 V5 Ultra** | `PAW3950 EXTREME` | `42,000` | `8000Hz` | `391d:102f` | `391d:1a2b` | 🧪 Cùng giao thức |
| **VGN Dragonfly F2 V2 Ultra** | `PAW3950 EXTREME` | `42,000` | `8000Hz` | `391d:1048` | `391d:1a41` | 🧪 Cùng giao thức |
| **VGN Dragonfly 3 Pro Max** | `PAW3395` | `36,000` | `8000Hz` | `391d:1004` | `391d:1a04` | 🧪 Cùng giao thức |
| **VGN Dragonfly Y2 V2 Pro Max** | `PAW3395` | `36,000` | `8000Hz` | `391d:1008` | `391d:1a08` | 🧪 Cùng giao thức |
| **VGN Dragonfly F1 V2 Pro Max** | `PAW3395` | `36,000` | `8000Hz` | `391d:1015` | `391d:1a13` | 🧪 Cùng giao thức |

> [!NOTE]
> `PAW3950 EXTREME` hỗ trợ LOD `0.7 / 1 / 2mm`, `PAW3395` hỗ trợ `1 / 2mm`; hiện chỉ hỗ trợ dây USB & receiver 2.4GHz (chưa hỗ trợ Bluetooth).

---

<a id="install"></a>
## 📦 Cài đặt

Yêu cầu Linux (`/dev/hidraw*`), **Python `>= 3.11`** và gói hệ thống **GTK4 + Libadwaita + WebKitGTK6** *(chỉ cần cho GUI; CLI chạy thuần Python stdlib)*:

| Distro | Lệnh cài đặt gói |
|---|---|
| 🎩 **Fedora** | `sudo dnf install python3-gobject gtk4 libadwaita webkitgtk6.0` |
| 🏔️ **Arch Linux** | `sudo pacman -S python-gobject gtk4 libadwaita webkitgtk-6.0` |
| 🟠 **Ubuntu / Debian** | `sudo apt install python3-gi gir1.2-gtk-4.0 gir1.2-adw-1 gir1.2-webkit-6.0` |

```bash
git clone https://github.com/hoangtl2/vgn-hub-linux.git
cd vgn-hub-linux
./scripts/install.sh

# Cấp quyền udev cho thiết bị VGN (VID 391d) để chạy không cần sudo
sudo cp packaging/99-vgn-hub.rules /etc/udev/rules.d/99-vgn-hub.rules
sudo udevadm control --reload-rules && sudo udevadm trigger
```

> [!TIP]
> Sau khi nạp `udev` rule, hãy **rút chuột/dongle ra cắm lại 1 lần**. Gỡ cài đặt bằng `./scripts/uninstall.sh`; cấu hình người dùng (tên Profile, Wallpaper, Macro) lưu tại `~/.config/vgn-hub-linux/`.

---

<a id="usage"></a>
## 🚀 Sử dụng CLI & Tích hợp Waybar

```bash
# 🖥️ Giao diện đồ họa
vgn-hub-gui                              # Mở GUI (hoặc chạy: vgn-hub)
vgn-hub-gui --demo                       # Chế độ Demo không cần cắm chuột

# ⌨️ CLI nhanh
vgn-hub status                           # Xem thông tin & trạng thái chuột (--json)
vgn-hub battery --waybar                 # Đọc % pin JSON cho Waybar (tận dụng runtime cache)
vgn-hub battery --no-cache               # Bỏ qua cache, đọc trực tiếp từ phần cứng
vgn-hub profile 1                        # Chuyển Profile 1..4
vgn-hub dpi set 2 1600 --y 1800 --color "#00ff88"
vgn-hub polling 4000                     # 125 | 250 | 500 | 1000 | 2000 | 4000 | 8000
vgn-hub angle -5                         # Xoay cảm biến (-90..90)
vgn-hub params --lod 0.7 --debounce 4 --sleep 300 --motion-sync on --latency extreme --fps 20k
vgn-hub backup dragonfly-backup.json     # Sao lưu / khôi phục: vgn-hub restore <file>
```

<details>
<summary>📖 Bảng tham số CLI đầy đủ</summary>

| Lệnh | Tham số / Giá trị hợp lệ | Mô tả |
|---|---|---|
| `status` | `--json`, `--device <path>` | Xem thông tin phần cứng, pin, DPI và cấu hình |
| `battery` | `--waybar`, `--json`, `--no-cache`, `--device <path>` | Đọc % pin chuột (hỗ trợ Waybar & runtime cache) |
| `profile` | `[1\|2\|3\|4]`, `--device <path>` | Xem hoặc chuyển Profile 1–4 |
| `dpi` | `list` \| `active <1..6>` \| `count <1..6>` \| `set <1..6> <val> [--y <val>] [--color <#RRGGBB>]` | Quản lý các nấc DPI & màu LED |
| `polling` | `[125\|250\|500\|1000\|2000\|4000\|8000]` | Xem hoặc đặt Polling Rate (Hz) |
| `angle` | `[-90..90]` | Xem hoặc đặt góc xoay cảm biến |
| `params` | `--lod [0.7\|1\|2]`, `--debounce [1\|2\|3\|4\|8\|15\|20]`, `--sleep [10\|30\|60\|120\|300\|600]`, `--motion-sync`, `--angle-snap`, `--ripple [on\|off]`, `--latency [stable\|extreme]`, `--fps [basic\|20k]` | Xem hoặc chỉnh thông số cảm biến & thời gian ngủ |
| `backup` / `restore` | `<file>`, `--device <path>` | Xuất hoặc khôi phục cấu hình JSON |
| `gui` | `--demo`, `--smoke-test` | Mở GUI (hoặc mô phỏng / smoke test) |

</details>

### 📊 Tích hợp Waybar (`~/.config/waybar/config.jsonc`)

```jsonc
"custom/vgn-mouse": {
  "exec": "vgn-hub battery --waybar",
  "return-type": "json",
  "interval": 30
}
```

*(Trong GUI mục **Hệ thống & Sao lưu** có nút **Sao chép cấu hình** Waybar 1-click kèm bảng chẩn đoán phần cứng & danh sách phím tắt.)*

---

<a id="architecture"></a>
## 🏗️ Kiến trúc & 🧪 Kiểm thử

```text
vgn-hub-linux/
├── vgn-hub / vgn-hub-gui       # Wrapper CLI & GUI
├── vgn_hub/
│   ├── registry.py             # Khai báo DeviceSpec theo VID:PID (PAW3950 EXTREME / PAW3395)
│   ├── transport.py            # /dev/hidraw* ioctl, flock, DPI event listener & Netlink hotplug
│   ├── controller.py           # Single-thread HID Actor: coalescing, sleep/wake & hotplug recovery
│   ├── keycodes.py             # Mã phím HID & mã hóa/giải mã gán nút
│   ├── config.py               # Helper stdlib: config JSON, tên Profile, Wallpaper Studio & battery cache
│   ├── cli.py / gui.py         # CLI & Host GTK4 + WebKitGTK6 coroutine IPC + DemoMouseSession
│   ├── protocols/              # Giao thức tách theo dòng sản phẩm (base.py, ry_mouse.py)
│   └── web/                    # Frontend thuần HTML/CSS/SVG + 12 module trong web/js/ + assets/
├── packaging/ & scripts/       # udev rule, .desktop launcher, install.sh & uninstall.sh
└── docs/ & tests/              # Ảnh demo, design specs, 49 Python unit test & 5 Node JS smoke suites
```

Frontend `vgn_hub/web/` giao tiếp trực tiếp qua `user_content_manager` IPC (không mở cổng HTTP) và được tách thành 12 file JS thuần (`<script defer>`, không cần bundler); toàn bộ lớp backend (`controller.py`, `transport.py`, `protocols/`, `config.py`) chạy thuần Python stdlib để unit test và CI vận hành không cần `PyGObject` hay phần cứng thật.

```bash
python3 -m unittest discover -s tests -v    # 49 unit test thuần Python stdlib
for f in tests/smoke_*.js; do node "$f"; done  # 5 bộ Node DOM smoke test cho UI
./vgn-hub-gui --smoke-test                  # Smoke test mở cửa sổ GTK4 + WebKitGTK6 (demo)
```

GitHub Actions CI ([`.github/workflows/test.yml`](.github/workflows/test.yml)) kiểm thử tự động trên Python **3.11**, **3.12** và **3.13**.

---

## 📄 Giấy phép

[MIT License](LICENSE) · [CHANGELOG.md](CHANGELOG.md)

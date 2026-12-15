"""Native GTK4 + WebKitGTK6 desktop GUI host for VGN Hub Linux."""

from __future__ import annotations

import copy
import json
import sys
from collections.abc import Generator
from concurrent.futures import Future, ThreadPoolExecutor
from dataclasses import asdict
from pathlib import Path
from typing import Any

import gi

gi.require_version("Gtk", "4.0")
gi.require_version("Adw", "1")
gi.require_version("WebKit", "6.0")
gi.require_version("JavaScriptCore", "6.0")
from gi.repository import Adw, Gdk, Gio, GLib, Gtk, JavaScriptCore, WebKit  # noqa: E402

from . import APP_ID, APP_NAME, __version__
from .config import (
    ALLOWED_WALLPAPER_SUFFIXES,
    CONFIG_DIR,
    CONFIG_FILE,
    MAX_WALLPAPER_BYTES,
    MOUSE_FINISHES,
    WALLPAPER_DIR,
    WALLPAPER_PRESET_IDS,
    _clear_custom_wallpaper_files,
    _default_config,
    _default_wallpaper,
    _install_custom_wallpaper,
    _load_config,
    _normalize_profile_names,
    _normalize_wallpaper,
    _save_config,
    _serialize_device,
)
from .keycodes import (
    DEFAULT_BUTTON_SLOTS,
    HID_KEY_LABELS,
    PREDEFINED_ACTIONS,
    decode_binding_bytes,
    encode_binding,
)
from .controller import DeviceController
from .protocols import ProtocolError
from .protocols.base import (
    ButtonBinding,
    DpiStage,
    MacroEvent,
    MacroSlot,
    MouseState,
)
from .registry import list_supported_models
from .transport import TransportError

WEB_DIR = Path(__file__).resolve().parent / "web"

GTK_CSS = """
window.vgn-glass {
    background-color: rgba(14, 10, 20, 0.20);
}
window.vgn-solid {
    background-color: #111218;
}
"""


class DemoMouseSession:
    """In-memory Dragonfly 3 Ultra simulator when running --demo or offline preview."""

    def __init__(self) -> None:
        self._profile = 0
        self._profiles: list[dict[str, Any]] = [self._make_default_profile(i) for i in range(4)]

    @staticmethod
    def _make_default_profile(profile_idx: int) -> dict[str, Any]:
        buttons = []
        defaults = [
            (0, "left", "Left Click", "Nút trái", (1, 0, 240, 0)),
            (1, "right", "Right Click", "Nút phải", (1, 0, 241, 0)),
            (2, "middle", "Middle Click", "Nút giữa (Cuộn)", (1, 0, 242, 0)),
            (3, "forward", "Forward", "Nút tiến (Bên hông)", (1, 0, 244, 0)),
            (4, "backward", "Backward", "Nút lùi (Bên hông)", (1, 0, 243, 0)),
            (5, "dpi", "DPI Button", "Nút DPI (Mặt đáy)", (20, 0, 0, 0)),
        ]
        for slot, name, lbl_en, lbl_vi, raw4 in defaults:
            dec = decode_binding_bytes(raw4)
            buttons.append(
                ButtonBinding(
                    slot=slot,
                    name=name,
                    label_en=lbl_en,
                    label_vi=lbl_vi,
                    kind=str(dec["kind"]),
                    action_id=str(dec["action_id"]),
                    action_label_en=str(dec["label_en"]),
                    action_label_vi=str(dec["label_vi"]),
                    keys=list(dec["keys"]),  # type: ignore[arg-type]
                    macro_id=dec["macro_id"],  # type: ignore[arg-type]
                    macro_loop=dec["macro_loop"],  # type: ignore[arg-type]
                    raw=list(dec["raw"]),  # type: ignore[arg-type]
                )
            )
        return {
            "active_dpi": 3 if profile_idx == 0 else 1,
            "dpi_stages": [
                DpiStage(400, 400, "#ff0000"),
                DpiStage(800, 800, "#0000ff"),
                DpiStage(1600, 1600, "#00ff00"),
                DpiStage(2000, 2000, "#ffff00"),
                DpiStage(6400, 6400, "#00ffff"),
                DpiStage(42000, 42000, "#7d00ff"),
            ],
            "polling_hz": 500 if profile_idx == 0 else 1000,
            "lod_code": 2,
            "lod_mm": "2mm",
            "debounce_ms": 4,
            "sleep_seconds": 300,
            "motion_sync": True,
            "angle_snap": False,
            "ripple_control": False,
            "latency_mode": 0,
            "fps_mode": 0,
            "sensor_rotation": 0,
            "buttons": buttons,
        }

    def read_state(self) -> MouseState:
        p = self._profiles[self._profile]
        return MouseState(
            device_name="Dragonfly 3 Ultra",
            slug="dragonfly-3-ultra",
            vid_pid="391d:1028",
            hidraw_path="DEMO",
            is_wireless=False,
            is_sleep=False,
            firmware="0807",
            dongle_firmware="",
            battery=100,
            profile=self._profile,
            profile_count=4,
            sensor="PAW3950 EXTREME",
            dpi_min=50,
            dpi_max=42000,
            dpi_step=50,
            max_dpi_stages=6,
            active_dpi=p["active_dpi"],
            dpi_stages=copy.deepcopy(p["dpi_stages"]),
            polling_hz=p["polling_hz"],
            lod_mm=p["lod_mm"],
            lod_code=p["lod_code"],
            debounce_ms=p["debounce_ms"],
            sleep_seconds=p["sleep_seconds"],
            motion_sync=p["motion_sync"],
            angle_snap=p["angle_snap"],
            ripple_control=p["ripple_control"],
            latency_mode=p["latency_mode"],
            fps_mode=p["fps_mode"],
            sensor_rotation=p["sensor_rotation"],
            buttons=copy.deepcopy(p["buttons"]),
            supports_sensor_rotation=True,
            supports_fps_20k=True,
            supports_latency_mode=True,
            max_polling_hz=8000,
            lod_options=[
                {"code": 0, "label": "0.7mm"},
                {"code": 1, "label": "1mm"},
                {"code": 2, "label": "2mm"},
            ],
            polling_options=[125, 250, 500, 1000, 2000, 4000, 8000],
            is_demo=True,
        )

    def apply(self, action: str, params: dict[str, Any]) -> None:
        p = self._profiles[self._profile]
        if action == "set_profile":
            self._profile = max(0, min(3, int(params["profile"])))
        elif action == "set_current_dpi":
            p["active_dpi"] = max(0, min(len(p["dpi_stages"]) - 1, int(params["stage"])))
        elif action == "set_dpi_stage":
            idx = int(params["stage"])
            st = p["dpi_stages"][idx]
            x = int(params["x"])
            y = int(params.get("y", x))
            st.x = max(50, min(42000, x))
            st.y = max(50, min(42000, y))
            if params.get("color"):
                st.color = str(params["color"])
        elif action == "set_dpi_color":
            p["dpi_stages"][int(params["stage"])].color = str(params["color"])
        elif action == "set_dpi_stages":
            p["dpi_stages"] = [
                DpiStage(int(s["x"]), int(s.get("y", s["x"])), str(s.get("color", "#ff0000")))
                for s in params["stages"]
            ]
            if params.get("active_dpi") is not None:
                p["active_dpi"] = max(0, min(len(p["dpi_stages"]) - 1, int(params["active_dpi"])))
            else:
                p["active_dpi"] = min(p["active_dpi"], len(p["dpi_stages"]) - 1)
        elif action == "set_polling_rate":
            p["polling_hz"] = int(params["hz"])
        elif action == "set_lod":
            lod_map = {0: "0.7mm", 1: "1mm", 2: "2mm"}
            code = int(params["code"])
            p["lod_code"] = code
            p["lod_mm"] = lod_map.get(code, "2mm")
        elif action == "set_debounce":
            p["debounce_ms"] = int(params["ms"])
        elif action == "set_sleep_time":
            p["sleep_seconds"] = int(params["seconds"])
        elif action == "set_motion_sync":
            p["motion_sync"] = bool(params["enabled"])
        elif action == "set_angle_snap":
            p["angle_snap"] = bool(params["enabled"])
        elif action == "set_ripple_control":
            p["ripple_control"] = bool(params["enabled"])
        elif action == "set_latency_mode":
            p["latency_mode"] = int(params["mode"])
        elif action == "set_fps_mode":
            p["fps_mode"] = int(params["mode"])
        elif action == "set_sensor_rotation":
            p["sensor_rotation"] = max(-90, min(90, int(params["degrees"])))
        elif action == "set_button_binding":
            slot = int(params["slot"])
            raw4 = encode_binding(
                action_id=params.get("action_id"),
                keys=params.get("keys"),
                macro_id=params.get("macro_id"),
                macro_loop=int(params.get("macro_loop") or 2),
                raw=params.get("raw"),
            )
            dec = decode_binding_bytes(raw4)
            _, name, lbl_en, lbl_vi = DEFAULT_BUTTON_SLOTS[slot]
            p["buttons"][slot] = ButtonBinding(
                slot=slot,
                name=name,
                label_en=lbl_en,
                label_vi=lbl_vi,
                kind=str(dec["kind"]),
                action_id=str(dec["action_id"]),
                action_label_en=str(dec["label_en"]),
                action_label_vi=str(dec["label_vi"]),
                keys=list(dec["keys"]),  # type: ignore[arg-type]
                macro_id=dec["macro_id"],  # type: ignore[arg-type]
                macro_loop=dec["macro_loop"],  # type: ignore[arg-type]
                raw=list(dec["raw"]),  # type: ignore[arg-type]
            )
        elif action == "restore_factory":
            self._profiles[self._profile] = self._make_default_profile(self._profile)


class VgnHubWindow(Adw.ApplicationWindow):
    """Main GTK4 + WebKitGTK6 container bridging native HID backend to the dark-glass UI."""

    def __init__(self, app: Adw.Application, demo: bool = False) -> None:
        super().__init__(application=app, title=APP_NAME)
        self.set_default_size(1240, 780)
        self.set_size_request(980, 640)

        self._config = _load_config()
        self._demo_mode = demo
        self._demo = DemoMouseSession()
        self._controller = DeviceController(on_event=self._emit_event, enable_hotplug=not demo)
        self._files = ThreadPoolExecutor(max_workers=1, thread_name_prefix="vgn-files")
        self._battery_poll: Future | None = None
        self._ready_ticks = 0
        self._selected_device_path: str | None = None
        self._battery_timer_id: int | None = None

        self._apply_window_theme(self._config["theme"])

        ucm = WebKit.UserContentManager()
        ucm.register_script_message_handler("vgn", None)
        ucm.connect("script-message-received::vgn", self._on_js_message)

        self._webview = WebKit.WebView(user_content_manager=ucm)
        settings = self._webview.get_settings()
        settings.set_allow_file_access_from_file_urls(True)
        settings.set_enable_smooth_scrolling(True)
        settings.set_javascript_can_access_clipboard(True)

        bg = Gdk.RGBA()
        bg.parse("rgba(0, 0, 0, 0)")
        self._webview.set_background_color(bg)
        self._webview.set_hexpand(True)
        self._webview.set_vexpand(True)
        self._webview.load_uri((WEB_DIR / "index.html").as_uri())

        self.set_content(self._webview)
        self.connect("close-request", self._on_close_request)

        self._battery_timer_id = GLib.timeout_add_seconds(3, self._on_battery_tick)

    def _apply_window_theme(self, theme: str) -> None:
        if theme == "solid":
            self.remove_css_class("vgn-glass")
            self.add_css_class("vgn-solid")
        else:
            self.remove_css_class("vgn-solid")
            self.add_css_class("vgn-glass")

    def _on_close_request(self, *_args: Any) -> bool:
        if self._battery_timer_id is not None:
            GLib.source_remove(self._battery_timer_id)
            self._battery_timer_id = None
        self._controller.close()
        self._files.shutdown(wait=False, cancel_futures=True)
        return False

    def _on_battery_tick(self) -> bool:
        state = self._controller.connection_state
        if self._demo_mode or state != "ready":
            self._ready_ticks = 0
        if self._demo_mode or state not in ("sleeping", "ready"):
            return True
        if self._battery_poll and not self._battery_poll.done():
            return True
        if state == "ready":
            self._ready_ticks += 1
            if self._ready_ticks < 10:
                return True
        self._ready_ticks = 0
        self._battery_poll = self._controller.poll_battery()
        return True

    def _emit_event(self, event_name: str, payload: dict[str, Any]) -> None:
        name_js = json.dumps(event_name)
        data_js = json.dumps(payload, ensure_ascii=False)
        GLib.idle_add(self._eval_js, f"window.__vgnEvent && window.__vgnEvent({name_js}, {data_js});")

    def _eval_js(self, script: str) -> bool:
        self._webview.evaluate_javascript(script, -1, None, None, None, None, None)
        return False

    def _resolve_js(self, req_id: int, ok: bool, data: Any = None, error: str | None = None) -> None:
        payload = json.dumps({"ok": ok, "data": data, "error": error}, ensure_ascii=False)
        GLib.idle_add(self._eval_js, f"window.__vgnResolve && window.__vgnResolve({int(req_id)}, {payload});")

    def _on_js_message(self, _ucm: WebKit.UserContentManager, value: JavaScriptCore.Value) -> None:
        try:
            msg = json.loads(value.to_string())
            req_id = int(msg["id"])
            action = str(msg["action"])
            params = msg.get("params") or {}
        except Exception as exc:
            print(f"[vgn-hub-gui] Invalid IPC message: {exc}", file=sys.stderr)
            return

        # Dialog actions must initiate on GTK main thread
        if action == "export_backup_dialog":
            self._handle_export_dialog(req_id)
            return
        if action == "import_backup_dialog":
            self._handle_import_dialog(req_id)
            return
        if action == "choose_wallpaper_dialog":
            self._handle_choose_wallpaper_dialog(req_id)
            return

        self._run_request(req_id, self._handle_action(action, params))

    def _run_request(self, req_id: int, request: Generator[Future, Any, dict]) -> None:
        """Resume a yielding IPC handler on GTK whenever its next Future completes."""
        def resume(done: Future | None = None) -> bool:
            try:
                if done is None:
                    pending = next(request)
                elif (error := done.exception()) is not None:
                    pending = request.throw(error)
                else:
                    pending = request.send(done.result())
                pending.add_done_callback(lambda f: GLib.idle_add(resume, f))
            except StopIteration as result:
                self._resolve_js(req_id, True, data=result.value)
            except Exception as exc:
                self._resolve_js(req_id, False, error=str(exc))
            return False

        resume()

    def _catalog_payload(self) -> dict[str, Any]:
        return {
            "app_version": __version__,
            "actions": [asdict(a) for a in PREDEFINED_ACTIONS],
            "hid_keys": [
                {"code": code, "label": label}
                for code, label in sorted(HID_KEY_LABELS.items(), key=lambda kv: kv[0])
            ],
            "supported_models": list_supported_models(),
            "udev_rule_installed": any(
                Path(p).is_file()
                for p in (
                    "/etc/udev/rules.d/99-vgn-hub.rules",
                    "/etc/udev/rules.d/99-vgn-dragonfly-hidraw.rules",
                )
            ),
        }

    def _safe_discover_devices(self) -> Generator[Future, Any, list[dict]]:
        try:
            devices = yield self._controller.scan_devices()
            return [_serialize_device(d) for d in devices]
        except Exception:
            return []

    def _build_state_bundle(self, state: MouseState, devices: list[dict]) -> dict[str, Any]:
        self._config["wallpaper"] = _normalize_wallpaper(self._config.get("wallpaper"))
        return {
            "connected": True,
            "state": state.to_dict(),
            "devices": devices,
            "config": self._config,
            "catalog": self._catalog_payload(),
        }

    def _handle_action(self, action: str, params: dict[str, Any]) -> Generator[Future, Any, dict]:
        if action == "enter_demo":
            self._controller.set_hotplug_enabled(False)
            self._demo_mode = True
            self._selected_device_path = None
            yield self._controller.disconnect()
            return self._build_state_bundle(self._demo.read_state(), [])

        if action in ("init", "connect_real", "refresh"):
            if action == "connect_real":
                path = params.get("device_path")
                self._selected_device_path = str(path) if path else None
                self._demo_mode = False
                self._controller.set_hotplug_enabled(True)
            if self._demo_mode:
                return self._build_state_bundle(self._demo.read_state(), [])
            try:
                if action == "refresh" and self._controller.connection_state != "disconnected":
                    state = yield self._controller.refresh()
                else:
                    state = yield self._controller.connect(self._selected_device_path)
            except (TransportError, ProtocolError) as exc:
                if action != "init":
                    raise
                self._config["wallpaper"] = _normalize_wallpaper(self._config.get("wallpaper"))
                return {
                    "connected": False,
                    "error": str(exc),
                    "devices": (yield from self._safe_discover_devices()),
                    "config": self._config,
                    "catalog": self._catalog_payload(),
                }
            devices = yield from self._safe_discover_devices()
            return self._build_state_bundle(state, devices)

        if action == "scan_devices":
            return {
                "devices": (yield from self._safe_discover_devices()),
                "udev_rule_installed": self._catalog_payload()["udev_rule_installed"],
            }

        if action == "set_ui_prefs":
            if params.get("lang") in ("vi", "en"):
                self._config["lang"] = params["lang"]
            if params.get("theme") in ("glass", "solid"):
                self._config["theme"] = params["theme"]
                GLib.idle_add(self._apply_window_theme, self._config["theme"])
            if params.get("mouse_finish") in MOUSE_FINISHES:
                self._config["mouse_finish"] = params["mouse_finish"]
            if isinstance(params.get("profile_names"), list):
                self._config["profile_names"] = _normalize_profile_names(params["profile_names"])
            if isinstance(params.get("wallpaper"), dict):
                self._config["wallpaper"] = _normalize_wallpaper(
                    params["wallpaper"],
                    fallback=self._config.get("wallpaper"),
                )
            _save_config(self._config)
            return {"config": self._config}

        if action == "clear_custom_wallpaper":
            _clear_custom_wallpaper_files()
            self._config["wallpaper"] = _normalize_wallpaper(
                {"mode": "preset", "custom_path": ""},
                fallback=self._config.get("wallpaper"),
            )
            _save_config(self._config)
            return {"config": self._config}

        if action == "save_macro":
            slot = int(params["slot"])
            name = str(params.get("name") or f"Macro {slot + 1}")
            repeat = max(1, min(65535, int(params.get("repeat", 1))))
            events_raw = params.get("events") or []
            macro = MacroSlot(
                slot=slot,
                name=name,
                repeat=repeat,
                events=[
                    MacroEvent(
                        device=str(ev.get("device", "keyboard")),
                        code=int(ev["code"]),
                        down=bool(ev["down"]),
                        delay_ms=max(0, min(65535, int(ev.get("delay_ms", 20)))),
                    )
                    for ev in events_raw
                ],
            )
            if not self._demo_mode:
                yield self._controller.save_macro(macro)
            self._config["macros"][slot] = {
                "slot": slot,
                "name": name,
                "repeat": repeat,
                "events": [asdict(e) for e in macro.events],
            }
            _save_config(self._config)
            return {"macros": self._config["macros"]}

        if action == "read_macro":
            slot = int(params["slot"])
            if not self._demo_mode:
                local_name = str(self._config["macros"][slot]["name"])
                m = yield self._controller.read_macro(slot, name=local_name)
                if m.events:
                    self._config["macros"][slot] = {
                        "slot": slot,
                        "name": m.name,
                        "repeat": m.repeat,
                        "events": [asdict(e) for e in m.events],
                    }
                    _save_config(self._config)
            return {"macro": self._config["macros"][slot]}

        # Hardware / Demo mutating actions
        if self._demo_mode:
            self._demo.apply(action, params)
            return {"state": self._demo.read_state().to_dict()}

        return (yield self._controller.apply_action(action, params))

    def _make_json_filter(self) -> Gio.ListStore:
        flt = Gtk.FileFilter()
        flt.set_name("JSON Backup (*.json)")
        flt.add_pattern("*.json")
        store = Gio.ListStore.new(Gtk.FileFilter)
        store.append(flt)
        return store

    def _make_image_filter(self) -> Gio.ListStore:
        flt = Gtk.FileFilter()
        flt.set_name("Wallpaper Images (*.png, *.jpg, *.webp, *.bmp, *.avif, *.gif)")
        for pattern in ("*.png", "*.jpg", "*.jpeg", "*.webp", "*.bmp", "*.avif", "*.gif"):
            flt.add_pattern(pattern)
        for mime in ("image/png", "image/jpeg", "image/webp", "image/bmp", "image/avif", "image/gif"):
            flt.add_mime_type(mime)
        store = Gio.ListStore.new(Gtk.FileFilter)
        store.append(flt)
        return store

    def _handle_choose_wallpaper_dialog(self, req_id: int) -> None:
        dialog = Gtk.FileDialog(title="Choose App Wallpaper")
        dialog.set_filters(self._make_image_filter())

        def _done(dlg: Gtk.FileDialog, res: Gio.AsyncResult) -> None:
            try:
                gfile = dlg.open_finish(res)
            except GLib.Error:
                self._resolve_js(req_id, True, data={"cancelled": True})
                return
            path = gfile.get_path()
            if not path:
                self._resolve_js(req_id, False, error="No file path selected")
                return

            def install():
                dest = yield self._files.submit(_install_custom_wallpaper, Path(path))
                self._config["wallpaper"] = _normalize_wallpaper(
                    {"mode": "custom", "custom_path": str(dest)},
                    fallback=self._config.get("wallpaper"),
                )
                _save_config(self._config)
                return {"cancelled": False, "config": self._config}

            self._run_request(req_id, install())

        dialog.open(self, None, _done)

    def _handle_export_dialog(self, req_id: int) -> None:
        dialog = Gtk.FileDialog(title="Export VGN Mouse Backup")
        dialog.set_initial_name("dragonfly-3-ultra-backup.json")
        dialog.set_filters(self._make_json_filter())

        def _done(dlg: Gtk.FileDialog, res: Gio.AsyncResult) -> None:
            try:
                gfile = dlg.save_finish(res)
            except GLib.Error:
                self._resolve_js(req_id, True, data={"cancelled": True})
                return
            path = gfile.get_path()
            if not path:
                self._resolve_js(req_id, False, error="No file path selected")
                return

            def export():
                if self._demo_mode:
                    backup = self._demo.read_state().to_backup_dict()
                else:
                    backup = yield self._controller.export_backup()
                yield self._files.submit(
                    Path(path).write_text, json.dumps(backup, indent=2, ensure_ascii=False) + "\n",
                    encoding="utf-8",
                )
                return {"path": path}

            self._run_request(req_id, export())

        dialog.save(self, None, _done)

    def _handle_import_dialog(self, req_id: int) -> None:
        dialog = Gtk.FileDialog(title="Import VGN Mouse Backup")
        dialog.set_filters(self._make_json_filter())

        def _done(dlg: Gtk.FileDialog, res: Gio.AsyncResult) -> None:
            try:
                gfile = dlg.open_finish(res)
            except GLib.Error:
                self._resolve_js(req_id, True, data={"cancelled": True})
                return
            path = gfile.get_path()
            if not path:
                self._resolve_js(req_id, False, error="No file path selected")
                return

            def restore():
                data = json.loads((yield self._files.submit(Path(path).read_text, encoding="utf-8")))
                if self._demo_mode:
                    if "profile" in data:
                        self._demo.apply("set_profile", {"profile": int(data["profile"])})
                    if "dpi_stages" in data:
                        self._demo.apply(
                            "set_dpi_stages",
                            {"stages": data["dpi_stages"], "active_dpi": data.get("active_dpi")},
                        )
                    if "polling_hz" in data:
                        self._demo.apply("set_polling_rate", {"hz": int(data["polling_hz"])})
                    if "debounce_ms" in data:
                        self._demo.apply("set_debounce", {"ms": int(data["debounce_ms"])})
                    if "sleep_seconds" in data:
                        self._demo.apply("set_sleep_time", {"seconds": int(data["sleep_seconds"])})
                    if "motion_sync" in data:
                        self._demo.apply("set_motion_sync", {"enabled": bool(data["motion_sync"])})
                    if "angle_snap" in data:
                        self._demo.apply("set_angle_snap", {"enabled": bool(data["angle_snap"])})
                    if "ripple_control" in data:
                        self._demo.apply("set_ripple_control", {"enabled": bool(data["ripple_control"])})
                    if "latency_mode" in data:
                        self._demo.apply("set_latency_mode", {"mode": int(data["latency_mode"])})
                    if "fps_mode" in data:
                        self._demo.apply("set_fps_mode", {"mode": int(data["fps_mode"])})
                    if "sensor_rotation" in data:
                        self._demo.apply("set_sensor_rotation", {"degrees": int(data["sensor_rotation"])})
                    for btn in data.get("buttons", []):
                        self._demo.apply("set_button_binding", btn)
                    state = self._demo.read_state()
                else:
                    state = yield self._controller.import_backup(data)
                return {"path": path, "state": state.to_dict()}

            self._run_request(req_id, restore())

        dialog.open(self, None, _done)


class VgnHubApp(Adw.Application):
    def __init__(self, demo: bool = False, smoke_test: bool = False) -> None:
        super().__init__(application_id=APP_ID)
        self._demo = demo
        self._smoke_test = smoke_test
        self._window: VgnHubWindow | None = None

    def do_activate(self) -> None:
        provider = Gtk.CssProvider()
        provider.load_from_data(GTK_CSS.encode("utf-8"))
        display = Gdk.Display.get_default()
        if display is not None:
            Gtk.StyleContext.add_provider_for_display(
                display, provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION
            )

        style_mgr = Adw.StyleManager.get_default()
        style_mgr.set_color_scheme(Adw.ColorScheme.FORCE_DARK)

        if self._window is None:
            self._window = VgnHubWindow(self, demo=self._demo or self._smoke_test)
        self._window.present()

        if self._smoke_test:
            GLib.timeout_add(300, self._finish_smoke_test)

    def _finish_smoke_test(self) -> bool:
        if self._window is not None:
            self._window.close()
        self.quit()
        return False


def main(argv: list[str] | None = None) -> int:
    raw = sys.argv[1:] if argv is None else argv
    demo = "--demo" in raw
    smoke_test = "--smoke-test" in raw
    app = VgnHubApp(demo=demo, smoke_test=smoke_test)
    return app.run([])

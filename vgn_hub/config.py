"""Pure stdlib configuration, wallpaper storage, and device serialization helpers."""

from __future__ import annotations

import copy
import json
import os
import shutil
import stat
import tempfile
import time
from dataclasses import asdict
from pathlib import Path
from typing import Any

from .protocols.base import BatteryInfo

CONFIG_DIR = Path.home() / ".config" / "vgn-hub-linux"
CONFIG_FILE = CONFIG_DIR / "config.json"
WALLPAPER_DIR = CONFIG_DIR / "wallpapers"

WALLPAPER_PRESET_IDS = (
    "vgn-crimson",
    "obsidian-aurora",
    "cyber-indigo",
    "dragonfly-gold",
    "emerald-pulse",
    "pure-minimal",
)
ALLOWED_WALLPAPER_SUFFIXES = (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".avif", ".gif")
MAX_WALLPAPER_BYTES = 30 * 1024 * 1024
# Longest edge (px) kept for custom wallpapers; larger images are downscaled on install to
# cap the decoded bitmap WebKit holds in RAM (2560x1440 RGBA ~= 14 MB).
MAX_WALLPAPER_EDGE = 2560
WALLPAPER_JPEG_QUALITY = 90
MOUSE_FINISHES = ("obsidian", "frost", "sakura", "sunset")


def _default_wallpaper() -> dict[str, Any]:
    """Return default wallpaper appearance settings."""
    return {
        "mode": "preset",
        "preset": "vgn-crimson",
        "custom_path": "",
        "custom_url": "",
        "blur": 0,
        "dim": 28,
        "opacity": 88,
    }


def _clamp_int(value: Any, low: int, high: int, default: int) -> int:
    try:
        num = int(round(float(value)))
    except (TypeError, ValueError):
        return default
    return max(low, min(high, num))


def _normalize_wallpaper(raw: Any, fallback: dict[str, Any] | None = None) -> dict[str, Any]:
    """Normalize and validate wallpaper settings, resolving any existing custom image URI."""
    wp = copy.deepcopy(fallback) if isinstance(fallback, dict) else _default_wallpaper()
    if isinstance(raw, dict):
        preset = raw.get("preset")
        if preset in WALLPAPER_PRESET_IDS:
            wp["preset"] = preset
        mode = raw.get("mode")
        if mode in ("preset", "custom"):
            wp["mode"] = mode
        if "custom_path" in raw:
            wp["custom_path"] = str(raw.get("custom_path") or "")
        if "blur" in raw:
            wp["blur"] = _clamp_int(raw.get("blur"), 0, 24, int(wp.get("blur", 0)))
        if "dim" in raw:
            wp["dim"] = _clamp_int(raw.get("dim"), 0, 85, int(wp.get("dim", 28)))
        if "opacity" in raw:
            wp["opacity"] = _clamp_int(raw.get("opacity"), 25, 100, int(wp.get("opacity", 88)))

    if wp.get("preset") not in WALLPAPER_PRESET_IDS:
        wp["preset"] = "vgn-crimson"
    if wp.get("mode") not in ("preset", "custom"):
        wp["mode"] = "preset"

    custom_path_str = str(wp.get("custom_path") or "").strip()
    resolved_url = ""
    if custom_path_str:
        try:
            p = Path(custom_path_str)
            if p.is_file():
                resolved_url = f"{p.resolve().as_uri()}?v={p.stat().st_mtime_ns}"
            else:
                custom_path_str = ""
        except OSError:
            custom_path_str = ""

    wp["custom_path"] = custom_path_str
    wp["custom_url"] = resolved_url
    if not resolved_url and wp["mode"] == "custom":
        wp["mode"] = "preset"

    return wp


def _downscale_wallpaper(src_path: Path, dest_stem: Path, max_edge: int = MAX_WALLPAPER_EDGE) -> Path | None:
    """Re-encode an oversized wallpaper so its longest edge is at most ``max_edge`` pixels.

    WebKit keeps the fully decoded bitmap of the background in RAM (width x height x 4 bytes),
    so a 6000x4000 photo costs ~96 MB while a 2560x1707 copy costs ~17 MB.

    Returns the written file (``dest_stem`` + ``.jpg``/``.png``), or ``None`` when the image is
    already small enough, is animated (GIF), or GdkPixbuf is unavailable / cannot decode it.
    In that case the caller should keep the original file as-is.
    """
    if src_path.suffix.lower() == ".gif":
        return None  # keep animation intact
    try:
        import gi

        gi.require_version("GdkPixbuf", "2.0")
        from gi.repository import GdkPixbuf, GLib
    except (ImportError, ValueError):
        return None

    try:
        fmt, width, height = GdkPixbuf.Pixbuf.get_file_info(str(src_path))
        if fmt is None or width <= 0 or height <= 0 or max(width, height) <= max_edge:
            return None
        pixbuf = GdkPixbuf.Pixbuf.new_from_file_at_scale(str(src_path), max_edge, max_edge, True)
        pixbuf = pixbuf.apply_embedded_orientation() or pixbuf
        if pixbuf.get_has_alpha():
            dest = dest_stem.with_suffix(".png")
            pixbuf.savev(str(dest), "png", ["compression"], ["6"])
        else:
            dest = dest_stem.with_suffix(".jpg")
            pixbuf.savev(str(dest), "jpeg", ["quality"], [str(WALLPAPER_JPEG_QUALITY)])
        del pixbuf
        return dest
    except (GLib.Error, OSError, TypeError, ValueError):
        return None


def _install_custom_wallpaper(
    src_path: Path,
    wallpaper_dir: Path | None = None,
    max_edge: int = MAX_WALLPAPER_EDGE,
) -> Path:
    """Validate a user-selected image and store a RAM-friendly copy in the wallpaper directory.

    Images whose longest edge exceeds ``max_edge`` are downscaled (see ``_downscale_wallpaper``);
    smaller, animated, or undecodable images are copied byte-for-byte.
    """
    if not src_path.is_file():
        raise ValueError(f"Wallpaper image not found: {src_path}")
    suffix = src_path.suffix.lower()
    if suffix not in ALLOWED_WALLPAPER_SUFFIXES:
        raise ValueError(
            f"Unsupported wallpaper format '{suffix or 'unknown'}'. "
            f"Allowed: {', '.join(ALLOWED_WALLPAPER_SUFFIXES)}"
        )
    size = src_path.stat().st_size
    if size > MAX_WALLPAPER_BYTES:
        raise ValueError("Wallpaper image exceeds 30 MiB size limit.")

    target_dir = wallpaper_dir or WALLPAPER_DIR
    target_dir.mkdir(parents=True, exist_ok=True)
    dest_stem = target_dir / f"custom_{int(time.time() * 1000)}"
    dest = _downscale_wallpaper(src_path, dest_stem, max_edge=max_edge)
    if dest is None:
        dest = dest_stem.with_suffix(suffix)
        shutil.copy2(src_path, dest)

    for existing in target_dir.glob("custom_*"):
        if existing != dest and existing.is_file():
            try:
                existing.unlink()
            except OSError:
                pass

    return dest


def _clear_custom_wallpaper_files(wallpaper_dir: Path | None = None) -> None:
    """Delete any custom wallpaper files managed by VGN Hub."""
    target_dir = wallpaper_dir or WALLPAPER_DIR
    if not target_dir.is_dir():
        return
    for existing in target_dir.glob("custom_*"):
        if existing.is_file():
            try:
                existing.unlink()
            except OSError:
                pass


def _serialize_device(dev: Any) -> dict[str, Any]:
    """Serialize a discovered HidDeviceInfo object to a JSON-safe dictionary."""
    spec = getattr(dev, "spec", None)
    return {
        "path": str(getattr(dev, "path", "")),
        "vid": int(getattr(dev, "vid", 0)),
        "pid": int(getattr(dev, "pid", 0)),
        "vid_pid": str(getattr(dev, "vid_pid", "")),
        "name": str(getattr(dev, "name", "")),
        "bcd_device": str(getattr(dev, "bcd_device", "")),
        "phys": str(getattr(dev, "phys", "")),
        "accessible": bool(getattr(dev, "accessible", False)),
        "error": str(getattr(dev, "error", "")),
        "is_wireless": bool(getattr(dev, "is_wireless", False)),
        "slug": str(spec.slug) if spec is not None else "",
        "sensor": str(spec.sensor) if spec is not None else "",
        "dpi_max": int(spec.dpi_max) if spec is not None else 0,
        "max_polling_hz": int(spec.max_polling_hz) if spec is not None else 0,
        "model_name": str(spec.name) if spec is not None else str(getattr(dev, "name", "")),
    }


DEFAULT_PROFILE_NAMES = ("Profile 1", "Profile 2", "Profile 3", "Profile 4")


def _normalize_profile_names(raw: Any) -> list[str]:
    names = list(DEFAULT_PROFILE_NAMES)
    if isinstance(raw, list):
        for i, value in enumerate(raw[:4]):
            if isinstance(value, str):
                names[i] = value.strip()[:24].rstrip() or names[i]
    return names


def _default_config() -> dict[str, Any]:
    return {
        "lang": "vi",
        "profile_names": list(DEFAULT_PROFILE_NAMES),
        "theme": "glass",
        "mouse_finish": "obsidian",
        "wallpaper": _default_wallpaper(),
        "macros": [
            {"slot": i, "name": f"Macro {i + 1}", "repeat": 1, "events": []}
            for i in range(16)
        ],
    }


def _load_config() -> dict[str, Any]:
    cfg = _default_config()
    try:
        if CONFIG_FILE.is_file():
            raw = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                cfg["profile_names"] = _normalize_profile_names(raw.get("profile_names"))
                if raw.get("lang") in ("vi", "en"):
                    cfg["lang"] = raw["lang"]
                if raw.get("theme") in ("glass", "solid"):
                    cfg["theme"] = raw["theme"]
                if raw.get("mouse_finish") in MOUSE_FINISHES:
                    cfg["mouse_finish"] = raw["mouse_finish"]
                cfg["wallpaper"] = _normalize_wallpaper(raw.get("wallpaper"), cfg["wallpaper"])
                if isinstance(raw.get("macros"), list):
                    by_slot = {int(m["slot"]): m for m in raw["macros"] if isinstance(m, dict) and "slot" in m}
                    merged = []
                    for i in range(16):
                        m = by_slot.get(i, {})
                        merged.append(
                            {
                                "slot": i,
                                "name": str(m.get("name") or f"Macro {i + 1}"),
                                "repeat": max(1, int(m.get("repeat", 1))),
                                "events": m.get("events", []) if isinstance(m.get("events"), list) else [],
                            }
                        )
                    cfg["macros"] = merged
    except Exception:
        pass
    return cfg


def _save_config(cfg: dict[str, Any]) -> None:
    try:
        CONFIG_DIR.mkdir(parents=True, exist_ok=True)
        CONFIG_FILE.write_text(json.dumps(cfg, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    except OSError:
        pass


def battery_cache_path() -> Path:
    runtime = os.environ.get("XDG_RUNTIME_DIR")
    if runtime:
        return Path(runtime) / "vgn-hub-battery.json"
    return Path(f"/tmp/vgn-hub-battery-{os.getuid()}.json")


def write_battery_cache(
    battery: BatteryInfo, hidraw_path: str, *, cache_path: Path | None = None,
    now: float | None = None,
) -> None:
    path = cache_path or battery_cache_path()
    data = {
        "timestamp": time.time() if now is None else now,
        "hidraw_path": hidraw_path,
        "vid_pid": battery.vid_pid,
        "battery_info": asdict(battery),
    }
    try:
        tmp = tempfile.NamedTemporaryFile(dir=path.parent, delete=False)
        try:
            with tmp:
                tmp.write(json.dumps(data).encode())
            os.replace(tmp.name, path)
        except OSError:
            Path(tmp.name).unlink(missing_ok=True)
    except OSError:
        pass


def read_battery_cache(
    *, max_age_sec: float = 15.0, expected_path: str | None = None,
    cache_path: Path | None = None, now: float | None = None,
) -> BatteryInfo | None:
    path = cache_path or battery_cache_path()
    try:
        # The fallback lives in a shared directory. Avoid symlinks and FIFOs.
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd, "rb") as stream:
            meta = os.fstat(fd)
            if meta.st_uid != os.getuid() or not stat.S_ISREG(meta.st_mode) or meta.st_size > 16384:
                return None
            data = json.load(stream)
        age = (time.time() if now is None else now) - data["timestamp"]
        if not 0 <= age < max_age_sec:
            return None
        if expected_path is not None and data["hidraw_path"] != expected_path:
            return None
        battery = BatteryInfo(**data["battery_info"])
        if battery.percent is not None and type(battery.percent) is not int:
            return None
        return battery
    except (OSError, ValueError, TypeError, KeyError, OverflowError, RecursionError):
        return None

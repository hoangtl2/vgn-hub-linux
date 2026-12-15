"""Serialized mouse operations independent of the GUI."""

from __future__ import annotations

import logging
import threading
from collections import deque
from concurrent.futures import Future
from copy import deepcopy
from dataclasses import dataclass
from typing import Any, Callable, TypeVar

from .config import _serialize_device, write_battery_cache
from .protocols import ProtocolError, RyMouseClient, create_client
from .protocols.base import BatteryInfo, DpiStage, MacroSlot, MouseState
from .protocols.ry_mouse import apply_local_state_update
from .transport import FeatureHidTransport, HidDeviceInfo, HidHotplugMonitor, TransportError, discover_devices

T = TypeVar("T")


@dataclass(eq=False)
class _Command:
    run: Callable[[], Any]
    futures: list[Future]
    key: str | None


def _sleep_error(exc: Exception) -> bool:
    return isinstance(exc, ProtocolError) and any(
        word in str(exc).casefold() for word in ("sleep", "ngủ")
    )


class DeviceController:
    """Only the worker touches the session. Event callbacks should never block."""

    def __init__(
        self,
        on_event: Callable[[str, dict], None] | None = None,
        transport_factory=FeatureHidTransport,
        client_factory=create_client,
        enable_hotplug: bool = False,
        discover_fn: Callable[[], list[HidDeviceInfo]] = discover_devices,
    ) -> None:
        self._discover = discover_fn
        self._info: HidDeviceInfo | None = None
        self._monitor = HidHotplugMonitor(self.handle_hotplug)
        self._on_event = on_event
        self._transport_factory = transport_factory
        self._client_factory = client_factory
        self._transport: FeatureHidTransport | None = None
        self._client: RyMouseClient | None = None
        self._last_state: MouseState | None = None
        self._connection_state = "disconnected"
        self._condition = threading.Condition()
        self._queue: deque[_Command] = deque()
        self._pending: dict[str, _Command] = {}
        self._closed = False
        self._thread = threading.Thread(target=self._work, name="vgn-hid", daemon=True)
        self._thread.start()
        if enable_hotplug:
            self._monitor.start()

    @property
    def connection_state(self) -> str:
        return self._connection_state

    def _submit(self, run: Callable[[], T], key: str | None = None) -> Future[T]:
        future: Future[T] = Future()
        with self._condition:
            if self._closed:
                future.set_exception(RuntimeError("Controller closed"))
                return future
            command = _Command(run, [future], key)
            if key is None:
                # Reads and session/profile changes must observe preceding writes.
                self._pending.clear()
            else:
                previous = self._pending.get(key)
                if previous:
                    self._queue.remove(previous)
                    previous.futures.append(future)
                    command.futures = previous.futures
                self._pending[key] = command
            self._queue.append(command)
            self._condition.notify()
        return future

    def _work(self) -> None:
        while True:
            with self._condition:
                self._condition.wait_for(lambda: self._queue or self._closed)
                if not self._queue:
                    break
                command = self._queue.popleft()
                if command.key and self._pending.get(command.key) is command:
                    del self._pending[command.key]
            waiting = [f for f in command.futures if f.set_running_or_notify_cancel()]
            if not waiting:
                continue
            try:
                result = command.run()
            except Exception as exc:
                if self._client is not None and _sleep_error(exc):
                    self._sleep(str(exc))
                for future in waiting:
                    future.set_exception(exc)
            else:
                for future in waiting:
                    future.set_result(result)
        self._disconnect()

    def close(self) -> None:
        with self._condition:
            self._closed = True
            self._condition.notify()
        self._monitor.stop()
        if threading.current_thread() is not self._thread:
            self._thread.join()

    def _emit(self, name: str, **payload: Any) -> None:
        if self._on_event:
            try:
                self._on_event(name, payload)
            except Exception:
                logging.exception("Failed to deliver %s", name)

    def _transition(self, state: str, reason: str) -> None:
        if self._connection_state != state:
            self._connection_state = state
            self._emit("connection_state", state=state, reason=reason)

    def scan_devices(self) -> Future[list[HidDeviceInfo]]:
        # Discovery briefly opens hidraw nodes to check permissions.
        return self._submit(self._discover)

    def set_hotplug_enabled(self, enabled: bool) -> None:
        if enabled:
            self._monitor.start()
        else:
            self._monitor.stop()

    def handle_hotplug(self, action: str = "change") -> Future[None]:
        def rescan() -> None:
            devices = self._discover()
            self._emit("devices_changed", devices=[_serialize_device(d) for d in devices])
            available = [d for d in devices if d.accessible]
            if not available:
                self._disconnect("hotplug_removed")
                return
            current = self._info
            if current and any(
                d.path == current.path and d.vid_pid == current.vid_pid for d in available
            ):
                return
            preferred = min(available, key=lambda d: (d.is_wireless, d.path))
            state = self._connect(preferred.path)
            self._emit("state_synced", state=state.to_dict())

        return self._submit(rescan)

    def connect(self, device_path: str | None = None) -> Future[MouseState]:
        return self._submit(lambda: self._connect(device_path))

    def _connect(self, path: str | None) -> MouseState:
        self._disconnect()
        self._transition("connecting", "connect")
        try:
            transport = self._transport = self._transport_factory(device_path=path)
            info = self._info = transport.open()
            self._client = self._client_factory(transport, info)
            transport.start_event_listener(lambda idx: self._on_hw_dpi_event(idx, transport))
            return self._sync()
        except Exception as exc:
            # A sleeping receiver remains open for subsequent wake polls.
            if self._client is None or not _sleep_error(exc):
                self._disconnect()
            raise

    def disconnect(self) -> Future[None]:
        return self._submit(self._disconnect)

    def _disconnect(self, reason: str = "disconnect") -> None:
        self._info = None
        transport, self._transport = self._transport, None
        self._client = None
        self._last_state = None
        try:
            if transport is not None:
                transport.close()
        finally:
            self._transition("disconnected", reason)

    def _require_client(self) -> RyMouseClient:
        if self._client is None:
            raise TransportError("Mouse is not connected")
        return self._client

    def refresh(self) -> Future[MouseState]:
        return self._submit(self._sync)

    def _sync(self) -> MouseState:
        state = self._require_client().read_all_state()
        if state.hidraw_path:
            firmware = state.dongle_firmware if state.is_wireless else state.firmware
            if not state.is_wireless and self._info:
                firmware = self._info.bcd_device
            battery = BatteryInfo(
                percent=state.battery, is_wireless=state.is_wireless, is_sleep=state.is_sleep,
                connected=True, device_name=state.device_name, vid_pid=state.vid_pid,
                firmware=firmware,
                note="2.4GHz Dongle" if state.is_wireless else "Wired USB",
            )
            write_battery_cache(battery, state.hidraw_path)
        waking = self.connection_state == "sleeping"
        if state.is_sleep:
            if self._last_state is None:
                self._last_state = state
            self._sleep("device asleep")
        else:
            self._last_state = state
            self._transition("ready", "wake" if waking else "state read")
            if waking:
                self._emit("state_synced", state=state.to_dict())
                self._emit("battery", battery=state.battery, is_sleep=False, is_wireless=state.is_wireless)
        return deepcopy(self._last_state)

    def _sleep(self, reason: str, battery: BatteryInfo | None = None) -> None:
        state = self._last_state
        if state:
            state.is_sleep = True
        self._transition("sleeping", reason)
        percent = state.battery if state else None
        self._emit(
            "battery",
            battery=battery.percent if battery else percent,
            is_sleep=True,
            is_wireless=battery.is_wireless if battery else True,
        )

    def poll_battery(self) -> Future[BatteryInfo | None]:
        return self._submit(self._poll)

    def _poll(self) -> BatteryInfo | None:
        if self._client is None:
            return None
        bat = self._client.get_battery()
        if self._info and self._info.path:
            write_battery_cache(bat, self._info.path)
        if self._last_state and bat.percent is not None:
            self._last_state.battery = bat.percent
        if bat.is_sleep:
            self._sleep("battery poll", bat)
        elif self.connection_state == "sleeping":
            self._sync()
        else:
            self._emit("battery", battery=bat.percent, is_sleep=False, is_wireless=bat.is_wireless)
        return bat

    def _on_hw_dpi_event(self, dpi_idx: int, source: FeatureHidTransport | None = None) -> None:
        def update() -> None:
            if self._client is None or (source is not None and source is not self._transport):
                return
            self._client.sync_active_dpi_cache(dpi_idx)
            state = self._last_state
            if state and 0 <= dpi_idx < len(state.dpi_stages):
                state.active_dpi = dpi_idx
            self._emit("dpi_changed", active_dpi=dpi_idx)
            if self.connection_state == "sleeping":
                self._sync()

        self._submit(update)

    def save_macro(self, macro: MacroSlot) -> Future[None]:
        return self._submit(lambda: self._require_client().set_macro(macro))

    def read_macro(self, slot: int, name: str) -> Future[MacroSlot]:
        return self._submit(lambda: self._require_client().get_macro(slot, name=name))

    def export_backup(self) -> Future[dict]:
        return self._submit(lambda: self._require_client().export_backup())

    def import_backup(self, data: dict) -> Future[MouseState]:
        def restore() -> MouseState:
            self._require_client().import_backup(data)
            return self._sync()

        return self._submit(restore)

    def apply_action(self, action: str, params: dict) -> Future[dict]:
        key = None
        if action in ("set_current_dpi", "set_sensor_rotation"):
            key = action
        elif action in ("set_dpi_stage", "set_dpi_color"):
            key = f"{action}:{params.get('stage')}"
        params = deepcopy(params)
        return self._submit(lambda: self._apply(action, params), key)

    def _apply(self, action: str, params: dict) -> dict:
        client = self._require_client()
        button_raw: tuple[int, int, int, int] | None = None
        if action == "set_profile":
            client.set_profile(int(params["profile"]))
            return {"state": self._sync().to_dict()}
        if action == "set_current_dpi":
            client.set_current_dpi(int(params["stage"]))
        elif action == "set_dpi_stage":
            client.set_dpi_stage(
                int(params["stage"]),
                int(params["x"]),
                y=int(params["y"]) if params.get("y") is not None else None,
                color=params.get("color"),
            )
        elif action == "set_dpi_color":
            client.set_dpi_color(int(params["stage"]), str(params["color"]))
        elif action == "set_dpi_stages":
            stages = [
                DpiStage(x=int(s["x"]), y=int(s.get("y", s["x"])), color=str(s.get("color", "#ff0000")))
                for s in params["stages"]
            ]
            active = int(params["active_dpi"]) if params.get("active_dpi") is not None else None
            client.set_dpi_stages(stages, active_index=active)
        elif action == "set_polling_rate":
            client.set_polling_rate(int(params["hz"]))
        elif action == "set_lod":
            client.set_lod(int(params["code"]))
        elif action == "set_debounce":
            client.set_debounce(int(params["ms"]))
        elif action == "set_sleep_time":
            client.set_sleep_time(int(params["seconds"]))
        elif action == "set_motion_sync":
            client.set_motion_sync(bool(params["enabled"]))
        elif action == "set_angle_snap":
            client.set_angle_snap(bool(params["enabled"]))
        elif action == "set_ripple_control":
            client.set_ripple_control(bool(params["enabled"]))
        elif action == "set_latency_mode":
            client.set_latency_mode(int(params["mode"]))
        elif action == "set_fps_mode":
            client.set_fps_mode(int(params["mode"]))
        elif action == "set_sensor_rotation":
            client.set_sensor_rotation(int(params["degrees"]))
        elif action == "set_button_binding":
            button_raw = client.set_button_binding(
                int(params["slot"]),
                action_id=params.get("action_id"),
                keys=params.get("keys"),
                macro_id=params.get("macro_id"),
                macro_loop=int(params.get("macro_loop") or 2),
                raw=params.get("raw"),
            )
        elif action == "restore_factory":
            client.restore_factory()
            return {"state": self._sync().to_dict()}
        else:
            raise ValueError(f"Unknown action: {action}")

        if self._last_state is None or self.connection_state == "sleeping":
            return {"state": self._sync().to_dict()}

        dpi_result = (
            client.decode_cached_dpi()
            if action in ("set_current_dpi", "set_dpi_stage", "set_dpi_color", "set_dpi_stages")
            else None
        )
        apply_local_state_update(
            self._last_state,
            action,
            params,
            dpi_result=dpi_result,
            button_raw=button_raw,
            lod_map=dict(client.spec.lod_options) if action == "set_lod" else None,
        )
        return {"state": self._last_state.to_dict()}

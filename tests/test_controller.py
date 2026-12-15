"""Hardware-free tests for the serialized controller."""

import threading
import unittest
from dataclasses import replace
from unittest.mock import MagicMock, Mock, call, patch

from tests.test_ry_protocol import MockFeatureTransport
from vgn_hub.transport import HidHotplugMonitor, parse_uevent_message

from vgn_hub.controller import DeviceController
from vgn_hub.protocols import ProtocolError
from vgn_hub.protocols.base import BatteryInfo, DpiStage, MacroSlot, MouseState


def snapshot():
    return MouseState(
        device_name="Mock", slug="mock", vid_pid="mock", hidraw_path="mock",
        is_wireless=True, is_sleep=False, firmware="", dongle_firmware="",
        battery=80, profile=0, profile_count=2, sensor="", dpi_min=50,
        dpi_max=3200, dpi_step=50, max_dpi_stages=2, active_dpi=0,
        dpi_stages=[DpiStage(400, 400), DpiStage(800, 800)], polling_hz=1000,
        lod_mm="1mm", lod_code=1, debounce_ms=4, sleep_seconds=30,
        motion_sync=False, angle_snap=False, ripple_control=False,
        latency_mode=0, fps_mode=0, sensor_rotation=0, buttons=[],
    )


class ControllerTests(unittest.TestCase):
    def setUp(self):
        self.cache = self.enterContext(patch("vgn_hub.controller.write_battery_cache"))
        self.discover = Mock()
        self.events = []
        self.transport = Mock()
        self.wired = MockFeatureTransport().info
        self.receiver = replace(MockFeatureTransport(True).info, path="receiver")
        self.transport.open.return_value = self.wired
        self.client = Mock()
        self.client.read_all_state.side_effect = snapshot
        self.client.decode_cached_dpi.return_value = (0, snapshot().dpi_stages)
        self.controller = DeviceController(
            discover_fn=self.discover,
            on_event=lambda *event: self.events.append(event),
            transport_factory=Mock(return_value=self.transport),
            client_factory=Mock(return_value=self.client),
        )
        self.addCleanup(self.controller.close)
        self.initial = self.controller.connect().result(2)
        self.listener = self.transport.start_event_listener.call_args.args[0]

    def test_hotplug_removed_and_returned(self):
        self.discover.return_value = [replace(self.wired, accessible=False)]
        self.controller.handle_hotplug("remove").result(2)
        self.assertIn(("connection_state", {"state": "disconnected", "reason": "hotplug_removed"}),
                      self.events)
        self.transport.close.assert_called_once()
        self.discover.return_value = [self.receiver, self.wired]
        self.controller.handle_hotplug("add").result(2)
        self.controller._transport_factory.assert_called_with(device_path=self.wired.path)
        self.assertEqual(self.controller.connection_state, "ready")

    def test_switch_paths_and_restart_listener(self):
        for device in (self.receiver, self.wired):
            state = snapshot()
            state.hidraw_path = device.path
            state.is_wireless = device.is_wireless
            self.client.read_all_state.side_effect = [state]
            self.transport.open.return_value = device
            self.discover.return_value = [device]
            self.events.clear()
            self.controller.handle_hotplug().result(2)
            self.controller._transport_factory.assert_called_with(device_path=device.path)
            self.assertEqual(self.events[0][0], "devices_changed")
            self.assertEqual(self.events[0][1]["devices"][0]["path"], device.path)
            self.assertIn(("state_synced", {"state": state.to_dict()}), self.events)
            self.controller.handle_hotplug().result(2)
        self.assertEqual(self.transport.start_event_listener.call_count, 3)
        self.assertEqual(self.transport.close.call_count, 2)

    def test_cache_on_sync_and_poll(self):
        self.assertEqual(self.cache.call_args.args[1], "mock")
        battery = BatteryInfo(70, False, False, True, "Mock", "mock")
        self.client.get_battery.return_value = battery
        self.controller.poll_battery().result(2)
        self.cache.assert_called_with(battery, self.wired.path)

    def block_worker(self):
        entered = threading.Event()
        release = threading.Event()
        self.addCleanup(release.set)

        def block(ms):
            entered.set()
            self.assertTrue(release.wait(5))

        self.client.set_debounce.side_effect = block
        future = self.controller.apply_action("set_debounce", {"ms": 3})
        self.assertTrue(entered.wait(2))
        return release, future

    def test_serialization_and_close(self):
        threads = []

        def record(*args):
            threads.append(threading.current_thread())

        self.client.set_polling_rate.side_effect = record
        self.transport.close.side_effect = record
        release, first = self.block_worker()
        writes = [self.controller.apply_action("set_polling_rate", {"hz": hz})
                  for hz in (125, 250, 500)]
        self.client.set_polling_rate.assert_not_called()
        release.set()
        self.controller.close()
        first.result(2)
        self.assertEqual([f.result(2)["state"]["polling_hz"] for f in writes], [125, 250, 500])
        self.assertEqual(len(set(threads)), 1)
        self.assertTrue(threads[0].daemon)
        self.assertFalse(threads[0].is_alive())
        self.assertEqual(self.controller.connection_state, "disconnected")
        self.controller.close()
        self.transport.close.assert_called_once()
        with self.assertRaises(RuntimeError):
            self.controller.refresh().result(2)

    def test_latest_wins(self):
        release, first = self.block_worker()
        submit = self.controller.apply_action
        rotations = [submit("set_sensor_rotation", {"degrees": i}) for i in range(20)]
        stages = [[submit("set_dpi_stage", {"stage": i, "x": x}) for i in (0, 1)]
                  for x in (400, 800, 1200)]
        colors = [submit("set_dpi_color", {"stage": 1, "color": c}) for c in ("#ffffff", "#000000")]
        active = [submit("set_current_dpi", {"stage": i}) for i in (0, 1)]
        release.set()
        first.result(2)
        for group in [rotations, *zip(*stages), colors, active]:
            for f in group:
                self.assertEqual(f.result(2), group[-1].result(2))
        self.assertEqual(rotations[0].result()["state"]["sensor_rotation"], 19)
        self.client.set_sensor_rotation.assert_called_once_with(19)
        self.assertEqual(self.client.set_dpi_stage.call_args_list, [
            call(i, 1200, y=None, color=None) for i in (0, 1)])
        self.client.set_dpi_color.assert_called_once_with(1, "#000000")
        self.client.set_current_dpi.assert_called_once_with(1)

    def test_poll_sleep_and_wake(self):
        self.client.get_battery.side_effect = [
            BatteryInfo(None, True, True, True, "Mock", "mock"),
            BatteryInfo(80, True, False, True, "Mock", "mock"),
        ]
        self.controller.poll_battery().result(2)
        self.assertTrue(self.controller._last_state.is_sleep)
        self.assertEqual(self.controller._last_state.battery, 80)
        self.assertFalse(self.initial.is_sleep)
        self.assertIn(("battery", dict(battery=None, is_sleep=True, is_wireless=True)), self.events)
        self.controller.poll_battery().result(2)
        self.assertEqual(self.client.read_all_state.call_count, 2)
        self.assertEqual([d["state"] for e, d in self.events if e == "connection_state"],
                         ["connecting", "ready", "sleeping", "ready"])
        self.assertIn(("state_synced", {"state": snapshot().to_dict()}), self.events)

    def test_hw_dpi_and_protocol_sleep(self):
        self.listener(1)
        result = self.controller.apply_action("set_debounce", {"ms": 5}).result(2)
        self.assertEqual(result["state"]["active_dpi"], 1)
        self.client.sync_active_dpi_cache.assert_called_once_with(1)
        self.assertIn(("dpi_changed", {"active_dpi": 1}), self.events)
        self.client.set_debounce.side_effect = ProtocolError("Chuột đang ngủ (2.4GHz)")
        with self.assertRaises(ProtocolError):
            self.controller.apply_action("set_debounce", {"ms": 4}).result(2)
        self.assertEqual(self.controller.connection_state, "sleeping")
        self.listener(0)
        self.controller.export_backup().result(2)
        self.assertEqual(self.controller.connection_state, "ready")
        self.assertEqual(self.client.read_all_state.call_count, 2)

    def test_macro_backup_disconnect(self):
        macro = MacroSlot(1, "demo")
        self.client.get_macro.return_value = macro
        self.controller.save_macro(macro).result(2)
        self.client.set_macro.assert_called_once_with(macro)
        self.assertEqual(self.controller.read_macro(1, "demo").result(2), macro)
        data = self.controller.export_backup().result(2)
        self.assertEqual(self.controller.import_backup(data).result(2), snapshot())
        self.client.import_backup.assert_called_once_with(data)
        self.controller.disconnect().result(2)
        self.listener(1)
        self.assertIsNone(self.controller.poll_battery().result(2))
        self.client.sync_active_dpi_cache.assert_not_called()

    def test_profile_change_separates_pending_writes(self):
        release, first = self.block_worker()
        submit = self.controller.apply_action
        before = submit("set_sensor_rotation", {"degrees": 10})
        switch = submit("set_profile", {"profile": 1})
        after = submit("set_sensor_rotation", {"degrees": 20})
        release.set()
        first.result(2)
        self.assertEqual(before.result(2)["state"]["sensor_rotation"], 10)
        switch.result(2)
        self.assertEqual(after.result(2)["state"]["sensor_rotation"], 20)
        self.assertEqual(self.client.set_sensor_rotation.call_args_list, [call(10), call(20)])

    def test_initial_sleep_keeps_receiver_open_for_recovery(self):
        self.controller.disconnect().result(2)
        self.client.read_all_state.side_effect = [ProtocolError("Mouse asleep"), snapshot()]
        with self.assertRaises(ProtocolError):
            self.controller.connect().result(2)
        self.assertEqual(self.controller.connection_state, "sleeping")
        self.transport.close.assert_called_once()
        self.client.get_battery.return_value = BatteryInfo(80, True, False, True, "Mock", "mock")
        self.controller.poll_battery().result(2)
        self.assertEqual(self.controller.connection_state, "ready")
        self.assertIn(("state_synced", {"state": snapshot().to_dict()}), self.events)


class MonitorTests(unittest.TestCase):
    def test_parse_uevent(self):
        raw = b"add@/devices/foo\0ACTION=add\0SUBSYSTEM=hidraw\0VALUE=a=b\0"
        self.assertEqual(parse_uevent_message(raw),
                         {"ACTION": "add", "SUBSYSTEM": "hidraw", "VALUE": "a=b"})

    def test_debounce_only_kernel_hidraw_changes(self):
        callback = Mock()
        monitor = HidHotplugMonitor(callback)
        sock = MagicMock()
        add = b"ACTION=add\0SUBSYSTEM=hidraw\0"
        remove = b"ACTION=remove\0SUBSYSTEM=hidraw\0"
        sock.recvfrom.side_effect = [
            (add, (0, 1)), (remove, (0, 1)), (add, (123, 1)),
            (b"ACTION=add\0SUBSYSTEM=usb\0", (0, 1)),
            (b"ACTION=change\0SUBSYSTEM=hidraw\0", (0, 1)),
            TimeoutError(), OSError(),
        ]
        with patch("vgn_hub.transport.time.monotonic",
                   side_effect=[0, 0.1, 0.1, 0.2, 0.3, 0.4, 0.44, 0.46]):
            monitor._listen(sock)
        callback.assert_called_once_with("remove")

    @patch("vgn_hub.transport.socket.socket")
    def test_netlink_unavailable(self, factory):
        monitor = HidHotplugMonitor(Mock())
        factory.return_value.bind.side_effect = PermissionError()
        self.assertFalse(monitor.start())
        factory.return_value.close.assert_called_once()
        factory.side_effect = OSError()
        self.assertFalse(monitor.start())
        monitor.stop()

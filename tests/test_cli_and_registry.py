"""Unit tests for device registry, Waybar telemetry, key parser, and CLI."""

from __future__ import annotations

import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch

from vgn_hub import cli
from vgn_hub.config import battery_cache_path, read_battery_cache, write_battery_cache
from vgn_hub.keycodes import parse_key_combo
from vgn_hub.protocols.base import BatteryInfo
from vgn_hub.registry import find_device_spec, list_supported_models
from tests.test_ry_protocol import MockFeatureTransport


class TestRegistryAndWaybar(unittest.TestCase):
    def setUp(self):
        runtime = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict("os.environ", XDG_RUNTIME_DIR=runtime))

    def test_sensor_lod_options(self):
        ultra = find_device_spec(0x391D, 0x1028)
        pro = find_device_spec(0x391D, 0x1004)
        self.assertEqual(ultra.sensor, "PAW3950 EXTREME")
        self.assertEqual(ultra.lod_options, ((0, "0.7mm"), (1, "1mm"), (2, "2mm")))
        self.assertEqual(pro.sensor, "PAW3395")
        self.assertEqual(pro.lod_options, ((0, "1mm"), (1, "2mm")))

    def test_cache_validity(self):
        battery = BatteryInfo(64, True, False, True, "Mouse", "391d:1a25")
        write_battery_cache(battery, "receiver", now=100)
        self.assertEqual(read_battery_cache(expected_path="receiver", now=114.9), battery)
        self.assertIsNone(read_battery_cache(expected_path="wired", now=101))
        self.assertIsNone(read_battery_cache(now=115))
        battery_cache_path().write_text("{")
        self.assertIsNone(read_battery_cache(now=101))

    def test_waybar_cache_and_live_override(self):
        tr = MockFeatureTransport()
        cached = BatteryInfo(64, False, False, True, "Mouse", tr.info.vid_pid)
        write_battery_cache(cached, tr.info.path)
        with patch.object(cli, "discover_devices", return_value=[tr.info]) as discover, \
                patch.object(cli, "FeatureHidTransport", return_value=tr) as factory:
            with redirect_stdout(io.StringIO()) as output:
                self.assertEqual(cli.main(["battery", "--waybar"]), 0)
            self.assertEqual(json.loads(output.getvalue()), cached.to_waybar_json())
            discover.assert_called_once_with(check_access=False)
            factory.assert_not_called()
            with redirect_stdout(io.StringIO()) as output:
                self.assertEqual(cli.main(["battery", "--waybar", "--no-cache"]), 0)
            factory.assert_called_once()
            self.assertIn("88%", json.loads(output.getvalue())["text"])
            self.assertEqual(read_battery_cache().percent, 88)

    def test_registry_lookup(self) -> None:
        wired = find_device_spec(0x391D, 0x1028)
        wireless = find_device_spec(0x391D, 0x1A25)
        self.assertIsNotNone(wired)
        self.assertIsNotNone(wireless)
        assert wired is not None and wireless is not None
        self.assertEqual(wired.name, "Dragonfly 3 Ultra")
        self.assertFalse(wired.is_wireless_receiver)
        self.assertTrue(wireless.is_wireless_receiver)
        self.assertEqual(wired.dpi_max, 42000)

        models = list_supported_models()
        self.assertGreaterEqual(len(models), 6)

    def test_waybar_battery_states(self) -> None:
        ok = BatteryInfo(85, True, False, True, "Dragonfly 3 Ultra", "391d:1a25", "0512").to_waybar_json()
        self.assertEqual(ok["class"], "ok")
        self.assertIn("85%", ok["text"])

        low = BatteryInfo(15, True, False, True, "Dragonfly 3 Ultra", "391d:1a25", "0512").to_waybar_json()
        self.assertEqual(low["class"], "low")

        slp = BatteryInfo(0, True, True, True, "Dragonfly 3 Ultra", "391d:1a25", "0512").to_waybar_json()
        self.assertEqual(slp["class"], "sleep")

        off = BatteryInfo(None, False, False, False, "VGN Mouse", "").to_waybar_json()
        self.assertEqual(off["class"], "disconnected")

    def test_parse_key_combo_orders_modifiers_first(self) -> None:
        self.assertEqual(parse_key_combo("C + Ctrl + Shift"), [224, 225, 0x06])
        self.assertEqual(parse_key_combo("F5"), [0x3E])

    def test_cli_status_and_battery_json(self) -> None:
        tr = MockFeatureTransport(wireless=False)

        with patch("vgn_hub.cli.discover_devices", return_value=[tr.info]), patch(
            "vgn_hub.cli.FeatureHidTransport", return_value=tr
        ):
            buf = io.StringIO()
            with redirect_stdout(buf):
                rc = cli.main(["status", "--json"])
            self.assertEqual(rc, 0)
            payload = json.loads(buf.getvalue())
            self.assertEqual(payload["device_name"], "Dragonfly 3 Ultra")
            self.assertEqual(payload["polling_hz"], 500)

            buf2 = io.StringIO()
            with redirect_stdout(buf2):
                rc2 = cli.main(["battery", "--waybar"])
            self.assertEqual(rc2, 0)
            wb = json.loads(buf2.getvalue())
            self.assertEqual(wb["class"], "ok")
            self.assertIn("88%", wb["text"])


if __name__ == "__main__":
    unittest.main()

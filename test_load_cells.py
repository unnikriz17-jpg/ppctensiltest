import struct
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import dashboard
import load_cells
from modbus_client import PLCClient


class LoadCellTests(unittest.TestCase):
    def test_only_one_dashboard_can_listen_on_a_port(self):
        with dashboard.DashboardServer(("127.0.0.1", 0), dashboard.Handler) as first:
            with self.assertRaises(OSError):
                with dashboard.DashboardServer(first.server_address, dashboard.Handler):
                    self.fail("Two dashboard processes can bind to the same port")

    def setUp(self):
        self.body = dict(capacity=50, confirmed=True, source="manual", zero=100,
                         span=300, reference=400, check=201, expected=200)
        self.plc = PLCClient(None, {})
        self.plc.connected = True
        self.plc.sock = object()
        self.plc._request = Mock()

    def test_word_order_and_request(self):
        raw = struct.pack(">f", -12.375)
        for order, data in [("high", raw), ("low", raw[2:] + raw[:2])]:
            self.plc._request.return_value = b"\x03\x04" + data
            self.assertEqual(self.plc.read_load_raw(order), -12.375)
            self.plc._request.assert_called_with(b"\x03\x00\x03\x00\x02")

    def test_no_assumed_order(self):
        with self.assertRaises(ValueError):
            self.plc.read_load_raw("")
        self.plc._request.assert_not_called()

    def test_invalid_readings_and_disconnect(self):
        for response in [b"", b"\x03\x04\x00", b"\x03\x04" + struct.pack(">f", float("nan"))]:
            self.plc._request.return_value = response
            with self.assertRaises(ValueError):
                self.plc.read_load_raw("high")
        self.plc.connected = False
        with self.assertRaises(ConnectionError):
            self.plc.read_load_raw("high")

    def test_check_error_and_reversed_signal(self):
        result = load_cells.calculate(self.body)
        self.assertEqual((result["factor"], result["measured"], result["error"]), (2, 202, 1))
        result = load_cells.calculate(dict(self.body, span=-100, check=0))
        self.assertEqual((result["factor"], result["measured"], result["error"]), (-2, 200, 0))

    def test_original_page_coefficient_equation(self):
        result = load_cells.calculate({
            "capacity": 250, "confirmed": True, "source": "manual",
            "equation_mode": True, "standard_value": 1000,
            "software_value": 800, "old_coefficient": 2,
        })
        self.assertEqual(result["factor"], 2.5)
        self.assertEqual(result["measured"], 1000)
        self.assertEqual(result["error"], -20)

    def test_invalid_profiles(self):
        for change in [dict(confirmed=False), dict(capacity=500), dict(span=100),
                       dict(reference=491), dict(check=None), dict(expected=400),
                       dict(reference=float("inf")), dict(expected=0), dict(source="")]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                load_cells.calculate(dict(self.body, **change))

    def test_profile_persistence_and_guards(self):
        state = dashboard.ControllerState()
        save = dict(self.body, action="save", reviewed=True)
        with tempfile.TemporaryDirectory() as folder, patch.object(
                dashboard, "CELL_PROFILES", Path(folder) / "test.json"):
            for kg in (2000, 250, 50):
                state.load_cell_action(dict(save, capacity=kg))
            with self.assertRaises(ValueError):
                state.load_cell_action(dict(save, reviewed=False))
            state.connected = True
            state.modbus = {"reverse": True}
            with self.assertRaises(ValueError):
                state.load_cell_action(save)
            state.modbus = {}
            state.csv_file = object()
            with self.assertRaises(ValueError):
                state.load_cell_action(save)
            rows = dashboard.ControllerState().load_cell_action({"action": "history"})["rows"]
            self.assertEqual([r["capacity"] for r in rows], [2000, 250, 50])


if __name__ == "__main__":
    unittest.main()

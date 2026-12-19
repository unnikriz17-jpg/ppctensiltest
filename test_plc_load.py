import struct
import unittest
from unittest.mock import Mock

import dashboard
from modbus_client import PLCClient


class PlcLoadTests(unittest.TestCase):
    def sample(self, state, words):
        plc = PLCClient(state, state.config)
        plc._request = Mock(side_effect=[
            b'\x03\x06' + struct.pack('>fH', 1.0, 0),
            b'\x03\x04' + words,
        ])
        plc._sample()
        self.assertEqual([call.args[0] for call in plc._request.call_args_list], [
            b'\x03\x00\x00\x00\x03', b'\x03\x00\x03\x00\x02'])
        return state.snapshot()

    def test_plc_load_in_newtons_populates_live_load_without_controller(self):
        state = dashboard.ControllerState()
        snapshot = self.sample(state, struct.pack('>HH', 1250, 0))
        self.assertEqual(snapshot['modbus']['load'], 1250)
        self.assertEqual(snapshot['values']['LOAD1'], 1.25)
        self.assertFalse(snapshot['measurements_connected'])
        self.assertEqual(snapshot['history'][-1]['values']['LOAD1'], 1.25)

    def test_reversed_word_order(self):
        state = dashboard.ControllerState()
        state.config['plc_load_word_order'] = 'low'
        snapshot = self.sample(state, struct.pack('>HH', 0xffff, 0))
        self.assertEqual(snapshot['modbus']['load'], -1)
        self.assertEqual(snapshot['values']['LOAD1'], -0.001)


if __name__ == '__main__':
    unittest.main()

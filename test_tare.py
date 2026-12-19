import struct
import unittest
from unittest.mock import Mock, patch

import dashboard
from modbus_client import PLCClient, TARE_MASK


def status(word):
    return b'\x03\x06' + struct.pack('>fH', 1.0, word)


def load():
    return b'\x03\x04' + struct.pack('>f', 0.0)


class TareTests(unittest.TestCase):
    def test_plc_tare_pulses_bit_zero_and_preserves_other_bits(self):
        state = dashboard.ControllerState()
        plc = PLCClient(state, {})
        plc.connected = True
        plc.sock = object()
        original = 0x4000
        high = original | TARE_MASK
        set_pdu = struct.pack('>BHH', 6, 2, high)
        clear_pdu = struct.pack('>BHH', 6, 2, original)
        plc._request = Mock(side_effect=[status(original), load(), set_pdu, status(high), load(), clear_pdu, status(original), load()])
        with patch('modbus_client.time.sleep'):
            result = plc.command('tare')
        self.assertTrue(result['ok'])
        self.assertEqual([call.args[0] for call in plc._request.call_args_list], [
            b'\x03\x00\x00\x00\x03', b'\x03\x00\x03\x00\x02', set_pdu,
            b'\x03\x00\x00\x00\x03', b'\x03\x00\x03\x00\x02', clear_pdu,
            b'\x03\x00\x00\x00\x03', b'\x03\x00\x03\x00\x02'])
        self.assertEqual(state.modbus['40003'], original)

    def test_plc_auto_clear_does_not_send_second_write(self):
        state = dashboard.ControllerState()
        plc = PLCClient(state, {})
        plc.connected = True
        plc.sock = object()
        set_pdu = struct.pack('>BHH', 6, 2, TARE_MASK)
        plc._request = Mock(side_effect=[status(0), load(), set_pdu, status(0), load()])
        with patch('modbus_client.time.sleep'):
            result = plc.command('tare')
        self.assertTrue(result['ok'])
        self.assertEqual([call.args[0][0] for call in plc._request.call_args_list], [3, 3, 6, 3, 3])

    def test_tare_buttons_share_plc_and_selected_measurement_channel(self):
        state = dashboard.ControllerState()
        state.connected = True
        state.bridge_connected = True
        state.process = Mock()
        state.process.poll.return_value = None
        state.plc = Mock()
        state.plc.connected = True
        state.plc.command.return_value = {'ok': True}
        with patch.object(state, '_bridge_command', return_value={'ok': True}) as bridge:
            result = state.command('tare', channel='DISP')
        self.assertTrue(result['ok'])
        state.plc.command.assert_called_once_with('tare')
        bridge.assert_called_once_with('tare', 'DISP')

    def test_plc_load_tare_does_not_require_controller(self):
        state = dashboard.ControllerState()
        state.connected = True
        state.plc = Mock(connected=True)
        state.plc.command.return_value = {'ok': True}
        with patch.object(state, '_bridge_command') as bridge:
            result = state.command('tare', channel='LOAD1')
        self.assertTrue(result['ok'])
        bridge.assert_not_called()

    def test_bridge_tare_does_not_run_if_plc_pulse_fails(self):
        state = dashboard.ControllerState()
        state.connected = True
        state.bridge_connected = True
        state.process = Mock()
        state.process.poll.return_value = None
        state.plc = Mock()
        state.plc.connected = True
        state.plc.command.return_value = {'ok': False, 'message': 'PLC error'}
        with patch.object(state, '_bridge_command') as bridge:
            result = state.command('tare', channel='DISP')
        self.assertFalse(result['ok'])
        bridge.assert_not_called()


if __name__ == '__main__':
    unittest.main()

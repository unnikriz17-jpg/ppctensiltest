import struct
import unittest
from unittest.mock import Mock

import dashboard
from modbus_client import PLCClient, SOS_MASK, FORWARD_LIMIT_MASK, REVERSE_LIMIT_MASK


def status(word):
    return b'\x03\x06' + struct.pack('>fH', 1.0, word)


def load():
    return b'\x03\x04' + struct.pack('>f', 0.0)


class SosAlertTests(unittest.TestCase):
    def test_forward_and_reverse_limits_are_independent_read_only_bits(self):
        state = dashboard.ControllerState()
        plc = PLCClient(state, {})
        plc._request = Mock()
        for word, forward, reverse in (
            (SOS_MASK, False, False),
                (SOS_MASK | FORWARD_LIMIT_MASK, True, False),
            (SOS_MASK | REVERSE_LIMIT_MASK, False, True),
            (SOS_MASK | FORWARD_LIMIT_MASK | REVERSE_LIMIT_MASK, True, True),
            (SOS_MASK, False, False)):
            plc._request.side_effect = [status(word), load()]
            plc._sample()
            snapshot = state.snapshot()
            self.assertEqual(snapshot['forward_limit_active'], forward)
            self.assertEqual(snapshot['reverse_limit_active'], reverse)
            self.assertEqual(snapshot['forward_limit_latched'], forward)
            self.assertEqual(snapshot['reverse_limit_latched'], reverse)
            self.assertFalse(snapshot['sos_lockout'])
            self.assertEqual(plc._request.call_args_list[-2].args[0], b'\x03\x00\x00\x00\x03')
            if word == FORWARD_LIMIT_MASK:
                state.connected = False
                state.forward_limit_active = None
                self.assertTrue(state.snapshot()['forward_limit_latched'])

    def test_bit_13_controls_servo_lockout_from_read_only_samples(self):
        state = dashboard.ControllerState()
        plc = PLCClient(state, {})
        plc._request = Mock()

        def sample(word):
            plc._request.side_effect = [status(word), load()]
            plc._sample()
            self.assertEqual(plc._request.call_args_list[-2].args[0], b'\x03\x00\x00\x00\x03')
            return state.snapshot()

        self.assertTrue(sample(0)['sos_active'])
        first = sample(SOS_MASK)
        self.assertFalse(first['sos_active'])
        self.assertFalse(first['sos_lockout'])
        self.assertFalse(first['modbus']['sos'])
        self.assertFalse(sample(SOS_MASK)['sos_lockout'])
        low = sample(0x1000)
        self.assertTrue(low['sos_active'])
        self.assertTrue(low['sos_lockout'])
        self.assertTrue(sample(0x4000)['sos_lockout'])

    def test_servo_commands_wait_for_a_low_plc_read(self):
        state = dashboard.ControllerState()
        plc = PLCClient(state, {})
        plc.connected = True
        plc.sock = object()
        plc._request = Mock(side_effect=lambda pdu: status(0) if pdu == b'\x03\x00\x00\x00\x03' else load())
        for name in ('servo_on', 'servo_off', 'test_on', 'test_off'):
            result = plc.command(name)
            self.assertFalse(result['ok'])
            self.assertIn('Release the emergency button', result['message'])
        self.assertEqual(plc._request.call_count, 8)
        self.assertTrue(all(call.args[0][0] == 3 for call in plc._request.call_args_list))

        state.plc = plc
        state.connected = True
        result = state.command('servo_on')
        self.assertFalse(result['ok'])
        self.assertEqual(plc._request.call_count, 8)

        plc._request.side_effect = [status(SOS_MASK), load()]
        plc._sample()
        self.assertFalse(state.snapshot()['sos_lockout'])

        low_read = status(SOS_MASK)
        enabled_read = status(SOS_MASK | 0x0100)
        write_ack = b'\x06\x00\x02\x21\x00'
        plc._request.reset_mock(side_effect=True)
        plc._request.side_effect = [low_read, load(), write_ack, enabled_read, load()]
        self.assertTrue(state.command('servo_on')['ok'])
        self.assertEqual([call.args[0][0] for call in plc._request.call_args_list], [3, 3, 6, 3, 3])

    def test_sos_high_clears_even_when_load_read_fails(self):
        state = dashboard.ControllerState()
        plc = PLCClient(state, {})
        plc._request = Mock(side_effect=[
            status(0), TimeoutError('load timeout'), TimeoutError('combined timeout'),
            status(SOS_MASK), TimeoutError('load timeout'), TimeoutError('combined timeout'),
        ])
        plc._sample()
        self.assertTrue(state.snapshot()['sos_lockout'])
        plc._sample()
        self.assertFalse(state.snapshot()['sos_lockout'])
        self.assertFalse(state.snapshot()['sos_active'])


if __name__ == '__main__':
    unittest.main()

"""Dashboard interface using only Modbus holding register addresses."""
import math
import socket
import struct
import threading
import time
from datetime import datetime

CHANNELS = ['DISP', 'BEXT', 'LOAD1', 'EXT1', 'LOAD2', 'EXT2', 'EXT3', 'SUBTIME', 'OUTPUT', 'LOAD3']
TEST_MASK = 0x0800  # Holding register , bit 11.
COMMAND_REGISTER = 2  # Modbus holding register 40003 (zero-based address).
TARE_MASK = 0x0001  # 40003 bit 0: momentary Tare Zero command.
SERVO_ENABLE_MASK = 0x0100  # 40003 bit 8 -> PLC %M100.0 / Servo_Enable.
JOG_MASK = 0x0600  # 40003 bits 9 and 10.
SOS_MASK = 0x2000  # Holding register 40003, bit 13 (zero-based).
FORWARD_LIMIT_MASK = 0x4000  # Holding register 40003, bit 14.
REVERSE_LIMIT_MASK = 0x8000  # Holding register 40003, bit 15.


def signed_register(value):
    """Interpret one 16-bit holding register as a signed decimal value."""
    return value - 0x10000 if value & 0x8000 else value


def signed_load_words(high_word, low_word):
    """Convert the PLC load words to the signed decimal load value.

    Some PLC programs place the signed value in one word of the 40004/40005
    pair.  If the other word is zero, use the populated word; this also
    converts tiny REAL-looking values such as 5.45e-42 back to their raw
    decimal register value (0x00000F32 -> 3890).
    """
    if low_word == 0:
        return signed_register(high_word)
    if high_word == 0:
        return signed_register(low_word)
    raw = (high_word << 16) | low_word
    return raw - 0x100000000 if raw & 0x80000000 else raw


def signed_float_payload(raw, data):
    """Return PLC raw decimal payload when a register integer was misread as REAL."""
    if abs(raw) >= 1e-20:
        return raw
    bits = struct.unpack('>I', data)[0]
    return bits - 0x100000000 if bits & 0x80000000 else bits


class PLCClient:
    def __init__(self, state, config):
        self.state, self.config = state, config
        self.connected = self.connecting = False
        self.thread = None
        self.sock = None
        self.stop_event = threading.Event()
        self.lock = threading.RLock()
        self.transaction = 0
        self.last_error = ''
    def _exact(self, count):
        data = b''
        while len(data) < count:
            chunk = self.sock.recv(count - len(data))
            if not chunk:
                raise ConnectionError('PLC closed the Modbus connection')
            data += chunk
        return data

    def _request(self, pdu):
        self.transaction = (self.transaction + 1) % 65536
        self.sock.sendall(struct.pack('>HHHB', self.transaction, 0, len(pdu) + 1, 1) + pdu)
        tid, protocol, size, unit = struct.unpack('>HHHB', self._exact(7))
        if tid != self.transaction or protocol != 0 or unit != 1 or not 2 <= size <= 254:
            raise ValueError('Invalid Modbus response header')
        result = self._exact(size - 1)
        if result[0] & 0x80:
            raise ValueError(f'Modbus exception {result[1]} for function {pdu[0]}')
        if result[0] != pdu[0]:
            raise ValueError('Unexpected Modbus function')
        return result

    def read_load_raw(self, order):
        """Read the M02 REAL at 40004–40005 only on an explicit capture."""
        if order not in ('high', 'low'):
            raise ValueError('Confirm the PLC word order first.')
        with self.lock:
            if not self.connected or not self.sock or self.stop_event.is_set():
                raise ConnectionError('Connect the PLC first.')
            result = self._request(struct.pack('>BHH', 3, 3, 2))
            if len(result) != 6 or result[1] != 4:
                raise ValueError('Invalid measurement register response')
            data = result[2:] if order == 'high' else result[4:] + result[2:4]
            raw = struct.unpack('>f', data)[0]
            if not math.isfinite(raw):
                raise ValueError('The PLC returned an invalid reading.')
            return signed_float_payload(raw, data)

    def _sample(self):
        result = self._request(struct.pack('>BHH', 3, 0, 3))
        if len(result) != 8 or result[1] != 6:
            raise ValueError('Invalid holding register response')
        r1, r2, r3 = struct.unpack('>HHH', result[2:])
        velocity = struct.unpack('>f', result[2:6])[0]
        r4 = r5 = 0
        load = None
        try:
            load_result = self._request(struct.pack('>BHH', 3, 3, 2))
            if len(load_result) != 6 or load_result[1] != 4:
                raise ValueError('Invalid load register response at 40004–40005')
            r4, r5 = struct.unpack('>HH', load_result[2:])
            load = signed_load_words(r4, r5)
        except (OSError, ValueError):
            # Keep the status word usable: SOS and limit inputs must update
            # even if the optional load REAL read is unavailable.
            try:
                combined = self._request(struct.pack('>BHH', 3, 0, 5))
                if len(combined) == 12 and combined[1] == 10:
                    r4, r5 = struct.unpack('>HH', combined[8:12])
                    load = signed_load_words(r4, r5)
            except (OSError, ValueError):
                load = None
        with self.state.lock:
            # Emergency input is active-low: a LOW on 40003.13 means the
            # emergency button is active. Keep the disconnected state unknown.
            sos_active = not bool(r3 & SOS_MASK)
            self.state.sos_active = sos_active
            self.state.sos_lockout = sos_active
            self.state.sos_checked = True
            self.state.forward_limit_active = bool(r3 & FORWARD_LIMIT_MASK)
            self.state.reverse_limit_active = bool(r3 & REVERSE_LIMIT_MASK)
            self.state.forward_limit_latched = self.state.forward_limit_active
            self.state.reverse_limit_latched = self.state.reverse_limit_active
            self.state.connected, self.state.connecting = True, False
            self.state.last_error = ''
            self.state.modbus_timestamp = time.strftime('%Y-%m-%dT%H:%M:%S')
            self.state.test_bit = bool(r3 & TEST_MASK)
            self.state.servo = bool(r3 & SERVO_ENABLE_MASK)
            self.state.modbus = {'40001': r1, '40002': r2, '40003': r3, '40004': r4, '40005': r5, 'velocity': velocity, 'load': load, 'forward': bool(r3 & 0x0200), 'reverse': bool(r3 & 0x0400), 'sos': sos_active, 'forward_limit': self.state.forward_limit_active, 'reverse_limit': self.state.reverse_limit_active}
            self.state.plc_load_raw = load
            self.state.values['LOAD1'] = self.state._plc_load_kn()
            if not self.state.bridge_connected:
                self.state.timestamp = datetime.now().isoformat(timespec='milliseconds')
                self.state.history.append({'timestamp': self.state.timestamp, 'values': self.state.values.copy(), 'servo': self.state.servo})
                if self.state.csv_writer:
                    self.state.csv_writer.writerow([self.state.timestamp] + [self.state.values[name] for name in CHANNELS])
                    self.state.csv_file.flush()
            self.state.version = {'firmware': 'Modbus TCP 192.168.0.1:502', 'cpld': ''}
        self.connected, self.connecting = True, False

    def connect(self):
        if self.thread and self.thread.is_alive():
            return {'ok': False, 'message': 'A PLC connection is already active'}
        self.connecting = True
        with self.state.lock:
            self.state.sos_checked = False
            self.state.sos_active = None
        self.stop_event.clear()
        self.thread = threading.Thread(target=self._run, daemon=True)
        self.thread.start()
        return {'ok': True, 'message': 'Connecting via Modbus TCP'}

    def _run(self):
        try:
            with self.lock:
                self.sock = socket.create_connection(('192.168.0.1', 502), timeout=3)
                self.sock.settimeout(3)
            while not self.stop_event.is_set():
                with self.lock:
                    self._sample()
                self.stop_event.wait(0.3)
        except Exception as exc:
            self.last_error = str(exc)
            with self.state.lock:
                self.state.last_error = 'Modbus: ' + str(exc)
                print(f"&&&&:  {str(exc)}")
        finally:
            with self.lock:
                if self.sock:
                    self.sock.close()
                    self.sock = None
                self.connected = self.connecting = False
            with self.state.lock:
                self.state.connected = self.state.connecting = False
                self.state.test_bit = None
                self.state.sos_active = None
                self.state.sos_checked = False
                self.state.forward_limit_active = None
                self.state.reverse_limit_active = None
                self.state.plc_load_raw = None
                self.state.values['LOAD1'] = None
                self.state._stop_recording()

    def disconnect(self):
        self.stop_event.set()
        if self.thread:
            self.thread.join(timeout=4)
        return {'ok': True, 'message': 'Disconnected'}

    def command(self, name, channel=None, speed=None, dest=None):
        if name not in ('test_on', 'test_off', 'servo_on', 'servo_off', 'tare', 'jog_up', 'jog_down', 'halt', 'set_speed'):
            return {'ok': False, 'message': 'Command is not configured'}
        mask = SERVO_ENABLE_MASK if name.startswith('servo_') else TEST_MASK
        enabled = name.endswith('_on')
        try:
            with self.lock:
                if not self.connected or not self.sock:
                    raise ConnectionError('Connect to the PLC first')
                if name == 'tare':
                    self._sample()
                    current = self.state.modbus['40003']
                    if current & TARE_MASK:
                        raise ValueError('PLC Tare Zero bit is already high.')
                    high_pdu = struct.pack('>BHH', 6, COMMAND_REGISTER, current | TARE_MASK)
                    try:
                        if self._request(high_pdu) != high_pdu:
                            raise ValueError('Invalid Tare Zero write acknowledgement')
                    finally:
                        # Use a fresh word to preserve every other PLC bit while
                        # ending the pulse. Some PLC programs clear bit 0 first.
                        time.sleep(0.1)
                        self._sample()
                        latest = self.state.modbus['40003']
                        if latest & TARE_MASK:
                            low_pdu = struct.pack('>BHH', 6, COMMAND_REGISTER, latest & ~TARE_MASK)
                            if self._request(low_pdu) != low_pdu:
                                raise ValueError('Invalid Tare Zero clear acknowledgement')
                            self._sample()
                            if self.state.modbus['40003'] & TARE_MASK:
                                raise ValueError('PLC Tare Zero bit remained high after the pulse')
                    return {'ok': True, 'message': 'PLC Tare Zero pulse confirmed'}
                if name == 'set_speed':
                    speed = float(speed)
                    if not math.isfinite(speed) or speed <= 0:
                        raise ValueError('Speed must be finite and positive')
                    raw = struct.pack('>f', speed)
                    if not math.isfinite(struct.unpack('>f', raw)[0]):
                        raise ValueError('Speed exceeds REAL range')
                    response = self._request(struct.pack('>BHHB', 16, 0, 2, 4) + raw)
                    if response != struct.pack('>BHH', 16, 0, 2):
                        raise ValueError('Invalid speed write acknowledgement')
                    self._sample()
                    actual = struct.pack('>HH', self.state.modbus['40001'], self.state.modbus['40002'])
                    if actual != raw:
                        raise ValueError('Speed readback does not match requested value')
                    return {'ok': True, 'message': 'Speed written to 40001–40002', 'speed': self.state.modbus['velocity']}
                # This CPU rejects FC22. Read the current word immediately before
                # FC06 and preserve every bit except the configured test bit.
                self._sample()
                if name in ('test_on', 'test_off', 'servo_on', 'servo_off') and self.state.sos_lockout:
                    raise ValueError('Release the emergency button before using servo controls.')
                current = self.state.modbus['40003']
                value = (current | mask) if enabled else (current & ~mask)
                if name in ('jog_up', 'jog_down', 'halt'):
                    mask = JOG_MASK
                    selected = {'jog_up': 0x0200, 'jog_down': 0x0400, 'halt': 0}[name]
                    value = (current & ~mask) | selected
                # FC06 writes the complete command word. Read-modify-write
                # preserves all unrelated bits in holding register 40003.
                pdu = struct.pack('>BHH', 6, COMMAND_REGISTER, value)
                if self._request(pdu) != pdu:
                    raise ValueError('Invalid mask-write acknowledgement')
                self._sample()
                expected = value & mask
                if (self.state.modbus['40003'] & mask) != expected:
                    raise ValueError('PLC readback differs from requested test state')
            return {'ok': True, 'message': name.replace('_', ' ') + ' confirmed by Modbus readback'}
        except Exception as exc:
            return {'ok': False, 'message': str(exc)}

    def read_coil(self, address):
        return None

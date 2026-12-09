"""Dashboard interface using only Modbus holding register addresses."""
import math
import socket
import struct
import threading
import time

CHANNELS = ['DISP', 'BEXT', 'LOAD1', 'EXT1', 'LOAD2', 'EXT2', 'EXT3', 'SUBTIME', 'OUTPUT', 'LOAD3']
TEST_MASK = 0x0800  # Holding register , bit 11.
COMMAND_REGISTER = 2  # Modbus holding register 40003 (zero-based address).
SERVO_ENABLE_MASK = 0x0100  # 40003 bit 8 -> PLC %M100.0 / Servo_Enable.
JOG_MASK = 0x0600  # 40003 bits 9 and 10.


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

    def _sample(self):
        result = self._request(struct.pack('>BHH', 3, 0, 3))
        if len(result) != 8 or result[1] != 6:
            raise ValueError('Invalid holding register response')
        r1, r2, r3 = struct.unpack('>HHH', result[2:])
        velocity = struct.unpack('>f', result[2:6])[0]
        with self.state.lock:
            self.state.connected, self.state.connecting = True, False
            self.state.last_error = ''
            self.state.modbus_timestamp = time.strftime('%Y-%m-%dT%H:%M:%S')
            self.state.test_bit = bool(r3 & TEST_MASK)
            self.state.servo = bool(r3 & SERVO_ENABLE_MASK)
            self.state.modbus = {'40001': r1, '40002': r2, '40003': r3, 'velocity': velocity, 'forward': bool(r3 & 0x0200), 'reverse': bool(r3 & 0x0400)}
            self.state.version = {'firmware': 'Modbus TCP 192.168.0.1:502', 'cpld': ''}
        self.connected, self.connecting = True, False

    def connect(self):
        if self.thread and self.thread.is_alive():
            return {'ok': False, 'message': 'A PLC connection is already active'}
        self.connecting = True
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

    def disconnect(self):
        self.stop_event.set()
        if self.thread:
            self.thread.join(timeout=4)
        return {'ok': True, 'message': 'Disconnected'}

    def command(self, name, channel=None, speed=None, dest=None):
        if name not in ('test_on', 'test_off', 'servo_on', 'servo_off', 'jog_up', 'jog_down', 'halt', 'set_speed'):
            return {'ok': False, 'message': 'Command is not configured'}
        mask = SERVO_ENABLE_MASK if name.startswith('servo_') else TEST_MASK
        enabled = name.endswith('_on')
        try:
            with self.lock:
                if not self.connected or not self.sock:
                    raise ConnectionError('Connect to the PLC first')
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

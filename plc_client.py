"""S7-1200 (snap7) client for TensioPilot, replacing the legacy CTS-600 ActiveX bridge.

Reads a configured DB (default DB100) and writes commands to a second DB
(default DB101). Falls back to a simulation mode when python-snap7 is not
installed or plc_simulate is True, so the dashboard can run for development.
"""
import re
import struct
import threading
import time

try:
    import snap7
    from snap7 import Area
    SNAP7_AVAILABLE = True
except Exception:  # pragma: no cover - depends on environment
    snap7 = None
    Area = None
    SNAP7_AVAILABLE = False

CHANNELS = ["DISP", "BEXT", "LOAD1", "EXT1", "LOAD2", "EXT2", "EXT3", "SUBTIME", "OUTPUT", "LOAD3"]

# Read DB layout (offsets in bytes) - Real = 4 bytes each
READ_LAYOUT = [
    ("DISP", 0), ("BEXT", 4), ("LOAD1", 8), ("EXT1", 12),
    ("LOAD2", 16), ("EXT2", 20), ("EXT3", 24), ("SUBTIME", 28),
    ("OUTPUT", 32), ("LOAD3", 36),
]
SERVO_OFFSET = 40
FAULT_OFFSET = 41
ESTOP_OFFSET = 42
LIMIT_PLUS_OFFSET = 43
LIMIT_MINUS_OFFSET = 44

# Write DB layout
W_SERVO_ENABLE = 0
W_JOG_FORWARD = 1
W_JOG_REVERSE = 2
W_JOG_ENABLE = 3
W_HALT = 4
W_ZERO_TARE = 5
W_RESET = 6
W_AUTO_START = 7
W_JOG_SPEED = 8      # Real
W_TARGET_LOAD = 12   # Real
W_MODE = 16          # Int (2 bytes)

# Optional M-memory (flag) address for servo enable, e.g. "M100.7" or "%M100.7"
SERVO_M_ADDR = None
def _parse_m_addr(addr):
    """Parse 'M100.7' or '%M100.7' into (byte, bit). Returns None if invalid."""
    if not addr:
        return None
    s = str(addr).upper().replace("%", "").replace(" ", "")
    if not s.startswith("M"):
        return None
    s = s[1:]
    if "." not in s:
        return None
    byte_part, bit_part = s.split(".", 1)
    try:
        byte = int(byte_part)
        bit = int(bit_part)
        if 0 <= byte <= 65535 and 0 <= bit <= 7:
            return (byte, bit)
    except ValueError:
        return None
    return None


class PLCClient:
    def __init__(self, state, config):
        self.state = state
        self.config = config
        self.client = None
        self.thread = None
        self.stop_event = threading.Event()
        self.lock = threading.Lock()
        self.connected = False
        self.connecting = False
        self.last_error = ""
        self.sim_servo = False
        self.servo_m_addr = _parse_m_addr(self._cfg("plc_servo_m", None))
        # The supplied TIA project exposes its operator interface as marker
        # bits, not as the DB100/DB101 layout used by the original prototype.
        self.m_command_addrs = {
            "servo": _parse_m_addr(self._cfg("plc_cmd_servo_m", "M100.1")),
            "reset": _parse_m_addr(self._cfg("plc_cmd_reset_m", "M100.0")),
            "home": _parse_m_addr(self._cfg("plc_cmd_home_m", "M100.2")),
            "jog_forward": _parse_m_addr(self._cfg("plc_cmd_jog_forward_m", "M100.3")),
            "jog_reverse": _parse_m_addr(self._cfg("plc_cmd_jog_reverse_m", "M100.4")),
            "stop": _parse_m_addr(self._cfg("plc_cmd_stop_m", "M100.5")),
        }

    # ------------------------------------------------------------------ config
    def _cfg(self, key, default):
        return self.config.get(key, default)

    # ------------------------------------------------------------------ conn
    def connect(self):
        with self.lock:
            if self.thread and self.thread.is_alive():
                return {"ok": False, "message": "A PLC connection is already active"}
            self.last_error = ""
            self.connecting = True
            self.state.connected = False
            self.state.connecting = True
            self.state.last_error = ""
            self.state.values = {name: None for name in CHANNELS}
            self.state.timestamp = ""
            self.state.history.clear()


        simulate = bool(self._cfg("plc_simulate", False)) or not SNAP7_AVAILABLE
        if simulate and not SNAP7_AVAILABLE:
            self.last_error = "python-snap7 not installed; running in simulation mode"
            with self.state.lock:
                self.state.last_error = self.last_error
        self.stop_event.clear()
        self.thread = threading.Thread(target=self._run, args=(simulate,), daemon=True)
        self.thread.start()
        msg = "Connecting (simulation)" if simulate else "Connecting"
        return {"ok": True, "message": msg}

    def disconnect(self):
        self.stop_event.set()
        if self.thread:
            self.thread.join(timeout=5)
            self.thread = None
        if self.client is not None:
            try:
                self.client.disconnect()
            except Exception:
                pass
            self.client = None
        with self.lock:
            self.connected = False
            self.connecting = False
        with self.state.lock:
            self.state.connected = False
            self.state.connecting = False
            self.state.process = None
            self.state.values = {name: None for name in CHANNELS}
            self.state.timestamp = ""
            self.state.servo = False
            self.state.history.clear()
        return {"ok": True, "message": "Disconnected"}

    # ------------------------------------------------------------------ run
    def _run(self, simulate):
        ip = str(self._cfg("plc_ip", "192.168.0.1"))
        rack = int(self._cfg("plc_rack", 0))
        slot = int(self._cfg("plc_slot", 1))
        read_db = int(self._cfg("plc_db", 100))
        write_db = int(self._cfg("plc_write_db", 101))
        cycle_ms = max(50, int(self._cfg("plc_cycle_ms", 200)))
        db_size = int(self._cfg("plc_db_size", 64))

        if not simulate:
            try:
                self.client = snap7.client.Client()
                self.client.connect(ip, rack, slot)
                if not self.client.get_connected():
                    raise RuntimeError("S7 connect returned not-connected")
            except Exception as exc:
                with self.lock:
                    self.last_error = f"S7 connect failed: {exc}"
                with self.state.lock:
                    self.state.connected = False
                    self.state.connecting = False
                    self.state.last_error = self.last_error
                self.client = None
                return

        # ensure write db exists (best effort)
        try:
            if self.client is not None:
                self.client.db_read(write_db, 0, 32)
        except Exception:
            pass

        with self.state.lock:
            self.state.version = {"firmware": f"S7 {ip}", "cpld": "PLC"}
        t0 = time.time()
        try:
            while not self.stop_event.is_set():
                started = time.time()
                data = None
                if simulate:
                    data = self._sim_data(started)
                else:
                    try:
                        data = self.client.db_read(read_db, 0, db_size)
                    except Exception:
                        data = None  # DB may not exist yet; servo can still come from M
                servo_from_m = False
                if self.servo_m_addr and self.client is not None:
                    servo_from_m = self._read_m_bit(*self.servo_m_addr)
                self._parse_sample(data, started, servo_from_m=servo_from_m)
                if not simulate:
                    # keep link alive check
                    if not self.client.get_connected():
                        raise RuntimeError("S7 link lost")
                elapsed = time.time() - started
                time.sleep(max(0.0, (cycle_ms / 1000.0) - elapsed))
        except Exception as exc:
            with self.lock:
                self.last_error = str(exc)
            with self.state.lock:
                self.state.connected = False
                self.state.connecting = False
                self.state.last_error = self.last_error
                self.state.values = {name: None for name in CHANNELS}
                self.state.timestamp = ""
                self.state.servo = False
                self.state.history.clear()
        finally:
            if self.client is not None:
                try:
                    self.client.disconnect()
                except Exception:
                    pass
                self.client = None
            with self.lock:
                self.connected = False
                self.connecting = False

    def _sim_data(self, t):
        import math
        v = bytearray(64)
        # simple sine-ish values
        load = 0.5 + 0.4 * math.sin(t)
        struct.pack_into(">f", v, 8, load)   # LOAD1 kN
        struct.pack_into(">f", v, 0, 10.0 + 5 * math.sin(t * 0.5))  # DISP mm
        struct.pack_into(">f", v, 28, t)  # SUBTIME
        v[40] = 1 if self.sim_servo else 0  # servo status (simulated)
        return bytes(v)

    def _parse_sample(self, data, t, servo_from_m=False):
        values = {name: None for name in CHANNELS}
        q06 = False
        try:
            q06 = bool(self.client.ab_read(0, 1)[0] & 64) if self.client is not None else False
        except Exception:
            q06 = False
        if data is not None:
            for name, off in READ_LAYOUT:
                try:
                    values[name] = struct.unpack(">f", data[off:off + 4])[0]
                except Exception:
                    values[name] = None
        if self.servo_m_addr:
            servo = servo_from_m
        else:
            servo = False
            try:
                servo = bool(data[SERVO_OFFSET])
            except Exception:
                servo = False
        ts = time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(t))
        with self.state.lock:
            self.state.connected = True
            self.state.connecting = False
            self.state.last_error = ""
            self.state.timestamp = ts
            self.state.servo = servo
            self.state.q06 = q06
            self.state.values = values
            sample = {"timestamp": ts, "values": values.copy(), "servo": servo}
            self.state.history.append(sample)
            if self.state.csv_writer:
                self.state.csv_writer.writerow([ts] + [values[n] for n in CHANNELS])
                self.state.csv_file.flush()
        with self.lock:
            self.connected = True
            self.connecting = False

    # ------------------------------------------------------------------ writes
    def _write_byte(self, db, off, val):
        if self.client is None:
            return
        buf = bytearray(self.client.db_read(db, off, 1))
        buf[0] = 1 if val else 0
        self.client.db_write(db, off, bytes(buf))

    def _write_real(self, db, off, val):
        if self.client is None:
            return
        buf = struct.pack(">f", float(val))
        self.client.db_write(db, off, buf)

    def _pulse(self, db, off):
        self._write_byte(db, off, True)
        time.sleep(0.1)
        self._write_byte(db, off, False)

    # ------------------------------------------------------------------ M-memory (flag) helpers
    def _read_m_bit(self, byte, bit):
        if self.client is None:
            return False
        try:
            data = self.client.mb_read(byte, 1)
            return bool(data[0] & (1 << bit))
        except Exception:
            return False

    def read_coil(self, address: str) -> bool:
        """
        Read a coil expressed as %DB<db>.BX<byte>.<bit> or %M<byte>.<bit>.
        The leading '%' is optional.
        Returns True if the bit is set, False otherwise, or raises None on error.
        The method sets self.last_error on failure.
        """
        addr = address.strip()
        if addr.startswith("%"):
            addr = addr[1:]
        # ----- M-memory (e.g. %M100.7) -----
        if addr.upper().startswith("M"):
            parts = addr[1:].split(".", 1)
            if len(parts) != 2:
                self.last_error = f"Bad M-address: {address}"
                return False
            try:
                byte = int(parts[0])
                bit = int(parts[1])
            except ValueError:
                self.last_error = f"Bad M-address: {address}"
                return False
            # use existing helper
            if self.client is None:
                self.last_error = "Not connected to PLC"
                return False
            try:
                data = self.client.mb_read(byte, 1)
                return bool(data[0] & (1 << bit))
            except Exception as e:
                self.last_error = f"Failed to read M-bit {address}: {e}"
                return False
        # ----- Data-Block bit (e.g. %DB7.DBX4.0) -----
        # Expected pattern: DB<db>.BX<byte>.<bit>
        m = re.match(r"^DB(\d+)\.BX(\d+)\.(\d+)$", addr, re.IGNORECASE)
        if m:
            db_num = int(m.group(1))
            byte_num = int(m.group(2))
            bit_num = int(m.group(3))
            if self.client is None:
                self.last_error = "Not connected to PLC"
                return False
            try:
                data = self.client.db_read(db_num, byte_num, 1)
                return bool(data[0] & (1 << bit_num))
            except Exception as e:
                self.last_error = f"Failed to read DB bit {address}: {e}"
                return False
        # ----- Unsupported format -----
        self.last_error = f"Unsupported coil address: {address}"
        return False

    def _write_m_bit(self, byte, bit, val):
        if self.client is None:
            return
        try:
            buf = bytearray(self.client.mb_read(byte, 1))
            if val:
                buf[0] |= (1 << bit)
            else:
                buf[0] &= ~(1 << bit) & 0xFF
            self.client.mb_write(byte, 1, bytes(buf))
        except Exception:
            pass

    def _write_command_m(self, name, val):
        addr = self.m_command_addrs.get(name)
        if not addr:
            raise RuntimeError(f"No PLC marker configured for command '{name}'")
        self._write_m_bit(*addr, val)

    def _pulse_command_m(self, name):
        self._write_command_m(name, True)
        time.sleep(0.1)
        self._write_command_m(name, False)

    def command(self, name, channel=None, speed=None, dest=None):
        if name not in {"halt", "servo_off", "servo_on", "tare", "jog_up", "jog_down", "move_to"}:
            return {"ok": False, "message": "Unsupported controller command"}
        simulate = (self.client is None) or bool(self._cfg("plc_simulate", False))
        if not simulate and self.client is None:
            return {"ok": False, "message": "Connect to the PLC first"}
        if simulate:
            if name == "servo_on":
                self.sim_servo = True
                return {"ok": True, "message": "Simulation: servo ON (not sent to PLC)"}
            if name == "servo_off":
                self.sim_servo = False
                return {"ok": True, "message": "Simulation: servo OFF (not sent to PLC)"}
            return {"ok": True, "message": f"Simulation mode - '{name}' not sent to PLC"}
        use_m_commands = bool(self._cfg("plc_use_m_commands", True))
        write_db = int(self._cfg("plc_write_db", 101))
        try:
            if name == "halt":
                if use_m_commands:
                    self._pulse_command_m("stop")
                    self._write_command_m("jog_forward", False)
                    self._write_command_m("jog_reverse", False)
                else:
                    self._pulse(write_db, W_HALT)
                    self._write_byte(write_db, W_JOG_ENABLE, False)
                    self._write_byte(write_db, W_JOG_FORWARD, False)
                    self._write_byte(write_db, W_JOG_REVERSE, False)
            elif name == "servo_off":
                if use_m_commands:
                    self._write_command_m("servo", False)
                elif self.servo_m_addr:
                    self._write_m_bit(*self.servo_m_addr, False)
                else:
                    self._write_byte(write_db, W_SERVO_ENABLE, False)
            elif name == "servo_on":
                if use_m_commands:
                    self._write_command_m("servo", True)
                elif self.servo_m_addr:
                    self._write_m_bit(*self.servo_m_addr, True)
                else:
                    self._write_byte(write_db, W_SERVO_ENABLE, True)
            elif name == "tare":
                if use_m_commands:
                    return {"ok": False, "message": "Tare is not exposed by the supplied TIA marker interface"}
                self._pulse(write_db, W_ZERO_TARE)
            elif name in {"jog_up", "jog_down"}:
                if use_m_commands:
                    self._write_command_m("jog_forward", name == "jog_up")
                    self._write_command_m("jog_reverse", name == "jog_down")
                else:
                    if speed is not None:
                        self._write_real(write_db, W_JOG_SPEED, speed)
                    self._write_byte(write_db, W_JOG_FORWARD, name == "jog_up")
                    self._write_byte(write_db, W_JOG_REVERSE, name == "jog_down")
                    self._write_byte(write_db, W_JOG_ENABLE, True)
            elif name == "move_to":
                if use_m_commands:
                    return {"ok": False, "message": "Automatic target motion is not exposed by the supplied TIA marker interface"}
                if dest is not None:
                    self._write_real(write_db, W_TARGET_LOAD, dest)
                if speed is not None:
                    self._write_real(write_db, W_JOG_SPEED, speed)
                self._write_byte(write_db, W_AUTO_START, True)
                time.sleep(0.1)
                self._write_byte(write_db, W_AUTO_START, False)
            return {"ok": True, "message": name}
        except Exception as exc:
            return {"ok": False, "message": str(exc)}


_ORIGINAL_COMMAND = PLCClient.command


def _command_with_test(self, name, channel=None, speed=None, dest=None):
    if name in {"test_on", "test_off"}:
        if self.client is None:
            return {"ok": False, "message": "Connect to the PLC first"}
        buf = bytearray(self.client.db_read(7, 4, 1))
        if name == "test_on":
            buf[0] |= 8
        else:
            buf[0] &= 247
        self.client.db_write(7, 4, bytes(buf))
        return {"ok": True, "message": "DB7.DBX4.3 = ON" if name == "test_on" else "DB7.DBX4.3 = OFF"}
    return _ORIGINAL_COMMAND(self, name, channel, speed, dest)


PLCClient.command = _command_with_test




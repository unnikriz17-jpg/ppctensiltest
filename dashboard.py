"""Local TensioPilot dashboard: Modbus controls and serial bridge measurements."""

from collections import deque
import base64
import csv
from datetime import datetime
import hashlib
import hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from http.cookies import SimpleCookie
from io import BytesIO, StringIO
import json
import math
import os
from pathlib import Path
import posixpath
import secrets
import socket
import subprocess
import sys
import threading
import time
from urllib.parse import urlsplit
import webbrowser
import zipfile
import xml.etree.ElementTree as ET

import load_cells
from modbus_client import PLCClient

try:
    import xlsxwriter
except ImportError:
    xlsxwriter = None


ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
CELL_PROFILES = DATA / "load_cell_profiles.json"
RUNTIME_CONFIG = Path(os.environ.get("LOCALAPPDATA", str(DATA))) / "TensioPilot" / "config.json"
PORT = int(os.environ.get("TENSIOPILOT_PORT", "8770"))
TOKEN = secrets.token_hex(24)
AUTH_ITERATIONS = 310_000
AUTH_CONFIG_PATH = DATA / "admin_auth.json"
AUTH_CONFIG_ERROR = ""
ADMIN_USERNAME = ""
ADMIN_PASSWORD_SALT = b""
ADMIN_PASSWORD_HASH = b""
try:
    auth_config = json.loads(AUTH_CONFIG_PATH.read_text(encoding="utf-8"))
    ADMIN_USERNAME = auth_config["username"]
    ADMIN_PASSWORD_SALT = base64.b64decode(auth_config["salt"], validate=True)
    ADMIN_PASSWORD_HASH = base64.b64decode(auth_config["password_hash"], validate=True)
    AUTH_ITERATIONS = int(auth_config.get("iterations", AUTH_ITERATIONS))
    if not isinstance(ADMIN_USERNAME, str) or not ADMIN_USERNAME or len(ADMIN_PASSWORD_SALT) < 16 or len(ADMIN_PASSWORD_HASH) != 32 or AUTH_ITERATIONS < 100_000:
        raise ValueError("Invalid admin auth settings")
except FileNotFoundError:
    AUTH_CONFIG_ERROR = "Admin sign-in is not configured. Run setup_admin.py first."
except (OSError, ValueError, KeyError, TypeError):
    AUTH_CONFIG_ERROR = "Admin sign-in settings are invalid. Run setup_admin.py to recreate them."
SESSION_TTL_SECONDS = 8 * 60 * 60
SESSIONS = {}
LOGIN_ATTEMPTS = {}
AUTH_LOCK = threading.Lock()
CHANNELS = ["DISP", "BEXT", "LOAD1", "EXT1", "LOAD2", "EXT2", "EXT3", "SUBTIME", "OUTPUT", "LOAD3"]
DISPLACEMENT_MOTOR_SPEED_FACTOR = 0.625
DEFAULT_CONFIG = {
    "testing_data_folder": str(DATA / "logs"),
    "specimen_lot_id": "9744", "specimen_shape": "bar(Cylindrical)",
    "lot_quantity": 9, "out_diameter_mm": 0.0, "lot_od_values": [], "load_capacity_kn": 19.61,
    "test_space": "Front", "load_channel": "LOAD1", "load_cell_capacity_kg": 2000,
    "plc_load_word_order": "high", "strain_channel": "DISP",
    "cable_quantity": 6, "gauge_length_mm": 15000, "load_unit": "N",
    "analog_output_enabled": True, "analog_full_scale_v": 5,
    "single_cable_full_scale_n": 50, "analog_strain_percent": 10,
    "preload_n": 20, "break_detection_percent": 50,
    "rated_breaking_force_n": 0, "execute_rts": False,
    "plc_ip": "192.168.0.1", "plc_rack": 0, "plc_slot": 1,
    "plc_db": 100, "plc_write_db": 101, "plc_db_size": 64,
    "plc_cycle_ms": 200, "plc_simulate": False,
    "bridge_port": 1, "bridge_baud": 115200, "bridge_interval_ms": 200,
    "report_template": [
        {"item": "Company", "parameter": "BELDEN"},
        {"item": "MaterialType", "parameter": "2mm SX SM G657A1 LSZH Cable ylw"},
        {"item": "Operator", "parameter": "AB"},
        {"item": "RelativeHumidity", "parameter": "20"},
        {"item": "Reportheader", "parameter": ""},
        {"item": "Model", "parameter": ""},
        {"item": "Standard", "parameter": "GB/T 228-2002"},
        {"item": "Temperature", "parameter": ""},
    ],
    "stages": [
        {"type": "enter_test"},
        {"type": "target_load", "control_channel": "load", "speed_n_s": 10,
         "aim_channel": "load", "target_n": 150, "next_step": "hold_aim",
         "hold_s": 60, "detect_break": False},
        {"type": "target_load", "control_channel": "load", "speed_n_s": 20,
         "aim_channel": "load", "target_n": 250, "next_step": "hold_control",
         "hold_s": 60, "detect_break": False},
    ],
}


def read_tensiopilot_excel_curves(content):
    """Read time/load curve columns from a TensioPilot Excel workbook."""
    main_ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    office_rel_ns = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    package_rel_ns = "http://schemas.openxmlformats.org/package/2006/relationships"
    with zipfile.ZipFile(BytesIO(content)) as workbook:
        workbook_xml = ET.fromstring(workbook.read("xl/workbook.xml"))
        relations_xml = ET.fromstring(workbook.read("xl/_rels/workbook.xml.rels"))
        relations = {item.attrib.get("Id"): item.attrib.get("Target", "")
                     for item in relations_xml.findall(f"{{{package_rel_ns}}}Relationship")}
        data_sheet = next((item for item in workbook_xml.findall(f".//{{{main_ns}}}sheet")
                           if item.attrib.get("name", "").strip().lower() == "data"), None)
        if data_sheet is None:
            raise ValueError("This workbook has no Data sheet.")
        target = relations.get(data_sheet.attrib.get(f"{{{office_rel_ns}}}id"), "")
        if not target:
            raise ValueError("The workbook Data sheet could not be located.")
        sheet_path = target.lstrip("/")
        if not sheet_path.startswith("xl/"):
            sheet_path = posixpath.normpath(posixpath.join("xl", sheet_path))

        shared_strings = []
        if "xl/sharedStrings.xml" in workbook.namelist():
            strings_xml = ET.fromstring(workbook.read("xl/sharedStrings.xml"))
            shared_strings = ["".join(node.text or "" for node in item.findall(f".//{{{main_ns}}}t"))
                              for item in strings_xml.findall(f"{{{main_ns}}}si")]

        def column_number(reference):
            number = 0
            for character in reference:
                if not character.isalpha():
                    break
                number = number * 26 + ord(character.upper()) - ord("A") + 1
            return number - 1

        def cell_text(cell):
            cell_type = cell.attrib.get("t")
            if cell_type == "inlineStr":
                return "".join(node.text or "" for node in cell.findall(f".//{{{main_ns}}}t"))
            value = cell.find(f"{{{main_ns}}}v")
            if value is None or value.text is None:
                return ""
            if cell_type == "s":
                try:
                    return shared_strings[int(value.text)]
                except (ValueError, IndexError):
                    return ""
            return value.text

        sheet_xml = ET.fromstring(workbook.read(sheet_path))
        rows = []
        for row in sheet_xml.findall(f".//{{{main_ns}}}sheetData/{{{main_ns}}}row"):
            cells = {}
            for cell in row.findall(f"{{{main_ns}}}c"):
                reference = cell.attrib.get("r", "")
                if reference:
                    cells[column_number(reference)] = cell_text(cell)
            rows.append(cells)

    if not rows:
        raise ValueError("The Data sheet is empty.")
    header = rows[0]
    curves = []
    for column, label in sorted(header.items()):
        header_text = str(label).strip()
        suffix = " time (sec)"
        if not header_text.lower().endswith(suffix):
            continue
        load_column = column + 1
        load_header = str(header.get(load_column, "")).strip()
        load_suffix = " load (n)"
        if not load_header.lower().endswith(load_suffix):
            continue
        key = header_text[:-len(suffix)].strip() or f"Curve {len(curves) + 1}"
        points = []
        for row in rows[1:]:
            try:
                x_value = float(row.get(column, ""))
                y_value = float(row.get(load_column, ""))
            except (TypeError, ValueError):
                continue
            if math.isfinite(x_value) and math.isfinite(y_value):
                points.append([x_value, y_value])
        if points:
            curves.append({"key": key, "points": points})
    if not curves:
        raise ValueError("No TensioPilot time/load curves were found in the Data sheet.")
    return curves


def _read_excel_sheet_rows(content, sheet_name):
    main_ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    office_rel_ns = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
    package_rel_ns = "http://schemas.openxmlformats.org/package/2006/relationships"
    with zipfile.ZipFile(BytesIO(content)) as workbook:
        workbook_xml = ET.fromstring(workbook.read("xl/workbook.xml"))
        relations_xml = ET.fromstring(workbook.read("xl/_rels/workbook.xml.rels"))
        relations = {item.attrib.get("Id"): item.attrib.get("Target", "")
                     for item in relations_xml.findall(f"{{{package_rel_ns}}}Relationship")}
        sheet = next((item for item in workbook_xml.findall(f".//{{{main_ns}}}sheet")
                      if item.attrib.get("name", "").strip().lower() == sheet_name.lower()), None)
        if sheet is None:
            raise ValueError(f"The workbook has no {sheet_name} sheet.")
        target = relations.get(sheet.attrib.get(f"{{{office_rel_ns}}}id"), "")
        if not target:
            raise ValueError(f"The workbook {sheet_name} sheet could not be located.")
        target = target.lstrip("/")
        path = target if target.startswith("xl/") else posixpath.normpath(posixpath.join("xl", target))
        shared = []
        if "xl/sharedStrings.xml" in workbook.namelist():
            strings = ET.fromstring(workbook.read("xl/sharedStrings.xml"))
            shared = ["".join(node.text or "" for node in entry.findall(f".//{{{main_ns}}}t"))
                      for entry in strings.findall(f"{{{main_ns}}}si")]

        def col_index(reference):
            number = 0
            for char in reference:
                if not char.isalpha():
                    break
                number = number * 26 + ord(char.upper()) - ord("A") + 1
            return number - 1

        def value_of(cell):
            cell_type = cell.attrib.get("t")
            if cell_type == "inlineStr":
                return "".join(node.text or "" for node in cell.findall(f".//{{{main_ns}}}t"))
            value = cell.find(f"{{{main_ns}}}v")
            if value is None or value.text is None:
                return ""
            if cell_type == "s":
                try:
                    return shared[int(value.text)]
                except (ValueError, IndexError):
                    return ""
            return value.text

        sheet_xml = ET.fromstring(workbook.read(path))
        indexed_rows = {}
        for row in sheet_xml.findall(f".//{{{main_ns}}}sheetData/{{{main_ns}}}row"):
            cells = {}
            for cell in row.findall(f"{{{main_ns}}}c"):
                reference = cell.attrib.get("r", "")
                if reference:
                    cells[col_index(reference)] = value_of(cell)
            try:
                row_number = int(row.attrib.get("r", "0"))
            except ValueError:
                row_number = 0
            if row_number > 0:
                indexed_rows[row_number] = cells
        return [
            [indexed_rows.get(row_number, {}).get(index, "")
             for index in range(max(indexed_rows.get(row_number, {}), default=-1) + 1)]
            for row_number in range(1, max(indexed_rows, default=0) + 1)
        ]


def build_tensiopilot_method_xlsx(request_data):
    if xlsxwriter is None:
        raise RuntimeError("Excel export requires XlsxWriter. Install the project requirements first.")
    settings = request_data.get("settings") if isinstance(request_data, dict) else {}
    settings = settings if isinstance(settings, dict) else {}
    raw_programs = request_data.get("programs") if isinstance(request_data, dict) else []
    programs = raw_programs[:50] if isinstance(raw_programs, list) else []
    output = BytesIO()
    workbook = xlsxwriter.Workbook(output, {"in_memory": True})
    method_sheet = workbook.add_worksheet("Test Method")
    programs_sheet = workbook.add_worksheet("Calibration Programs")
    title_format = workbook.add_format({"bold": True, "font_size": 14, "bg_color": "#0B2A3F", "font_color": "#FFFFFF"})
    header_format = workbook.add_format({"bold": True, "bg_color": "#DCEEF0", "border": 1})
    section_format = workbook.add_format({"bold": True, "bg_color": "#DCEEF0", "border": 1})
    method_sheet.set_column("A:A", 24)
    method_sheet.set_column("B:B", 20)
    method_sheet.set_column("C:E", 18)
    method_sheet.write("A1", "TensioPilot Test Method", title_format)
    method_sheet.write_row("A3", ["Specimen setting", "Value"], header_format)
    method_sheet.write("A4", "LOT ID")
    method_sheet.write("B4", str(settings.get("specimen_lot_id", "")))
    for cell, key in (("A5", "lot_quantity"), ("A6", "out_diameter_mm")):
        method_sheet.write(cell, "LOT quantity" if key == "lot_quantity" else "Diameter (mm)")
        value = settings.get(key, "")
        try:
            method_sheet.write_number(cell.replace("A", "B"), float(value))
        except (TypeError, ValueError):
            method_sheet.write(cell.replace("A", "B"), str(value))
    method_sheet.merge_range("A9:E9", "Control Setup", section_format)
    method_sheet.write_row("A10", ["Program", "Target value", "Speed (mm/s)", "Holding time (s)", "Direction"], header_format)
    for row_index, program in enumerate(programs, start=10):
        if not isinstance(program, dict):
            continue
        method_sheet.write_number(row_index, 0, row_index - 9)
        for column, key in ((1, "target"), (2, "speed"), (3, "hold"), (4, "direction")):
            value = program.get(key, "")
            try:
                if column < 4 and str(value).strip():
                    method_sheet.write_number(row_index, column, float(value))
                else:
                    method_sheet.write(row_index, column, str(value))
            except (TypeError, ValueError):
                method_sheet.write(row_index, column, str(value))
    programs_sheet.set_column("A:A", 12)
    programs_sheet.set_column("B:C", 20)
    programs_sheet.set_column("D:D", 16)
    programs_sheet.set_column("E:E", 16)
    programs_sheet.write_row("A1", ["Program", "Target load", "Speed (mm/s)", "Direction", "Hold (s)"], header_format)
    for index, program in enumerate(programs, start=2):
        if not isinstance(program, dict):
            continue
        values = [index - 1, program.get("target", ""), program.get("speed", ""), program.get("direction", "forward"), program.get("hold", "")]
        for column, value in enumerate(values):
            if column == 0:
                programs_sheet.write_number(index - 1, column, value)
                continue
            try:
                if column in {1, 2, 4} and str(value).strip():
                    programs_sheet.write_number(index - 1, column, float(value))
                else:
                    programs_sheet.write(index - 1, column, str(value))
            except (TypeError, ValueError):
                programs_sheet.write(index - 1, column, str(value))
    workbook.close()
    return output.getvalue()


def read_tensiopilot_method_xlsx(content):
    rows = _read_excel_sheet_rows(content, "Test Method")
    programs_rows = _read_excel_sheet_rows(content, "Calibration Programs")
    if not rows or not rows[0] or str(rows[0][0]).strip() != "TensioPilot Test Method":
        raise ValueError("This is not a TensioPilot Test Method workbook.")
    labels = {str(row[0]).strip().lower():row[1] for row in rows if len(row) > 1}
    quantity = float(labels.get("lot quantity", 0) or 0)
    diameter_text = labels.get("diameter (mm)", "")
    settings = {
        "specimen_lot_id":str(labels.get("lot id", "")),
        "lot_quantity":int(quantity),
        "out_diameter_mm":float(diameter_text or 0),
    }
    if int(quantity) != quantity or quantity < 1 or quantity > 1000:
        raise ValueError("LOT quantity in the method workbook must be from 1 to 1000.")
    if not math.isfinite(settings["out_diameter_mm"]) or settings["out_diameter_mm"] < 0:
        raise ValueError("Diameter in the method workbook must be a valid non-negative number.")
    programs = []
    for row in programs_rows[1:51]:
        if not any(str(value).strip() for value in row):
            continue
        values = row + [""] * max(0, 5 - len(row))
        programs.append({
            "id":len(programs) + 1,
            "target":str(values[1]),
            "speed":str(values[2] or "10"),
            "direction":"backward" if str(values[3]).strip().lower() == "backward" else "forward",
            "hold":str(values[4] or "0"),
        })
    return {"format":"tensiopilot-test-method-v1", "settings":settings, "programs":programs}


class ControllerState:
    def __init__(self):
        self.lock = threading.RLock()
        self.command_lock = threading.Lock()
        self.process = None
        self.bridge_thread = None
        self.bridge_connected = False
        self.bridge_connecting = False
        self.bridge_error = ""
        self.bridge_servo = None
        self.plc = None
        self.connected = False
        self.connecting = False
        self.last_error = ""
        self.version = {"firmware": "", "cpld": ""}
        self.values = {name: None for name in CHANNELS}
        self.plc_load_raw = None
        self.timestamp = ""
        self.servo = False
        self.sos_active = None
        self.sos_lockout = False
        self.sos_checked = False
        self.forward_limit_active = None
        self.reverse_limit_active = None
        self.forward_limit_latched = False
        self.reverse_limit_latched = False
        self.history = deque(maxlen=400)
        self.pending = {}
        self.csv_file = None
        self.csv_writer = None
        self.last_log = ""
        self.config = dict(DEFAULT_CONFIG)
        config_path = DATA / "config.json"
        if config_path.exists():
            try:
                self.config.update(json.loads(config_path.read_text(encoding="utf-8")))
            except (OSError, ValueError):
                pass
        if RUNTIME_CONFIG.exists():
            try:
                self.config.update(json.loads(RUNTIME_CONFIG.read_text(encoding="utf-8")))
            except (OSError, ValueError):
                pass
        self.config["load_channel"] = "LOAD1"
        self.last_log = self._latest_csv(Path(self.config["testing_data_folder"]), DATA / "logs")

    @staticmethod
    def _latest_csv(*folders):
        candidates = []
        for folder in folders:
            try:
                candidates.extend(path for path in Path(folder).glob("*.csv") if path.is_file())
            except OSError:
                continue
        if not candidates:
            return ""
        try:
            return str(max(candidates, key=lambda path: path.stat().st_mtime))
        except OSError:
            return ""

    def set_testing_data_folder(self, value):
        folder = Path(str(value).strip()).expanduser()
        if not folder.is_absolute() or not folder.is_dir():
            return {"ok": False, "message": "Enter the full path of an existing folder"}
        with self.lock:
            if self.csv_file:
                return {"ok": False, "message": "Stop recording before changing the folder"}
            updated = dict(self.config)
            updated["testing_data_folder"] = str(folder.resolve())
            self.config = updated
            try:
                RUNTIME_CONFIG.parent.mkdir(parents=True, exist_ok=True)
                RUNTIME_CONFIG.write_text(json.dumps(updated, indent=2), encoding="utf-8")
            except OSError:
                pass
            self.last_log = self._latest_csv(folder)
        return {"ok": True, "message": f"Testing data folder saved: {folder}"}

    def _read_output(self, process):
        try:
            for line in process.stdout:
                parts = line.rstrip("\r\n").split("\t")
                with self.lock:
                    if parts[0] == "LINK" and len(parts) >= 3:
                        self.bridge_connected, self.bridge_connecting = True, False
                        self.bridge_error = ""
                    elif parts[0] == "VERSION" and len(parts) >= 3:
                        self.bridge_version = {"firmware": parts[1], "cpld": parts[2]}
                    elif parts[0] == "SAMPLE" and len(parts) >= 13:
                        self.timestamp = parts[1]
                        self.bridge_servo = parts[2] == "1"
                        self.values = {name: self._number(value) for name, value in zip(CHANNELS, parts[3:13])}
                        self.values["LOAD1"] = self._plc_load_kn()
                        sample = {"timestamp": self.timestamp, "values": self.values.copy(), "servo": self.bridge_servo}
                        self.history.append(sample)
                        if self.csv_writer:
                            self.csv_writer.writerow([self.timestamp] + [self.values[name] for name in CHANNELS])
                            self.csv_file.flush()
                    elif parts[0] == "ACK" and len(parts) >= 4:
                        pending = self.pending.get(parts[1])
                        if pending:
                            pending["result"] = {"ok": parts[2] == "OK", "message": parts[3]}
                            pending["event"].set()
                    elif parts[0] == "ERROR":
                        self.bridge_error = " ".join(parts[1:])
        finally:
            with self.lock:
                if self.process is process:
                    self.bridge_connected = self.bridge_connecting = False
                    self.process = None
                    if not self.connected:
                        self._stop_recording()
                    self.values = {name: None for name in CHANNELS}
                    self.values["LOAD1"] = self._plc_load_kn()
                    self.timestamp = ""
                    self.bridge_servo = None
                    if process.poll() not in (None, 0) and not self.bridge_error:
                        self.bridge_error = "Controller bridge exited"

    def _start_bridge(self):
        with self.lock:
            if self.process is not None:
                return {"ok": True, "message": "Controller is already online or connecting"}
            executable = ROOT / "ControllerBridge.exe"
            if not executable.is_file():
                self.bridge_error = "ControllerBridge.exe was not found"
                return {"ok": False, "message": self.bridge_error}
            port = int(self.config.get("bridge_port", 1))
            baud = int(self.config.get("bridge_baud", 115200))
            interval = int(self.config.get("bridge_interval_ms", 200))
            try:
                process = subprocess.Popen(
                    [str(executable), str(port), str(baud), str(interval)],
                    cwd=str(ROOT), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT, text=True, bufsize=1,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                )
            except (OSError, ValueError) as exc:
                self.bridge_error = f"Measurement bridge: {exc}"
                return {"ok": False, "message": self.bridge_error}
            self.process = process
            self.bridge_connecting = True
            self.bridge_connected = False
            self.bridge_error = ""
            self.bridge_thread = threading.Thread(target=self._read_output, args=(process,), daemon=True)
            self.bridge_thread.start()
            return {"ok": True, "message": f"Connecting controller on COM{port}"}

    def _stop_bridge(self):
        with self.lock:
            process = self.process
            reader = self.bridge_thread
            self.process = None
            self.bridge_thread = None
            self.bridge_connected = self.bridge_connecting = False
            self.bridge_servo = None
        if process is None:
            return
        try:
            if process.poll() is None:
                process.stdin.write("QUIT\n")
                process.stdin.flush()
                process.wait(timeout=2)
        except (OSError, subprocess.TimeoutExpired):
            if process.poll() is None:
                process.kill()
                process.wait(timeout=2)
        finally:
            if reader is not None:
                reader.join(timeout=2)
            if process.stdin:
                process.stdin.close()
            if process.stdout:
                process.stdout.close()

    def controller_online(self):
        return self._start_bridge()

    def controller_offline(self):
        self._stop_bridge()
        with self.lock:
            if not self.connected:
                self._stop_recording()
            self.values = {name: None for name in CHANNELS}
            self.values["LOAD1"] = self._plc_load_kn()
            self.timestamp = ""
            self.bridge_error = ""
        return {"ok": True, "message": "Controller offline"}

    def _plc_load_kn(self):
        if self.plc_load_raw is None:
            return None
        return self.plc_load_raw / 1000

    def _bridge_command(self, name, channel=None, speed=None, compare=None, dest=None, arrived=None):
        with self.command_lock:
            with self.lock:
                process = self.process
                if not self.bridge_connected or process is None or process.poll() is not None:
                    return {"ok": False, "message": "Bring the measurement controller Online first"}
                command_id = secrets.token_hex(8)
                pending = {"event": threading.Event(), "result": None}
                self.pending[command_id] = pending
            try:
                if name in {"tare", "halt"}:
                    suffix = f"\t{CHANNELS.index(channel)}"
                elif name == "move_to":
                    suffix = f"\t{CHANNELS.index(channel)}\t{float(speed)}\t{CHANNELS.index(compare)}\t{float(dest)}\t{int(arrived)}"
                else:
                    suffix = ""
                process.stdin.write(f"CMD\t{command_id}\t{name}{suffix}\n")
                process.stdin.flush()
                if not pending["event"].wait(5):
                    return {"ok": False, "message": "Controller did not acknowledge the servo command"}
                return pending["result"]
            except (OSError, ValueError) as exc:
                return {"ok": False, "message": f"Controller command failed: {exc}"}
            finally:
                with self.lock:
                    self.pending.pop(command_id, None)

    @staticmethod
    def _number(value):
        try:
            number = float(value)
            return number if number == number and abs(number) != float("inf") else None
        except ValueError:
            return None

    def connect(self, port=1, baud=115200):
        stale_plc = None
        with self.lock:
            if self.plc is not None:
                plc_thread = self.plc.thread
                plc_active = bool(
                    self.connected or self.connecting or self.plc.connected or
                    self.plc.connecting or (plc_thread and plc_thread.is_alive())
                )
                if plc_active:
                    return {"ok": False, "message": "A PLC connection is already active"}
                # The previous connection attempt failed after its worker
                # stopped, but the owner reference was still retained. Clear
                # that stale session so the user can reconnect without
                # restarting the dashboard.
                stale_plc = self.plc
                self.plc = None
            self.last_error = ""
            self.connecting = True
            self.values = {name: None for name in CHANNELS}
            self.plc_load_raw = None
            self.timestamp = ""
            self.history.clear()
            self.plc = PLCClient(self, self.config)
        if stale_plc is not None:
            stale_plc.disconnect()
        result = self.plc.connect()
        if not result.get("ok"):
            with self.lock:
                self.plc = None
                self.connecting = False
        return result

    def disconnect(self):
        self._stop_bridge()
        with self.lock:
            plc = self.plc
            self.plc = None
            self._stop_recording()
            self.values = {name: None for name in CHANNELS}
            self.plc_load_raw = None
            self.timestamp = ""
            self.history.clear()
        if not plc:
            return {"ok": True, "message": "Already disconnected"}
        return plc.disconnect()

    def command(self, name, channel=None, speed=None, dest=None, compare=None, arrived=2):
        if name not in {"test_on", "test_off", "servo_on", "servo_off", "tare", "move_to", "controller_halt", "jog_up", "jog_down", "halt", "set_speed"}:
            return {"ok": False, "message": "Unsupported controller command"}
        if name in {"test_on", "test_off", "servo_on", "servo_off"}:
            with self.lock:
                if self.sos_lockout:
                    return {"ok": False, "message": "Release the emergency button before using servo controls."}
                if not self.sos_checked:
                    return {"ok": False, "message": "Read PLC emergency input 40003.13 before using servo controls."}
            # Servo enable is implemented in the S7-1200 Modbus command word.
            # Prefer the PLC path whenever the PLC connection is active;
            # otherwise retain the serial controller behavior for servo power.
            with self.lock:
                plc = self.plc
                plc_connected = bool(self.connected and plc and plc.connected)
            if not plc_connected:
                if name in {"test_on", "test_off"}:
                    return {"ok": False, "message": "Connect to the PLC before using Test ON/OFF"}
                return self._bridge_command(name)
            return plc.command(name)
        if name == "tare":
            if channel not in CHANNELS:
                return {"ok": False, "message": "Invalid tare channel"}
            with self.lock:
                plc = self.plc
                if not self.connected or not plc or not plc.connected:
                    return {"ok": False, "message": "Connect the PLC before taring"}
                if channel != "LOAD1" and (not self.bridge_connected or self.process is None or self.process.poll() is not None):
                    return {"ok": False, "message": "Bring the measurement controller Online before taring"}
            plc_result = plc.command("tare")
            if not plc_result.get("ok"):
                return plc_result
            if channel == "LOAD1":
                return {"ok": True, "message": "PLC Load Tare Zero pulse sent"}
            bridge_result = self._bridge_command("tare", channel)
            if not bridge_result.get("ok"):
                return bridge_result
            return {"ok": True, "message": f"Tare Zero sent to PLC and {channel} measurement"}
        if name == "move_to":
            if channel not in CHANNELS or compare not in CHANNELS:
                return {"ok": False, "message": "Invalid automatic control or target channel"}
            try:
                speed = float(speed); dest = float(dest); arrived = int(arrived)
                if speed <= 0 or arrived not in {0, 1, 2}:
                    raise ValueError
            except (TypeError, ValueError):
                return {"ok": False, "message": "Invalid automatic stage parameters"}
            if channel == "DISP":
                speed *= DISPLACEMENT_MOTOR_SPEED_FACTOR
            return self._bridge_command(name, channel, speed, compare, dest, arrived)
        if name == "controller_halt":
            if channel not in CHANNELS:
                return {"ok": False, "message": "Invalid automatic control channel"}
            return self._bridge_command("halt", channel)
        with self.command_lock:
            with self.lock:
                if not self.connected or not self.plc:
                    return {"ok": False, "message": "Connect to the PLC first"}
                if name == "tare" and channel not in CHANNELS:
                    return {"ok": False, "message": "Invalid tare channel"}
                if name in {"jog_up", "jog_down"}:
                    if channel not in CHANNELS:
                        return {"ok": False, "message": "Invalid jog channel"}
                    try:
                        speed = float(speed)
                        if speed <= 0:
                            return {"ok": False, "message": "Jog speed must be positive"}
                    except (TypeError, ValueError):
                        return {"ok": False, "message": "Invalid jog speed"}
                    if channel == "DISP":
                        speed *= DISPLACEMENT_MOTOR_SPEED_FACTOR
            return self.plc.command(name, channel=channel, speed=speed, dest=dest)

    def save_config(self, values):
        try:
            raw_lot_od_values = values.get("lot_od_values", self.config.get("lot_od_values", []))
            if not isinstance(raw_lot_od_values, list) or len(raw_lot_od_values) > 50:
                raise ValueError("Invalid LOT outer diameter list")
            default_diameter = float(values["out_diameter_mm"])
            lot_od_values = [
                float(raw_lot_od_values[index]) if index < len(raw_lot_od_values) and raw_lot_od_values[index] is not None
                else default_diameter
                for index in range(50)
            ]
            config = {
                "specimen_lot_id": str(values["specimen_lot_id"])[:32],
                "specimen_shape": str(values["specimen_shape"]),
                "lot_quantity": int(values["lot_quantity"]),
                "out_diameter_mm": float(values["out_diameter_mm"]),
                "lot_od_values": lot_od_values,
                "load_capacity_kn": float(values["load_capacity_kn"]),
                "test_space": str(values["test_space"])[:32],
                "load_channel": "LOAD1",
                "load_cell_capacity_kg": int(values.get("load_cell_capacity_kg", self.config.get("load_cell_capacity_kg", 2000))),
                "plc_load_word_order": str(values.get("plc_load_word_order", "high")),
                "strain_channel": str(values["strain_channel"]),
                "cable_quantity": int(values["cable_quantity"]),
                "gauge_length_mm": float(values["gauge_length_mm"]),
                "load_unit": str(values["load_unit"]),
                "analog_output_enabled": bool(values["analog_output_enabled"]),
                "analog_full_scale_v": float(values["analog_full_scale_v"]),
                "single_cable_full_scale_n": float(values["single_cable_full_scale_n"]),
                "analog_strain_percent": float(values["analog_strain_percent"]),
                "preload_n": float(values["preload_n"]),
                "break_detection_percent": float(values["break_detection_percent"]),
                "rated_breaking_force_n": float(values["rated_breaking_force_n"]),
                "execute_rts": bool(values["execute_rts"]),
                "plc_ip": str(values.get("plc_ip", "192.168.0.1"))[:64],
                "plc_rack": int(values.get("plc_rack", 0)),
                "plc_slot": int(values.get("plc_slot", 1)),
                "plc_db": int(values.get("plc_db", 100)),
                "plc_write_db": int(values.get("plc_write_db", 101)),
                "plc_db_size": int(values.get("plc_db_size", 64)),
                "plc_cycle_ms": int(values.get("plc_cycle_ms", 200)),
                "plc_simulate": bool(values.get("plc_simulate", False)),
                "bridge_port": int(self.config.get("bridge_port", 1)),
                "bridge_baud": int(self.config.get("bridge_baud", 115200)),
                "bridge_interval_ms": int(self.config.get("bridge_interval_ms", 200)),
                "testing_data_folder": str(self.config.get("testing_data_folder", DATA / "logs")),
                "report_template": [
                    {"item": str(row.get("item", ""))[:80], "parameter": str(row.get("parameter", ""))[:240]}
                    for row in values.get("report_template", self.config.get("report_template", []))
                    if isinstance(row, dict)
                ][:50],
                "stages": values["stages"],
            }
            if config["load_channel"] not in {"LOAD1", "LOAD2", "LOAD3"}:
                raise ValueError("Invalid load channel")
            if config["load_cell_capacity_kg"] not in {2000, 250, 50}:
                raise ValueError("Invalid load cell selection")
            if config["plc_load_word_order"] not in {"high", "low"}:
                raise ValueError("Invalid PLC load word order")
            if config["strain_channel"] not in {"DISP", "BEXT", "EXT1", "EXT2", "EXT3"}:
                raise ValueError("Invalid strain channel")
            if config["load_unit"] not in {"N", "kN"}:
                raise ValueError("Invalid load unit")
            if config["specimen_shape"] not in {"bar(Cylindrical)", "Tube", "plate(Rectangular)", "others(Area)"}:
                raise ValueError("Invalid specimen shape")
            if not (1 <= config["lot_quantity"] <= 1000 and 0 <= config["load_capacity_kn"] <= 1000000):
                raise ValueError("Lot quantity or load capacity out of range")
            if not (0 <= config["out_diameter_mm"] <= 1000000):
                raise ValueError("Out diameter out of range")
            if any(not (0 <= diameter <= 1000000) for diameter in config["lot_od_values"]):
                raise ValueError("LOT outer diameter out of range")
            if not (1 <= config["cable_quantity"] <= 1000 and 0 < config["gauge_length_mm"] <= 1000000):
                raise ValueError("Cable quantity or gauge length out of range")
            if not (1 <= config["bridge_port"] <= 256 and 300 <= config["bridge_baud"] <= 4000000 and 100 <= config["bridge_interval_ms"] <= 60000):
                raise ValueError("Bridge port, baud, or interval out of range")
            if not isinstance(config["stages"], list) or len(config["stages"]) > 50:
                raise ValueError("Invalid stage list")
            for stage in config["stages"]:
                if stage.get("type") not in {"enter_test", "target_load"}:
                    raise ValueError("Invalid stage type")
                if stage.get("type") == "target_load":
                    if stage.get("control_channel", "load") not in {"displacement", "long_extension", "load", "extension", "strain", "time"}:
                        raise ValueError("Invalid stage control channel")
                    if stage.get("aim_channel", "load") not in {"displacement", "long_extension", "load", "extension", "strain"}:
                        raise ValueError("Invalid stage aim channel")
                    if stage.get("direction", "front") not in {"front", "back"}:
                        raise ValueError("Invalid stage direction")
                    if stage.get("next_step", "hold_aim") not in {"continue", "hold_control", "hold_aim"}:
                        raise ValueError("Invalid stage next step")
                    if stage.get("detect_break") is not None and not isinstance(stage.get("detect_break"), bool):
                        raise ValueError("Invalid stage break detection")
                    if not (0 < float(stage["speed_n_s"]) <= 100000 and 0 <= float(stage["target_n"]) <= 10000000 and 0 <= float(stage["hold_s"]) <= 86400):
                        raise ValueError("Stage value out of range")
            DATA.mkdir(exist_ok=True)
            try:
                RUNTIME_CONFIG.parent.mkdir(parents=True, exist_ok=True)
                RUNTIME_CONFIG.write_text(json.dumps(config, indent=2), encoding="utf-8")
            except OSError:
                pass
            with self.lock:
                self.config = config
            return {"ok": True, "message": "Specimen and stage settings saved locally"}
        except (KeyError, TypeError, ValueError, OSError) as exc:
            return {"ok": False, "message": str(exc)}

    def start_recording(self):
        with self.lock:
            if not self.connected:
                return {"ok": False, "message": "Connect the PLC first"}
            if self.csv_file:
                return {"ok": False, "message": "Recording is already active"}
            folder = Path(self.config["testing_data_folder"])
            try:
                folder.mkdir(parents=True, exist_ok=True)
            except OSError as exc:
                return {"ok": False, "message": f"Cannot use testing data folder: {exc}"}
            path = folder / ("tensiopilot_" + datetime.now().strftime("%Y%m%d_%H%M%S") + ".csv")
            try:
                self.csv_file = path.open("w", newline="", encoding="utf-8")
            except OSError as exc:
                return {"ok": False, "message": f"Cannot write testing data: {exc}"}
            self.csv_writer = csv.writer(self.csv_file)
            self.csv_writer.writerow(["timestamp"] + CHANNELS)
            self.last_log = str(path)
            return {"ok": True, "message": str(path)}

    def _stop_recording(self):
        if self.csv_file:
            self.csv_file.close()
        self.csv_file = self.csv_writer = None

    def stop_recording(self):
        with self.lock:
            self._stop_recording()
            return {"ok": True, "message": self.last_log or "Recording stopped"}

    def _report_source(self, config):
        candidates = []
        if self.last_log:
            candidates.append(Path(self.last_log))
        candidates.append(Path(config["testing_data_folder"]))
        candidates.append(DATA / "logs")
        paths = []
        for candidate in candidates:
            if candidate.is_file():
                paths.append(candidate)
            else:
                latest = self._latest_csv(candidate)
                if latest:
                    paths.append(Path(latest))
        if not paths:
            return None
        try:
            return max(paths, key=lambda path: path.stat().st_mtime)
        except OSError:
            return paths[0]

    def build_csv_report(self):
        with self.lock:
            config = dict(self.config)
            history = list(self.history)
        source = self._report_source(config)
        if source and source.is_file():
            return source.read_bytes()
        output = StringIO(newline="")
        writer = csv.writer(output)
        writer.writerow(["timestamp"] + CHANNELS)
        for sample in history:
            values = sample.get("values", {})
            writer.writerow([sample.get("timestamp", "")] + [values.get(name, "") for name in CHANNELS])
        return output.getvalue().encode("utf-8")

    def _legacy_excel_report(self):
        if xlsxwriter is None:
            raise RuntimeError("Excel export requires XlsxWriter. Install the project requirements first.")
        with self.lock:
            config = dict(self.config)
            history = list(self.history)
        path = self._report_source(config)

        def finite(value):
            try:
                number = float(value)
                return number if math.isfinite(number) else None
            except (TypeError, ValueError):
                return None

        rows = []
        if path and path.is_file():
            with path.open("r", newline="", encoding="utf-8") as handle:
                for source in csv.DictReader(handle):
                    raw_strain = finite(source.get(config.get("strain_channel", "DISP")))
                    raw_load = finite(source.get(config.get("load_channel", "LOAD1")))
                    gauge = finite(config.get("gauge_length_mm"))
                    if raw_strain is None or raw_load is None or gauge is None or gauge <= 0:
                        continue
                    rows.append({
                        "timestamp": source.get("timestamp", ""),
                        "strain": raw_strain / gauge * 100,
                        "load": raw_load,
                    })
        if not rows:
            gauge = finite(config.get("gauge_length_mm"))
            for sample in history:
                values = sample.get("values", {})
                raw_strain = finite(values.get(config.get("strain_channel", "DISP")))
                raw_load = finite(values.get(config.get("load_channel", "LOAD1")))
                if raw_strain is None or raw_load is None or gauge is None or gauge <= 0:
                    continue
                rows.append({
                    "timestamp": sample.get("timestamp", ""),
                    "strain": raw_strain / gauge * 100,
                    "load": raw_load,
                })

        def normalized(value):
            return "".join(character for character in str(value).lower() if character.isalnum())

        template = {}
        for entry in config.get("report_template", []):
            if isinstance(entry, dict):
                template[normalized(entry.get("item", ""))] = str(entry.get("parameter", ""))

        def report_value(*names, default=""):
            for name in names:
                value = template.get(normalized(name), "")
                if value != "":
                    return value
            return default

        output = BytesIO()
        workbook = xlsxwriter.Workbook(output, {"in_memory": True})
        workbook.set_properties({"title": "Cable tensile test report", "subject": "Tensile test report"})
        sheet = workbook.add_worksheet("Report")
        data_sheet = workbook.add_worksheet("Data")
        sheet.hide_gridlines(2)
        data_sheet.hide_gridlines(2)
        sheet.set_landscape()
        sheet.fit_to_pages(1, 1)
        sheet.set_margins(0.25, 0.25, 0.25, 0.25)
        sheet.set_column("A:A", 4)
        sheet.set_column("B:B", 18)
        sheet.set_column("C:C", 16)
        sheet.set_column("D:D", 16)
        sheet.set_column("E:E", 4)
        sheet.set_column("F:F", 20)
        sheet.set_column("G:G", 16)
        sheet.set_column("H:H", 16)
        sheet.set_column("I:J", 14)
        data_sheet.set_column("A:A", 24)
        data_sheet.set_column("B:B", 10)
        data_sheet.set_column("C:D", 16)

        green = "#C6E8C1"
        green_dark = "#A9D8A3"
        border = "#4C7650"
        title_format = workbook.add_format({"font_name": "Arial", "font_size": 16, "bold": True, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})
        section_format = workbook.add_format({"font_name": "Arial", "font_size": 11, "bold": True, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})
        label_format = workbook.add_format({"font_name": "Arial", "font_size": 10, "bold": True, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border, "text_wrap": True})
        value_format = workbook.add_format({"font_name": "Arial", "font_size": 10, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})
        value_text_format = workbook.add_format({"font_name": "Arial", "font_size": 10, "align": "left", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})
        date_format = workbook.add_format({"font_name": "Arial", "font_size": 10, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border, "num_format": "yyyy-mm-dd"})
        table_header = workbook.add_format({"font_name": "Arial", "font_size": 9, "bold": True, "align": "center", "valign": "vcenter", "bg_color": green_dark, "border": 1, "border_color": border, "text_wrap": True})
        table_value = workbook.add_format({"font_name": "Arial", "font_size": 10, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})
        footer_format = workbook.add_format({"font_name": "Arial", "font_size": 10, "align": "left", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})

        sheet.set_row(1, 24)
        sheet.merge_range("B2:J2", report_value("Reportheader", default="Cable tensile test report"), title_format)
        sheet.merge_range("B3:C3", "Specimen No.", label_format)
        sheet.merge_range("D3:E3", str(config.get("specimen_lot_id", "")), value_format)
        sheet.merge_range("F3:G3", "Test Company", label_format)
        sheet.merge_range("H3:J3", report_value("Company", default=""), value_text_format)
        sheet.merge_range("B4:C4", "Executive Standard", label_format)
        sheet.merge_range("D4:E4", report_value("Standard", default=""), value_text_format)
        sheet.merge_range("F4:G4", "Date ended", label_format)
        sheet.merge_range("H4:J4", datetime.now(), date_format)
        sheet.merge_range("B5:J5", "Test Parameters", section_format)
        sheet.merge_range("B6:C6", "Test Temperature (C)", label_format)
        sheet.merge_range("D6:E6", report_value("Temperature", default=""), value_format)
        sheet.merge_range("F6:G6", "Relative Humidity (%)", label_format)
        sheet.merge_range("H6:J6", report_value("RelativeHumidity", "Relative Humidity", default=""), value_format)
        sheet.merge_range("B7:C7", "Test Speed (mm/min)", label_format)
        sheet.merge_range("D7:E7", "", value_format)
        sheet.merge_range("F7:G7", "Gauge length (mm)", label_format)
        sheet.merge_range("H7:J7", config.get("gauge_length_mm", ""), value_format)
        sheet.merge_range("B8:C8", "Material Type", label_format)
        sheet.merge_range("D8:E8", report_value("MaterialType", "Material Type", default=""), value_text_format)
        sheet.merge_range("F8:G8", "Test Date", label_format)
        sheet.merge_range("H8:J8", datetime.now(), date_format)
        sheet.merge_range("B9:C9", "Model", label_format)
        sheet.merge_range("D9:E9", report_value("Model", default=""), value_text_format)
        sheet.merge_range("F9:G9", "Operator", label_format)
        sheet.merge_range("H9:J9", report_value("Operator", default=""), value_text_format)
        sheet.merge_range("B10:J10", "Test Data", section_format)
        headers = ["Serial No.", "Width (mm)", "Thickness (mm)", "Maximum Load (kN)"]
        for column, header in enumerate(headers, start=1):
            sheet.write(10, column, header, table_header)
        sheet.write(11, 1, 1, table_value)
        sheet.write(11, 2, config.get("out_diameter_mm", ""), table_value)
        sheet.write(11, 3, "", table_value)
        data_end_row = len(rows) + 1
        maximum_load = max((row["load"] for row in rows), default=finite(config.get("load_capacity_kn")) or "")
        if rows:
            sheet.write_formula(11, 4, f"=MAX(Data!$D$2:$D${data_end_row})", table_value, maximum_load)
        else:
            sheet.write(11, 4, maximum_load, table_value)
        sheet.merge_range("F11:J11", "", table_value)

        data_sheet.write_row(0, 0, ["Timestamp", "Sample No.", "Strain (%)", "Load (kN)"], table_header)
        for index, row in enumerate(rows, start=1):
            data_sheet.write(index, 0, row["timestamp"], value_text_format)
            data_sheet.write(index, 1, index, table_value)
            data_sheet.write_number(index, 2, row["strain"], table_value)
            data_sheet.write_number(index, 3, row["load"], table_value)
        if rows:
            chart = workbook.add_chart({"type": "scatter", "subtype": "straight"})
            chart.add_series({
                "name": "Superimposed curve",
                "categories": ["Data", 1, 2, len(rows), 2],
                "values": ["Data", 1, 3, len(rows), 3],
                "line": {"color": "#4B5FD1", "width": 2.25},
                "marker": {"type": "none"},
            })
            chart.set_title({"name": "Superimposed curve", "name_font": {"name": "Arial", "size": 14, "color": "#2B35C4"}})
            chart.set_x_axis({"name": "Strain (%)", "name_font": {"name": "Arial", "size": 10}, "num_font": {"name": "Arial", "size": 9}, "major_gridlines": {"visible": True, "line": {"color": "#D9D9D9", "width": 1}}})
            chart.set_y_axis({"name": "Load total (kN)", "name_font": {"name": "Arial", "size": 10}, "num_font": {"name": "Arial", "size": 9}, "major_gridlines": {"visible": True, "line": {"color": "#D9D9D9", "width": 1}}})
            chart.set_legend({"none": True})
            chart.set_chartarea({"border": {"color": "#7F7F7F", "width": 1}})
            chart.set_plotarea({"border": {"color": "#BFBFBF", "width": 1}, "fill": {"color": "#FFFFFF"}})
            chart.set_size({"width": 760, "height": 410})
            sheet.insert_chart("B14", chart)
        sheet.merge_range("B35:D35", "Test:", footer_format)
        sheet.merge_range("E35:G35", "Proof:", footer_format)
        sheet.merge_range("H35:J35", "Audit:", footer_format)
        workbook.close()
        return output.getvalue()

    def build_excel_report(self, request_data=None):
        if xlsxwriter is None:
            raise RuntimeError("Excel export requires XlsxWriter. Install the project requirements first.")
        request_data = request_data if isinstance(request_data, dict) else {}
        with self.lock:
            config = dict(self.config)
            history = list(self.history)
            current_values = dict(self.values)
        if isinstance(request_data.get("report_template"), list):
            config["report_template"] = request_data["report_template"]

        def finite(value):
            try:
                number = float(value)
                return number if math.isfinite(number) else None
            except (TypeError, ValueError):
                return None

        lot_rows = []
        raw_lot_rows = request_data.get("lot_rows")
        if isinstance(raw_lot_rows, list):
            for item in raw_lot_rows[:50]:
                if not isinstance(item, dict):
                    continue
                program_loads = []
                for load in item.get("programLoads", [])[:50] if isinstance(item.get("programLoads"), list) else []:
                    if not isinstance(load, dict):
                        continue
                    force = finite(load.get("forceN"))
                    program = load.get("program")
                    if force is not None:
                        program_loads.append({"program": str(program or ""), "forceN": force})
                lot_rows.append({
                    "number": item.get("number", len(lot_rows) + 1),
                    "lotId": str(item.get("lotId", config.get("specimen_lot_id", "")))[:64],
                    "odMm": finite(item.get("odMm")),
                    "maximumForceN": finite(item.get("maximumForceN")),
                    "maximumStrainPercent": finite(item.get("maximumStrainPercent")),
                    "longExtensionMm": finite(item.get("longExtensionMm")),
                    "programLoads": program_loads,
                })
        if not lot_rows:
            quantity = max(0, min(50, int(config.get("lot_quantity", 0) or 0)))
            diameters = config.get("lot_od_values") if isinstance(config.get("lot_od_values"), list) else []
            fallback_force = finite(config.get("load_capacity_kn"))
            fallback_force = fallback_force * 1000 if fallback_force is not None else None
            fallback_strain = finite(config.get("analog_strain_percent"))
            fallback_extension = finite(current_values.get("BEXT"))
            for index in range(quantity):
                diameter = finite(diameters[index]) if index < len(diameters) else finite(config.get("out_diameter_mm"))
                lot_rows.append({
                    "number": index + 1,
                    "lotId": str(config.get("specimen_lot_id", ""))[:64],
                    "odMm": diameter,
                    "maximumForceN": fallback_force,
                    "maximumStrainPercent": fallback_strain,
                    "longExtensionMm": fallback_extension,
                    "programLoads": [],
                })

        def normalize_series(raw):
            result = []
            if not isinstance(raw, list):
                return result
            for index, item in enumerate(raw):
                if not isinstance(item, dict):
                    continue
                points = []
                for point in item.get("points", []):
                    if not isinstance(point, (list, tuple)) or len(point) < 2:
                        continue
                    x, y = finite(point[0]), finite(point[1])
                    if x is not None and y is not None:
                        points.append((x, y))
                if points:
                    result.append({
                        "key": str(item.get("key") or f"Specimen {index + 1}")[:80],
                        "color": str(item.get("color") or "#4B5FD1"),
                        "points": points,
                    })
            return result

        series = normalize_series(request_data.get("overlay_series"))
        if not series:
            source = self._report_source(config)
            points = []
            if source and source.is_file():
                origin = None
                with source.open("r", newline="", encoding="utf-8") as handle:
                    for index, row in enumerate(csv.DictReader(handle)):
                        raw_load = finite(row.get(config.get("load_channel", "LOAD1")))
                        if raw_load is None:
                            continue
                        timestamp = row.get("timestamp", "")
                        elapsed = index * 0.2
                        try:
                            parsed = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
                            if origin is None:
                                origin = parsed
                            elapsed = (parsed - origin).total_seconds()
                        except (TypeError, ValueError):
                            pass
                        points.append((elapsed, raw_load * 1000))
            if not points:
                origin = None
                for index, sample in enumerate(history):
                    values = sample.get("values", {})
                    raw_load = finite(values.get(config.get("load_channel", "LOAD1")))
                    if raw_load is None:
                        continue
                    timestamp = sample.get("timestamp", "")
                    elapsed = index * 0.2
                    try:
                        parsed = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
                        if origin is None:
                            origin = parsed
                        elapsed = (parsed - origin).total_seconds()
                    except (TypeError, ValueError):
                        pass
                    points.append((elapsed, raw_load * 1000))
            if points:
                series = [{"key": "Specimen 1", "color": "#4B5FD1", "points": points}]

        def normalized(value):
            return "".join(character for character in str(value).lower() if character.isalnum())

        template = {}
        for entry in config.get("report_template", []):
            if isinstance(entry, dict):
                template[normalized(entry.get("item", ""))] = str(entry.get("parameter", ""))

        def report_value(*names, default=""):
            for name in names:
                value = template.get(normalized(name), "")
                if value != "":
                    return value
            return default

        first_stage_speed = ""
        for stage in config.get("stages", []):
            if isinstance(stage, dict) and stage.get("type") == "target_load":
                first_stage_speed = stage.get("speed_n_s", "")
                break
        maximum_force = max((point[1] for item in series for point in item["points"]), default=finite(config.get("load_capacity_kn")) * 1000 if finite(config.get("load_capacity_kn")) is not None else "")
        output = BytesIO()
        workbook = xlsxwriter.Workbook(output, {"in_memory": True})
        workbook.set_properties({"title": "Cable tensile test report", "subject": "Overlay chart report"})
        sheet = workbook.add_worksheet("Sheet1")
        data_sheet = workbook.add_worksheet("Data")
        lot_sheet = workbook.add_worksheet("LOT Rows")
        template_sheet = workbook.add_worksheet("Report Template")
        sheet.hide_gridlines(2)
        data_sheet.hide_gridlines(2)
        lot_sheet.hide_gridlines(2)
        template_sheet.hide_gridlines(2)
        sheet.set_landscape()
        sheet.fit_to_pages(1, 1)
        sheet.set_margins(0.25, 0.25, 0.25, 0.25)
        sheet.set_column("A:A", 9)
        sheet.set_column("B:B", 30)
        sheet.set_column("C:C", 3)
        sheet.set_column("D:D", 18)
        data_sheet.set_column("A:Z", 16)
        lot_sheet.set_column("A:A", 10)
        lot_sheet.set_column("B:B", 20)
        lot_sheet.set_column("C:C", 14)
        lot_sheet.set_column("D:E", 22)
        lot_sheet.set_column("F:F", 20)
        lot_sheet.set_column("G:G", 52)
        template_sheet.set_column("A:A", 30)
        template_sheet.set_column("B:B", 64)

        green = "#C6E8C1"
        green_dark = "#B4DDB0"
        border = "#222222"
        title_format = workbook.add_format({"font_name": "Arial", "font_size": 14, "bold": True, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})
        section_format = workbook.add_format({"font_name": "Arial", "font_size": 11, "bold": True, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})
        label_format = workbook.add_format({"font_name": "Arial", "font_size": 10, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})
        value_format = workbook.add_format({"font_name": "Arial", "font_size": 10, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})
        value_text_format = workbook.add_format({"font_name": "Arial", "font_size": 10, "align": "left", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})
        header_format = workbook.add_format({"font_name": "Arial", "font_size": 10, "bold": True, "align": "center", "valign": "vcenter", "bg_color": green_dark, "border": 1, "border_color": border, "text_wrap": True})
        checkbox_format = workbook.add_format({"font_name": "Segoe UI Symbol", "font_size": 12, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})
        note_format = workbook.add_format({"font_name": "Arial", "font_size": 10, "italic": True, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border})
        date_format = workbook.add_format({"font_name": "Arial", "font_size": 10, "align": "center", "valign": "vcenter", "bg_color": green, "border": 1, "border_color": border, "num_format": "yyyy-mm-dd"})

        lot_sheet.merge_range("A1:G1", "LOT Rows", title_format)
        lot_sheet.write_row("A2", ["No.", "LOT ID", "OD (mm)", "Maximum Force (N)", "Maximum strain (%)", "Long Extension (mm)", "Program loads (N)"], header_format)
        for row_index, item in enumerate(lot_rows, start=2):
            program_text = "; ".join(
                f"Program {load['program']}: {load['forceN']:.3f} N"
                for load in item.get("programLoads", [])
            )
            lot_sheet.write(row_index, 0, item.get("number", row_index - 1), value_format)
            lot_sheet.write(row_index, 1, item.get("lotId", ""), value_text_format)
            lot_sheet.write(row_index, 2, item.get("odMm"), value_format)
            lot_sheet.write(row_index, 3, item.get("maximumForceN"), value_format)
            lot_sheet.write(row_index, 4, item.get("maximumStrainPercent"), value_format)
            lot_sheet.write(row_index, 5, item.get("longExtensionMm"), value_format)
            lot_sheet.write(row_index, 6, program_text, value_text_format)
        if lot_rows:
            lot_sheet.autofilter(1, 0, len(lot_rows) + 1, 6)
        lot_sheet.freeze_panes(2, 0)

        template_sheet.merge_range("A1:B1", "Report Template Values", title_format)
        template_sheet.write_row("A2", ["Template item", "Parameter"], header_format)
        for row_index, entry in enumerate(config.get("report_template", []), start=2):
            if not isinstance(entry, dict):
                continue
            template_sheet.write(row_index, 0, str(entry.get("item", "")), value_text_format)
            template_sheet.write(row_index, 1, str(entry.get("parameter", "")), value_text_format)
        template_sheet.freeze_panes(2, 0)

        if series:
            sheet.write("A1", "Zoom", label_format)
            sheet.write("B1", "Auto", value_format)
            sheet.data_validation("B1", {"validate": "list", "source": ["Auto", "2x", "4x"]})
            sheet.merge_range("A2:B2", "Click LOT checkboxes to show / hide curves", note_format)
            sheet.write_row("A3", ["Show", "LOT / curve"], header_format)
            selection_rows = []
            for index, item in enumerate(series):
                row_index = index + 3
                excel_row = row_index + 1
                selection_rows.append(excel_row)
                sheet.insert_checkbox(row_index, 0, True, checkbox_format)
                sheet.write(row_index, 1, item["key"], value_text_format)

            all_x = [point[0] for item in series for point in item["points"]]
            x_min, x_max = min(all_x), max(all_x)
            x_center = (x_min + x_max) / 2
            x_span = max(x_max - x_min, 1e-9)
            data_columns = []
            raw_columns = []
            for index, item in enumerate(series):
                start_column = index * 2
                data_sheet.write(0, start_column, f"{item['key']} Time (sec)", header_format)
                data_sheet.write(0, start_column + 1, f"{item['key']} Load (N)", header_format)
                for row_index, (x_value, y_value) in enumerate(item["points"], start=1):
                    data_sheet.write_number(row_index, start_column, x_value, value_format)
                    data_sheet.write_number(row_index, start_column + 1, y_value, value_format)
                raw_columns.append((start_column, len(item["points"]), item["key"], item["color"]))
            helper_start = len(series) * 2
            for index, (start_column, point_count, key, color) in enumerate(raw_columns):
                raw_points = series[index]["points"]
                filtered_x_col = helper_start + index * 2
                filtered_y_col = filtered_x_col + 1
                data_sheet.write(0, filtered_x_col, f"{key} selected time", header_format)
                data_sheet.write(0, filtered_y_col, f"{key} selected load", header_format)
                raw_x_ref = xlsxwriter.utility.xl_col_to_name(start_column)
                raw_y_ref = xlsxwriter.utility.xl_col_to_name(start_column + 1)
                selected_ref = f"'Sheet1'!$A${selection_rows[index]}"
                zoom_ref = "'Sheet1'!$B$1"
                for row_index in range(1, point_count + 1):
                    raw_x = f"{raw_x_ref}{row_index + 1}"
                    raw_y = f"{raw_y_ref}{row_index + 1}"
                    # Excel may display chart formula cached results before it
                    # recalculates the workbook. The default selectors are
                    # Every LOT is initially checked and zoom defaults to Auto,
                    # so cache the corresponding raw point instead of zero.
                    cached_x, cached_y = raw_points[row_index - 1]
                    active = f'{selected_ref}=TRUE'
                    zoom_ok = f'OR({zoom_ref}="Auto",ABS({raw_x}-{x_center})<={x_span}/(2*IFERROR(VALUE(SUBSTITUTE({zoom_ref},"x","")),1)))'
                    data_sheet.write_formula(row_index, filtered_x_col, f"=IF({active},IF({zoom_ok},{raw_x},NA()),NA())", value_format, cached_x)
                    data_sheet.write_formula(row_index, filtered_y_col, f"=IF({active},IF({zoom_ok},{raw_y},NA()),NA())", value_format, cached_y)
                data_columns.append((filtered_x_col, point_count, key, color, filtered_y_col))
            chart = workbook.add_chart({"type": "scatter", "subtype": "straight"})
            for start_column, point_count, key, color, y_column in data_columns:
                chart.add_series({
                    "name": key,
                    "categories": ["Data", 1, start_column, point_count, start_column],
                    "values": ["Data", 1, y_column, point_count, y_column],
                    "line": {"color": color, "width": 1.5},
                    "marker": {"type": "none"},
                })
            chart.set_title({"name": request_data.get("overlay_chart_title") or "Overlay chart", "name_font": {"name": "Arial", "size": 14, "color": "#2B35C4"}})
            chart.set_x_axis({"name": request_data.get("overlay_x_label") or "Time (sec)", "name_font": {"name": "Arial", "size": 10}, "num_font": {"name": "Arial", "size": 9}, "major_gridlines": {"visible": True, "line": {"color": "#D9D9D9", "width": 1}}})
            chart.set_y_axis({"name": request_data.get("overlay_y_label") or "Load (N)", "name_font": {"name": "Arial", "size": 10}, "num_font": {"name": "Arial", "size": 9}, "major_gridlines": {"visible": True, "line": {"color": "#D9D9D9", "width": 1}}})
            chart.set_legend({"position": "right"})
            chart.show_hidden_data()
            chart.set_chartarea({"border": {"color": "#7F7F7F", "width": 1}})
            chart.set_plotarea({"border": {"color": "#BFBFBF", "width": 1}, "fill": {"color": "#FFFFFF"}})
            chart.set_size({"width": 900, "height": 560})
            sheet.insert_chart("D3", chart)
        data_sheet.hide()
        workbook.set_calc_mode("auto")
        workbook.close()
        return output.getvalue()

    def load_cell_action(self, body):
        if not isinstance(body, dict):
            raise ValueError("Expected a load cell request.")
        action = body.get("action")
        if action == "history":
            return {"ok": True, "rows": load_cells.history(CELL_PROFILES)}
        with self.lock:
            word = getattr(self, "modbus", {})
            if self.csv_file or (self.connected and (word.get("forward") or word.get("reverse"))):
                raise ValueError("Finish recording and motion before calibration.")
            plc = self.plc if self.connected else None
        if action == "read":
            if not plc:
                raise ValueError("Connect the PLC first.")
            load_cells.validate_cell(body)
            return {"ok": True, "raw": plc.read_load_raw(body["source"])}
        if action not in ("review", "save"):
            raise ValueError("Unknown calibration action.")
        result = load_cells.calculate(body)
        if action == "save":
            if body.get("reviewed") is not True:
                raise ValueError("Review the check error before saving.")
            return {"ok": True, "rows": load_cells.history(CELL_PROFILES, result)}
        return {"ok": True, "result": result}

    def snapshot(self):
        with self.lock:
            values = dict(self.values)
            if self.plc_load_raw is not None:
                values["LOAD1"] = self._plc_load_kn()
            return {
                "connected": self.connected, "connecting": self.connecting,
                "error": self.last_error, "version": self.version,
                "values": values, "timestamp": self.timestamp,
                "servo": self.servo, "modbus": getattr(self, "modbus", {}), "recording": self.csv_file is not None,
                "sos_active": self.sos_active, "sos_lockout": self.sos_lockout,
                "sos_checked": self.sos_checked,
                "forward_limit_active": self.forward_limit_active,
                "reverse_limit_active": self.reverse_limit_active,
                "forward_limit_latched": self.forward_limit_latched,
                "reverse_limit_latched": self.reverse_limit_latched,
                "measurements_connected": self.bridge_connected, "measurements_connecting": self.bridge_connecting,
                "measurements_error": self.bridge_error, "measurement_servo": self.bridge_servo,
                "measurement_version": getattr(self, "bridge_version", {"firmware": "", "cpld": ""}),
                "last_log": self.last_log,
                "history": list(self.history)[-300:], "config": self.config,
            }


STATE = ControllerState()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def _response(self, code, content, content_type="application/json; charset=utf-8", extra_headers=None):
        data = content if isinstance(content, bytes) else content.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self';")
        for name, value in (extra_headers or {}).items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(data)

    def _json(self, payload, code=200, extra_headers=None):
        self._response(code, json.dumps(payload, allow_nan=False), extra_headers=extra_headers)

    @staticmethod
    def _allowed_host(host):
        return host in {f"127.0.0.1:{PORT}", f"localhost:{PORT}"}

    @staticmethod
    def _session_token(cookie_header):
        try:
            cookies = SimpleCookie()
            cookies.load(cookie_header or "")
            return cookies["tensio_session"].value if "tensio_session" in cookies else ""
        except Exception:
            return ""

    def _is_authenticated(self):
        token = self._session_token(self.headers.get("Cookie"))
        if not token:
            return False
        now = time.monotonic()
        with AUTH_LOCK:
            expires = SESSIONS.get(token)
            if expires is None:
                return False
            if expires <= now:
                SESSIONS.pop(token, None)
                return False
            return True

    def _redirect_to_login(self):
        self.send_response(302)
        self.send_header("Location", "/")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

    def _login(self, body):
        if AUTH_CONFIG_ERROR:
            return self._json({"ok": False, "message": AUTH_CONFIG_ERROR}, 503)
        username = body.get("username", "")
        password = body.get("password", "")
        username = username if isinstance(username, str) else ""
        password = password if isinstance(password, str) else ""
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), ADMIN_PASSWORD_SALT, AUTH_ITERATIONS)
        valid_name = hmac.compare_digest(username.encode("utf-8"), ADMIN_USERNAME.encode("utf-8"))
        valid_password = hmac.compare_digest(candidate, ADMIN_PASSWORD_HASH)

        address = self.client_address[0]
        now = time.monotonic()
        with AUTH_LOCK:
            attempts = [stamp for stamp in LOGIN_ATTEMPTS.get(address, []) if now - stamp < 300]
            LOGIN_ATTEMPTS[address] = attempts
            if len(attempts) >= 5:
                return self._json({"ok": False, "message": "Too many attempts. Please wait five minutes and try again."}, 429,
                                  {"Retry-After": "300"})
            if not (valid_name and valid_password):
                attempts.append(now)
                return self._json({"ok": False, "message": "Administrator name or password is incorrect."}, 401)
            LOGIN_ATTEMPTS.pop(address, None)
            session = secrets.token_urlsafe(32)
            SESSIONS[session] = now + SESSION_TTL_SECONDS

        cookie = f"tensio_session={session}; HttpOnly; SameSite=Strict; Path=/; Max-Age={SESSION_TTL_SECONDS}"
        return self._json({"ok": True}, extra_headers={"Set-Cookie": cookie})

    def do_GET(self):
        if not self._allowed_host(self.headers.get("Host")):
            return self._json({"ok": False, "message": "Invalid host"}, 403)
        route = urlsplit(self.path).path
        authenticated = self._is_authenticated()
        if route.startswith("/api/") and not authenticated:
            return self._json({"ok": False, "message": "Please sign in to continue."}, 401)
        if route == "/api/state":
            return self._json(STATE.snapshot())
        if route == "/api/report":
            return self._response(200, STATE.build_csv_report(), "text/csv; charset=utf-8", {"Content-Disposition": 'attachment; filename="tensiopilot_report.csv"'})
        if route == "/api/report.xlsx":
            try:
                report = STATE.build_excel_report()
            except (OSError, RuntimeError, ValueError) as exc:
                return self._json({"ok": False, "message": str(exc)}, 500)
            return self._response(200, report, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", {"Content-Disposition": 'attachment; filename="tensiopilot_report.xlsx"'})
        if route == "/api/read-coil":
            qs = urlsplit(self.path).query
            param = qs.split("addr=")[-1].split("&")[0].strip()
            result = STATE.plc.read_coil(param) if STATE.plc else None
            self._json({
                "ok": result is not None,
                "value": result,
                "error": STATE.plc.last_error if not result else None
            })
        if route in {"/app.js", "/manual.js", "/manual.html"} and not authenticated:
            return self._redirect_to_login()
        files = {"/": (("index.html" if authenticated else "login.html"), "text/html; charset=utf-8"),
                 "/login.html": ("login.html", "text/html; charset=utf-8"),
                 "/login.js": ("login.js", "application/javascript; charset=utf-8"),
                 "/auth.css": ("auth.css", "text/css; charset=utf-8"),
                 "/manual.html": ("manual.html", "text/html; charset=utf-8"),
                 "/manual.js": ("manual.js", "application/javascript; charset=utf-8"),
                 "/app.js": ("app.js", "application/javascript; charset=utf-8"),
                 "/style.css": ("style.css", "text/css; charset=utf-8")}
        if route not in files:
            return self._json({"ok": False, "message": "Not found"}, 404)
        filename, mime = files[route]
        content = (ROOT / filename).read_bytes()
        if filename in {"index.html", "manual.html"}:
            content = content.replace(b"__CTS_TOKEN__", TOKEN.encode("ascii"))
        self._response(200, content, mime)

    def do_POST(self):
        host = self.headers.get("Host")
        if not self._allowed_host(host):
            return self._json({"ok": False, "message": "Invalid host"}, 403)
        origin = self.headers.get("Origin")
        allowed_origins = {f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}"}
        if origin and origin not in allowed_origins:
            return self._json({"ok": False, "message": "Invalid origin"}, 403)
        route = urlsplit(self.path).path
        if route in {"/api/open-data.xlsx", "/api/open-method.xlsx"}:
            if not self.headers.get("Content-Type", "").startswith("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"):
                return self._json({"ok": False, "message": "Excel workbook required"}, 415)
            if not self._is_authenticated():
                return self._json({"ok": False, "message": "Please sign in to continue."}, 401)
            if self.headers.get("X-CTS-Token") != TOKEN:
                return self._json({"ok": False, "message": "Invalid page token"}, 403)
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if size <= 0 or size > 25_000_000:
                    raise ValueError("Excel file must be smaller than 25 MB")
                workbook_bytes = self.rfile.read(size)
                if route == "/api/open-data.xlsx":
                    curves = read_tensiopilot_excel_curves(workbook_bytes)
                    payload = {"ok": True, "curves": curves}
                else:
                    payload = {"ok": True, **read_tensiopilot_method_xlsx(workbook_bytes)}
            except (ValueError, KeyError, OSError, zipfile.BadZipFile, ET.ParseError) as exc:
                return self._json({"ok": False, "message": str(exc) or "Could not read Excel workbook"}, 400)
            return self._json(payload)
        if not self.headers.get("Content-Type", "").startswith("application/json"):
            return self._json({"ok": False, "message": "JSON required"}, 415)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            max_size = 2_000_000 if route == "/api/report.xlsx" else 10000 if route == "/api/login" else 100000
            if size < 0 or size > max_size:
                raise ValueError("Request too large")
            body = json.loads(self.rfile.read(size))
        except (ValueError, json.JSONDecodeError):
            return self._json({"ok": False, "message": "Invalid request"}, 400)
        if route == "/api/login":
            return self._login(body)
        if not self._is_authenticated():
            return self._json({"ok": False, "message": "Please sign in to continue."}, 401)
        if self.headers.get("X-CTS-Token") != TOKEN:
            return self._json({"ok": False, "message": "Invalid page token"}, 403)
        if route == "/api/logout":
            session = self._session_token(self.headers.get("Cookie"))
            with AUTH_LOCK:
                SESSIONS.pop(session, None)
            expired_cookie = "tensio_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"
            return self._json({"ok": True}, extra_headers={"Set-Cookie": expired_cookie})
        if route == "/api/load-cells":
            try:
                return self._json(STATE.load_cell_action(body))
            except (ValueError, OSError, OverflowError) as exc:
                return self._json({"ok": False, "message": str(exc)}, 400)
        if route == "/api/connect":
            result = STATE.connect()
        elif route == "/api/disconnect":
            result = STATE.disconnect()
        elif route == "/api/controller/online":
            result = STATE.controller_online()
        elif route == "/api/controller/offline":
            result = STATE.controller_offline()
        elif route == "/api/command":
            result = STATE.command(body.get("name"), body.get("channel"), body.get("speed"), body.get("dest"), body.get("compare"), body.get("arrived", 2))
        elif route == "/api/config":
            result = STATE.save_config(body)
        elif route == "/api/testing-folder":
            result = STATE.set_testing_data_folder(body.get("path", ""))
        elif route == "/api/record/start":
            result = STATE.start_recording()
        elif route == "/api/record/stop":
            result = STATE.stop_recording()
        elif route == "/api/report.xlsx":
            try:
                report = STATE.build_excel_report(body)
            except (OSError, RuntimeError, ValueError) as exc:
                return self._json({"ok": False, "message": str(exc)}, 500)
            return self._response(200, report, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", {"Content-Disposition": 'attachment; filename="tensiopilot_report.xlsx"'})
        elif route == "/api/test-method.xlsx":
            try:
                method_workbook = build_tensiopilot_method_xlsx(body)
            except (OSError, RuntimeError, ValueError) as exc:
                return self._json({"ok": False, "message": str(exc)}, 500)
            return self._response(200, method_workbook, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", {"Content-Disposition": 'attachment; filename="tensiopilot_test_method.xlsx"'})
        else:
            return self._json({"ok": False, "message": "Not found"}, 404)
        self._json(result, 200 if result["ok"] else 400)


class DashboardServer(ThreadingHTTPServer):
    # On Windows SO_REUSEADDR can send dashboard requests to two different processes.
    allow_reuse_address = os.name != "nt"

    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


if __name__ == "__main__":
    server = DashboardServer(("127.0.0.1", PORT), Handler)
    print(f"TensioPilot dashboard: http://127.0.0.1:{PORT}/", flush=True)
    if "--no-browser" not in sys.argv:
        webbrowser.open(f"http://127.0.0.1:{PORT}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        STATE.disconnect()
        server.server_close()





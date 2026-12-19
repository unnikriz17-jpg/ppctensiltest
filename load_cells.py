"""Dashboard-only force calibration. Profiles never write to the PLC."""
from datetime import datetime, timezone
import json
import math
import os
import tempfile
import threading


CAPACITIES_KG = (2000, 250, 50)
STANDARD_GRAVITY = 9.80665
_file_lock = threading.Lock()


def validate_cell(body):
    capacity = body.get("capacity")
    if type(capacity) is not int or capacity not in CAPACITIES_KG or body.get("confirmed") is not True:
        raise ValueError("Confirm which load cell is physically connected.")
    if body.get("source") not in ("manual", "high", "low"):
        raise ValueError("Select manual entry or confirm the PLC word order.")
    return capacity


def calculate(body):
    capacity = validate_cell(body)
    if body.get("equation_mode") is True:
        try:
            standard = float(body.get("standard_value"))
            software = float(body.get("software_value"))
            old_factor = float(body.get("old_coefficient"))
        except (TypeError, ValueError):
            raise ValueError("Enter standard value, software value and old coefficient.")
        if not all(math.isfinite(value) for value in (standard, software, old_factor)):
            raise ValueError("Calibration values must be finite.")
        if standard <= 0 or software <= 0 or old_factor <= 0:
            raise ValueError("Standard value, software value and old coefficient must be positive.")
        if standard > capacity * STANDARD_GRAVITY:
            raise ValueError("Standard value exceeds the selected load-cell rating.")
        factor = standard / software * old_factor
        error = (software - standard) / standard * 100
        result = dict(body, capacity=capacity, source=body["source"],
                      standard_value=standard, software_value=software,
                      old_coefficient=old_factor, factor=factor,
                      measured=standard, error=error)
        return result
    source = body["source"]
    points = {}
    for key in ("zero", "span", "reference", "check", "expected"):
        value = body.get(key)
        if type(value) not in (int, float) or not math.isfinite(value):
            raise ValueError("Enter all three raw readings and both reference forces.")
        points[key] = value
    reference, expected = points["reference"], points["expected"]
    if not 0 < expected < reference <= capacity * STANDARD_GRAVITY:
        raise ValueError("Use a positive span force within the cell rating and a smaller positive check force.")
    delta = points["span"] - points["zero"]
    if not delta or not math.isfinite(delta):
        raise ValueError("Zero and span readings must be distinct and finite.")
    factor = reference / delta
    measured = (points["check"] - points["zero"]) * factor
    error = (measured - expected) / expected * 100
    if not factor or not all(map(math.isfinite, (factor, measured, error))):
        raise ValueError("Calibration values are outside the supported range.")
    return dict(points, capacity=capacity, source=source, factor=factor, measured=measured, error=error)


def _history(path):
    if not path.exists():
        return []
    rows = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        raise ValueError("Invalid load cell history file.")
    return rows


def history(path, record=None):
    with _file_lock:
        rows = _history(path)
        if record is None:
            return rows
        rows.append(dict(record, saved=datetime.now(timezone.utc).isoformat()))
        fd, name = tempfile.mkstemp(dir=path.parent)
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as output:
                json.dump(rows, output, allow_nan=False, indent=2)
            os.replace(name, path)
        finally:
            if os.path.exists(name):
                os.unlink(name)
        return rows

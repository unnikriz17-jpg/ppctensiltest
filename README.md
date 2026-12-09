# TensioPilot local dashboard

The dashboard runs at `http://127.0.0.1:8770/`. Connect starts Modbus TCP at
`192.168.0.1:502` for machine control/status. Online and Offline open and close
`ControllerBridge.exe` on the configured COM port for ten measurement channels.
The server listens only on loopback.
## Run

1. On first use, run `python setup_admin.py` to create the local administrator
   sign-in. Its credential hash is stored in the ignored `data/admin_auth.json`
   file and is not included in Git commits.
2. Make sure the Modbus PLC is reachable at `192.168.0.1:502` and the serial
   controller is available. The measurement bridge uses COM2, 115200 baud.
3. Optionally copy `data/config.example.json` to `data/config.json` and adjust
   the controller settings for your machine. Keep local test recordings and
   machine-specific configuration out of source control.
4. Double-click `start_dashboard.bat` (uses 32-bit Python 3.12).
5. Sign in with the administrator name and password you set up, then click
   **Connect** for Modbus and **Online** for the serial controller.
   Use **Offline** to close the serial link and **Disconnect** when done.

The System dialog shows separate Modbus and measurement link status. If the
bridge cannot open the COM port, its error appears there and the Modbus controls
can remain connected. Connecting the bridge invokes the controller's `OpenLink`;
the source notes that this may put displacement into hold/stop.

## Live data mapping

`ControllerBridge.exe` calls `GetRealTimeData(0)` through `(9)` and maps the
results to DISP, BEXT, LOAD1, EXT1, LOAD2, EXT2, EXT3, SUBTIME, OUTPUT, and
LOAD3. Each sample also includes a timestamp and bridge servo status. These
measurements drive the dashboard metrics, charts, and CSV recording.

Modbus reads holding registers 40001–40003 for speed, servo, forward, reverse,
and test status. It does not provide the ten measurement channels.

## Working features

- Live acquisition of the ten channels exposed by this controller DLL.
- Load conversion from kN to N, per-cable load, and strain calculated from the
  configured channel and gauge length.
- Live load/strain and load/time plots.
- CSV recording under `data/logs/` and CSV report download.
- Local specimen and control-stage settings modeled on the reference photos.
  The Specimen panel shows LOT ID, specimen shape, LOT quantity, and Out
  Diameter (mm), with dropdowns for shape and quantity (1–50) and Edit buttons
  for LOT ID and Out Diameter. The former Channel readings panel is now a
  compact five-column, 50-row LOT list; active rows follow LOT quantity and
  show OD (mm), Maximum Force (N) from load capacity, Maximum strain (%) from
  the analog strain setting, and the live Long Extension (BEXT) reading.
- Manual controller writes: **STOP / Hold**, **Servo on/off**, and
  **Forward/Backward/Stop** use the Modbus TCP connection. Tare and automatic
  target-load motion are not exposed by the current Modbus client.

## Pending vendor mapping

Automatic target-load stages, verified speed units, and analog-output settings
remain local settings on this page. Their controller commands are not enabled.
The installed `AUTOCTS3.chm` describes a different
`Move3` signature from the registered `SYX.Controller.dll`, so target values,
speed units, and direction cannot yet be mapped reliably. Hualong's matching
SDK documentation or verified configuration from HLTest_Cable is needed to
complete those controls.

The installed `SoftwareManual.doc` describes the matching five concepts for a
fixed-position move: control channel, speed, target channel, target value, and
action after arrival. It says test-stage target loads are specified per cable;
for the configured six cables, the 150 N and 250 N targets correspond to 900 N
and 1500 N total. The HLTest_Cable app could not be opened through automatic
computer access in this session, and no motion command has been tested.

User screenshots of the installed HLTest_Cable Controls editor show the first
fixed-position command as Load control at 10 N/s, Aim Load 150 N per cable,
"Hold within Aim channel" for 60 s, and Detect break unchecked. A read-only
inspection of the installed `Config.mdb` confirms the saved command records:

- Stage 1: `0|2|0.01|2|0.15|2|60|0|0|0|`
- Stage 2: `0|2|0.02|2|0.25|1|60|0|0|0|`

The screenshot and database together show that the application stores the
displayed 10/20 N/s as 0.01/0.02 kN/s and 150/250 N as 0.15/0.25 kN. The
after-arrival code 2 matches "Hold within Aim channel" in the screenshot.
The vendor dropdown order indicates code 1 is "Hold within control channel";
this is an inference, since the second stage edit dialog was not shown. Both
stored stages have zero values in the remaining flag fields. The dashboard
recipe editor now includes these fields and mirrors the stored second stage's
hold-control behavior. These are local settings and do not send motion commands.

The stored application values do not establish the raw `Move3` DLL speed and
target units or whether HLTest multiplies the per-cable target by cable count
before calling the DLL. These mappings are still needed for automatic motion.

The dashboard never sends a controller write on page load. Clicking **Connect**
calls the vendor `OpenLink`, which performs its documented link initialization.

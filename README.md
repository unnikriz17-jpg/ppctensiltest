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

## PLC input alerts

The dashboard monitors bit 13 (zero-based) of holding register 40003 in the
regular Modbus status read. This input is active-low: when low, a nonblocking
SOS message appears on the main page: release the emergency button. The rest of the dashboard remains
usable, while the Power UP, Power DOWN, Test ON/OFF and Donut servo controls are
disabled. Servo commands are also rejected by the server until a PLC read
reports the bit high. If the PLC connection is lost after an emergency reading, the
message shows unknown status and the servo controls stay locked until a high
reading is received. The alert itself makes no PLC writes and does not stop or
start motion. On every dashboard/PLC connection, the controls remain locked until
the first read of 40003.13 completes.
reset the machine.

The same status read monitors bit 14 for the forward limit and bit 15 for the
reverse limit. Each high bit displays its own nonblocking message on the main
page; both messages can appear together. They disappear when their bits read
low. If the PLC link drops after a high reading, the messages show unknown
status until a low reading is received. These limit alerts are read-only and
do not change machine controls.

## M02 load cell calibration

Open **Load Cells** and select the physically connected cell (2,000 kg, 250 kg
or 50 kg). The connector is manual. The dashboard cannot identify the cell.
Changing cells clears the inputs and requires confirmation again.

**Read from PLC** uses a single FC03 read of holding registers 40004–40005
(offset 3, 32-bit REAL) per button press. Confirm the word order with the PLC
programmer before choosing ABCD or CDAB. No order is assumed. Use a consistent
raw signal throughout. **Manual entry** supports offline calculations and keeps
its records separate from PLC captures.

The Load Cells page keeps the original channel table and coefficient workflow.
For the selected cell, enter the known **Standard value**, the current
**Software value**, and the **Old coefficient**. The new coefficient is:

`New coefficient = (Standard value / Software value) × Old coefficient`

The page keeps the optional raw zero/span/check capture below that model for
traceability. Saving records the selected cell, source and resulting factor
without certifying accuracy.

The sensor table retains separate selectable profiles for 2,000 kg, 250 kg and
50 kg cells. The previous saved factor for the selected cell and PLC word order
is offered as the Old coefficient; you can edit it before calculation. The
preview uses the saved factor until a new coefficient is reviewed and saved.
The Sensor channels table also has **Edit table** and **Save table** controls;
its Sensor range and Calibration factor columns are saved locally for each
selected load-cell capacity.

**Tare Zero** takes a fresh PLC sample or uses the current manual entry as a
temporary zero for the preview. **Clear tare** restores the saved zero. Tare
never changes the calibration points or the saved profile. Changing cells or
sources, clearing inputs, saving a profile or reopening the dialog clears tare.
This calibration preview tare is separate from the main-page **0** and sidebar
**Set tare** controls.

History exports to CSV. Back up the local file
`data/load_cell_profiles.json` separately from Git. This page does not write
to the PLC, change Hualong test readings or control motion.

## Working features

- Live load comes from PLC holding register 40004 as a signed 16-bit decimal,
  read with the adjacent status registers. The value is treated as newtons;
  the dashboard converts it to kN internally for existing plots and reports.
  The calibration capture page still supports the separate 40004–40005 REAL
  reading workflow. The
  measurement controller's LOAD1 reading is no longer used. Load display,
  recording and the load tare pulse work with the PLC connection alone.
- Live acquisition of the remaining measurement channels when the serial
  controller is connected.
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
  **Forward/Backward/Stop** use the Modbus TCP connection. The main-page
  **0** buttons and sidebar **Set tare** send a 100 ms pulse on holding register
  40003 bit 0. Load tare needs the PLC connection; other tare channels also
  use the serial measurement controller. Automatic target-load motion
  is not exposed by the current Modbus client.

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

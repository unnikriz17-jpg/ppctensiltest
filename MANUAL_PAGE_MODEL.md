# Manual Page Model and Data Structure

## Overview
This document describes the model and data structure for the **Manual Operation** page (`manual.html` + `manual.js`) in the TensioPilot system.

---

## 1. HTML Structure (`manual.html`)

The manual page is a standalone web page served at `/manual.html`. Key sections:

### Header
- Identity: "HL" logo + "Manual operation · TensioPilot · jog & servo"
- Connection status: dot + text + COM1 · 115200 baud
- Toolbar: Dashboard link, Connect/Disconnect buttons

### Main Content Areas (3 panels)

#### A. MANUAL JOG (Speed & direction)
- **Control channel select**: Dropdown with options `DISP`, `LOAD1`, `LOAD2`, `LOAD3`
- **Speed input**: Number input (min 0.001, step any), default value `10`
- **Action buttons**: 
  - `▲ Forward` (jog_up)
  - `▼ Reverse` (jog_down)
  - `■ Stop` (halt)

#### B. RELATIVE MOVE
- **Button**: `+2 mm Forward` / `-2 mm Reverse`
- Moves current displacement by ±2 mm on DISP channel using current speed
- Requires ARM (connection)

#### C. MANUAL SERVO
- **Servo status display**: `Unknown` / `ON` / `OFF`
- **Buttons**: Servo on / Servo off

### Aside (Control Rail)
- **Status section**: Live status display
- **Channel grid**: `<div id="manual-channels" class="channel-grid">` - renders live channel values from `snapshot.values`

### Footer
- "TensioPilot · Disconnected" + "Manual operation page"

---

## 2. JavaScript Data Model (`manual.js`)

### State Object Shape (from `render()` function)
The page receives a snapshot object from the API with this structure:

```typescript
interface Snapshot {
  connected: boolean;          // Connection status
  connecting: boolean;         // Currently connecting
  error: string | null;        // Last error message
  version: {
    firmware: string;          // Firmware version
    cpld: string;              // CPLD version
  };
  values: Record<string, number | null>;  // Channel readings
  timestamp: string;           // ISO timestamp
  servo: boolean;              // Servo ON/OFF status
  // (other properties may exist but aren't used on this page)
}
```

### Key State Variables
- `state`: The latest snapshot (module-level)
- `connected`: Derived from `snapshot.connected`
- `jogChannel`: Currently selected channel (from dropdown, defaults to `'DISP'`)
- `jogSpeed`: Current speed value (from input, default `10`)

### Render Function (`render(snapshot)`)
- Updates header status indicators
- Replaces channel grid children with `Object.entries(snapshot.values)` entries
- Each channel becomes a `.channel` div with name and formatted reading
- Shows error notices if present

### API Endpoints Used
- `GET /api/state` - Fetches current controller state (polling every 400ms)
- `POST /api/command` - Sends commands:
  - `{name: 'jog_up', channel, speed}`
  - `{name: 'jog_down', channel, speed}`
  - `{name: 'halt', channel}`
  - `{name: 'servo_on'}`
  - `{name: 'servo_off'}`

---

## 3. Data Flow

1. **Initial load**: `DOMContentLoaded` → `refresh()` → `render(snapshot)`
2. **Periodic refresh**: `setInterval(refresh, 400)` every 400ms
3. **Refresh cycle**:
   - `fetch('/api/state', {cache: 'no-store'})`
   - `.json()` → `render(result)`
4. **Command sending**: User interactions → `post('/api/command', body)` → API → Controller

### Channel Values (`snapshot.values`)
The `values` object contains readings for these channels (defined in `dashboard.py` `CHANNELS`):
```
["DISP", "BEXT", "LOAD1", "EXT1", "LOAD2", "EXT2", "EXT3", "SUBTIME", "OUTPUT", "LOAD3"]
```

Each value is `number | null` (null if unavailable).

### Speed Handling
- Speed is read from `#jog-speed` input (default 10, min 0.001)
- When writing speed to PLC, it's sent as `{name: 'set_speed', speed}`
- Speed is also displayed in status area: `"Confirmed: X mm/sec · 40001–40002"`

### Servo Status
- Displayed as `"ON"` or `"OFF"` in `#servo-status`
- Toggled via `servo_on` / `servo_off` commands
- Buttons get `.active` class toggling

---

## 4. Dependencies

### Python Backend (`dashboard.py`)
- `ControllerState` class manages state with thread safety
- `snapshot()` method returns the JSON-serializable state
- Serves `manual.html` at route `/manual.html`

### Modbus/ PLC Layer
- Commands flow through `PLCClient` (in `modbus_client.py`)
- ControllerBridge.exe handles low-level OpenLink protocol
- Channel values come from real-time controller data

---

## 5. Key Constants & Config

### Channel Options (HTML)
```javascript
['DISP', 'LOAD1', 'LOAD2', 'LOAD3']
```

### Default Speed
- UI: `10` (units: channel units / second)
- PLC registers: 40001–40002

### Modbus Registers Mentioned
- `40001–40002`: Speed control registers
- `40003`: Additional Modbus data

---

## 6. Modification Points

If you need to modify the manual page, these are the key areas:

| Area | File | Description |
|------|------|-------------|
| Layout/structure | `manual.html` | HTML markup, panel arrangement, button labels |
| Channel display | `manual.js` `render()` | How channel values are rendered in the grid |
| Jog controls | `manual.js` `jog()` | Sending jog_up/jog_down commands |
| Speed input | `manual.js` + `app.js` | Speed input handling and PLC communication |
| Servo status | `manual.js` + `app.js` | Servo on/off state display and toggling |
| Channel grid | `manual.js` `render()` | The `#manual-channels` div population |
| Connection UI | `manual.html` + `manual.js` | Connect/disconnect buttons and status |

---

## 7. Related Files

- `manual.html` - Page markup
- `manual.js` - Client-side logic
- `dashboard.py` - Server backend, state management, API
- `app.js` - Main dashboard (has similar jog/servo code, may share patterns)
- `ControllerBridge.cs` - C# bridge for low-level controller communication
- `style.css` - Styling references

---
*Model generated from codebase analysis on 2026-12-04*
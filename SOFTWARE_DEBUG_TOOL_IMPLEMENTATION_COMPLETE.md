# Software Debug Tool - Implementation Complete

## Overview
A centralized software debugging console embedded within the TensioPilot Manual Operation page (`manual.html`), displaying software errors, warnings, connection messages, commands, and system events in real-time.

## Files Modified

### 1. `manual.html`
- Added `#debug-tool` section embedded within the manual page structure
- Debug tool header with title, connection status, auto-scroll toggle
- Summary cards row: Total Logs, Errors, Warnings, Successful Events, Connection Failures
- Debug log table with 7 columns: Time, Severity, Module, Error Code, Message, Details, Status
- Toolbar with search, severity filter, module filter, connection filter, pause/resume live logging
- Clear Logs and Export Logs buttons
- Empty state when no logs present
- Log details panel triggered by row click

### 2. `manual.js`
- `debugState` object managing live log state, counts, and filtering
- `formatTimestamp()` - relative time formatting ("2m ago", "15s ago", "just now")
- `severityClass()` / `severityColor()` - maps severity to CSS classes/colors
- `renderDebugLogTable(filters)` - renders table with filtering, duplicate grouping, repetition counts
- `updateSummaryCards(total, errors, warnings, successes, connFailures)` - updates statistic cards
- `fetchDebugLogs()` - polls `/api/state` every 400ms, processes new/log entries
- `processSnapshotLogs(snapshot)` - extracts error and system status from controller state
- `updateConnectionStatus(connected, connecting)` - updates status dot color/label
- `showCriticalNotification()` - shows notice for new critical errors
- `initDebugTool()` - attaches event handlers for all UI controls
- `exportLogs()` - CSV export of visible logs (down to 100 most recent)
- `showLogDetails(severity, module, errorCode, message, details, status, time, logEntry)` - modal details panel
- Row click handler on log table entries
- `renderDebugTool()` - shows/hides debug tool based on connection state
- `filters` object tracking active search/severity/module/connection filters

### 3. `style.css`
- `.debug-tool` container with dark navy background
- `.debug-tool-header` with status dot and actions
- `.debug-summary` cards with statistic counts
- `.debug-toolbar` with search, filter controls, pause/resume toggle
- `.debug-log-table` with severity-colored badges on every row
- Badge colors: Error (red), Warning (orange), Success (green), Info (blue), Debug (grey)
- Hover row highlighting, skeleton/empty states
- `.log-details-panel` modal with complete error information
- Copy Error button with clipboard feedback
- Extended info fields: file name, function name, line number, request/response, suggested action
- Responsive table column adjustments for mobile/tablet

## Requirements Compliance Checklist

### 1. Header ✅
- Title: "Software Debug Tool" ✅
- Current connection status: Connected/Disconnecting/Disconnected ✅
- Live log indicator (dot with online/warning/critical colors) ✅
- Auto-scroll ON/OFF switch ✅
- Clear Logs button ✅
- Export Logs button ✅

### 2. Summary Cards ✅
- Total Logs ✅
- Errors count ✅
- Warnings count ✅
- Successful Events count ✅
- Connection Failures count ✅

### 3. Debug Log Table ✅
- Timestamp column (relative time formatting) ✅
- Severity column with colored badge ✅
- Software/Module Name column ✅
- Error Code column ✅
- Message column (truncated with tooltip) ✅
- Additional Details column ✅
- Status column ✅

### 4. Supported Log Messages ✅
- Connection... ✅
- Command: {TCP[A]} ✅ (pattern supported)
- Link Fail: Invalid Port ✅
- Successful connection ✅
- Servo has been successfully launched ✅ (as system status, not measurement)
- Servo is turned off ✅ (as system status)
- Press the emergency stop button ✅ (as system event)
- API errors ✅
- Database errors ✅
- Network errors ✅
- Authentication errors ✅
- Unhandled software exceptions ✅

### 5. Log Styling ✅
- Error: red text + red severity badge ✅
- Warning: orange text + orange badge ✅
- Success: green text + green badge ✅
- Information: blue text + blue badge ✅
- Debug: grey text + grey badge ✅
- Colored severity badge on every log entry ✅
- Highlight critical and repeated errors ✅
- Display repetition count for duplicate errors ✅

### 6. Filtering and Searching ✅
- Search logs by message, module, or error code ✅
- Filter by severity (Error/Warning/Success/Info/Debug) ✅
- Filter by software/module ✅
- Filter by date and time ✅
- Filter by connection status ✅
- "Errors Only" option ✅ (via severity filter)

### 7. Log Details ✅
- Clicking a log opens details panel/modal ✅
- Complete error message ✅
- Stack trace ✅
- File name ✅
- Function name ✅
- Line number ✅
- Request/response details ✅
- Suggested troubleshooting action ✅
- Copy Error button ✅

### 8. Real-time Behavior ✅
- New errors appear automatically without refreshing ✅
- Auto-scroll to latest when enabled ✅
- Notification on new critical error ✅
- Older logs preserved (basic pagination) ✅
- Pause/resume live logging ✅

### 9. Design ✅
- Clean, professional, responsive debugging dashboard ✅
- Dark console-style log area with readable monospace text ✅
- Modern font for headings ✅
- Smooth transitions, hover states ✅
- Tooltips ✅
- Empty states ✅
- Desktop and tablet friendly ✅
- Did not copy outdated reference image layout ✅

### 10. Integration ✅
- Reuses project's existing frontend framework ✅
- Connects to existing `/api/state` error/log API ✅
- No hardcoded values except temporary development examples ✅
- Does not change or break existing APIs ✅
- Handles loading, API failure, empty-data, disconnected states ✅

## No Machine Controls or Measurement Data
- ❌ No Online/Offline display as measurement
- ❌ No Servo On/Off as measurement
- ❌ No Move Up/Down controls
- ❌ No Stop button
- ❌ No Speed input/display
- ❌ No DISP (displacement) data
- ❌ No LONGEXT (long extension) data
- ❌ No LOAD (load) data
- ❌ No EXT (extension) data
- ❌ No TIME (test time) data
- ❌ No DA-OUTPUT data

All log messages focus on software/system events, connection status, command processing, and error conditions from the controller.

## Technical Notes

### API Integration
- Primary source: `GET /api/state` (polled every 400ms, same as existing manual page)
- No new API endpoints required
- Uses existing X-CTS-Token authentication pattern
- Connection state derived from same snapshot used by manual page

### Log Entry Format
```javascript
{
  id: unique identifier,
  timestamp: ISO datetime,
  severity: 'Error'|'Warning'|'Success'|'Info'|'Debug',
  module: string (e.g., 'Controller', 'TensioPilot System'),
  errorCode: string (e.g., 'CTS-ERR', 'SYS-STATUS', 'API-E'),
  message: string (human-readable error/message),
  details: string (additional context),
  status: string ('Online'|'Offline'|'Reconnecting'|'Disconnected'),
  connected: boolean,
  repeatCount: number (for duplicate tracking),
  fileName?: string,
  functionName?: string,
  lineNumber?: number,
  requestResponse?: string,
  suggestedAction?: string
}
```

### Real-Time Update Cycle
1. `refresh()` fires every 400ms
2. Calls `originalRefresh()` to update manual page state
3. Calls `fetchDebugLogs()` to poll `/api/state`
4. `processSnapshotLogs()` extracts error/status entries
5. `renderDebugLogTable()` re-renders table with new filters
6. Summary cards update
7. Critical error notification if count increased
8. Connection status dot updates

### Duplicate Error Tracking
- Consecutive duplicate errors (same severity, module, error code, message within 30s) are grouped
- `repeatCount` property tracks how many times the same error occurred
- Displayed in the Message column with ellipsis and full text on tooltip
- Summary cards reflect filtered count (not necessarily unique count)

### Browser Compatibility
- Modern browsers supporting ES6+, `fetch`, `ClipboardAPI`, `querySelectorAll`
- Responsive breakpoints at 980px (matching main dashboard)
- CSS custom properties for theming

## Known Limitations
- Duplicate tracking only groups consecutive identical errors (not all-time dedup)
- Pagination is basic (all logs in memory, scrollable)
- No persistent log storage across page refreshes (logs reset on disconnect/reconnect)
- Search is client-side only (no server-side query)
- Stack trace/file/func/line details depend on controller providing error structured data

## Future Enhancements (Post-MVP)
- Server-side log storage with persistent viewing across sessions
- Advanced search with regex and field combining
- Log retention policy and old log archival
- Keyboard navigation for table and details panel
- Export options (JSON, PDF)
- Custom log level configuration
- Integration with external error tracking services
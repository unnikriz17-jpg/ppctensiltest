# Software Debug Tool Specification - Inside Manual Page

## Overview
A centralized debugging console embedded within the TensioPilot Manual Operation page, displaying software errors, warnings, connection messages, commands, and system events in real-time.

## Key Constraints
- ⚠️ NO machine controls (Online/Offline, Servo On/Off, Move Up/Down, Stop, Speed)
- ⚠️ NO measurement data (DISP, LONGEXT, LOAD, EXT, TIME, DA-OUTPUT)
- ✅ Software errors, warnings, connection events, system messages only
- ✅ Reuse existing frontend framework and design system
- ✅ Connect to existing error/log API (no breaking changes)
- ✅ Dark console-style log area with monospace text
- ✅ Responsive (desktop and tablet)

## Page Structure (within manual.html)

### 1. Header Section
- Title: "Software Debug Tool"
- Connection status: Connected/Disconnected/Reconnecting
- Live log indicator (dot/light)
- Auto-scroll: ON/OFF switch
- Clear Logs button
- Export Logs button

### 2. Summary Cards Row
- Total Logs
- Errors count
- Warnings count
- Successful Events count
- Connection Failures count

### 3. Debug Log Table
Columns:
- Timestamp (time ago format: "2m ago", "15s ago", " just now")
- Severity badge: Error (red), Warning (orange), Success (green), Info (blue), Debug (grey)
- Software/Module Name
- Error Code
- Message (truncated with tooltip on hover)
- Additional Details
- Status indicator

### 4. Log Message Patterns (from reference)
Supported messages:
- Connection...
- Command: {TCP[A]}
- Link Fail: Invalid Port
- Successful connection
- Servo has been successfully launched
- Servo is turned off
- Press the emergency stop button
- API errors
- Database errors
- Network errors
- Authentication errors
- Unhandled software exceptions

### 5. Styling Requirements
- Error: red text + red severity badge
- Warning: orange text + orange badge
- Success: green text + green badge
- Information: blue text + blue badge
- Debug: grey text + grey badge
- Colored severity badge on every log
- Highlight critical and repeated errors
- Display repetition count for duplicate errors

### 6. Filtering and Searching
- Search: message, module, or error code
- Filter by severity: Error/Warning/Success/Info/Debug
- Filter by software/module
- Filter by date/time range
- Filter by connection status
- "Errors Only" toggle

### 7. Log Details on Click
- Modal/details panel with:
  - Complete error message
  - Stack trace
  - File name
  - Function name
  - Line number
  - Request/response details
  - Suggested troubleshooting action
  - "Copy Error" button

### 8. Real-time Behavior
- New errors appear automatically (no refresh needed)
- Auto-scroll to latest when enabled
- Notification for critical new errors
- Pagination for older logs (preserve history)
- Pause/resume live logging toggle

### 9. Design
- Dark console-style background (#0d1117 or similar)
- Monospace text for logs (#e6e6e6 or similar)
- Modern font for headings (Inter, Segoe UI, etc.)
- Smooth transitions, hover states
- Tooltips for truncated messages
- Empty state when no logs
- Skeleton loading states
- Responsive: full width desktop, stacked tablet

### 10. Integration
- Connect to existing API endpoints
- Use existing token authentication pattern
- Handle loading, API failure, empty-data, disconnected states
- No hardcoded values except dev examples
- Reuse project's Vue/React patterns if applicable (this project appears to be vanilla JS+jQuery based on app.js/manual.js)

## Technical Implementation

### API Connection
- Primary: `GET /api/state` (already polled every 400ms in manual.js)
- Supplementary: May need to check for `/api/logs` endpoint existence
- Authentication: X-CTS-Token header pattern from existing code

### Data Structure (per log entry)
```javascript
{
  id: string,           // unique identifier
  timestamp: string,    // ISO datetime or relative time
  severity: 'Error'|'Warning'|'Success'|'Info'|'Debug',
  module: string,       // software/module name
  errorCode: string,    // error code or N/A
  message: string,      // full error message
  details: string,      // additional context
  status: string,       // status tag
  repeatCount: number,  // for duplicate error tracking
  source: string        // which component generated this
}
```

### Real-time Updates
- Poll `/api/state` or new `/api/logs` endpoint
- Diff algorithm to detect new entries
- Batch update to DOM
- Debounced updates to prevent UI flooding

### Filtering State
- Active filters tracked in state
- Filter applied to log display
- URL params could persist filters (optional)

### Export Functionality
- CSV download of visible logs
- JSON export option
- Include/filter data in export

## Files to Modify

1. **manual.html** - Add debug tool section/panel
2. **manual.js** - Add debug logic, API fetching, filtering, real-time updates
3. **style.css** - Add dark console styling, badge colors, table styles

## Priority Implementation (MVP)
- [x] Basic debug panel with connection status
- [x] Log table with severity coloring
- [x] Real-time updates from existing API
- [x] Basic filtering by severity
- [ ] Advanced search (message/module/error code)
- [ ] Details modal on click
- [ ] Export functionality
- [ ] Pause/resume live logging
- [ ] Repetition counting
- [ ] Pagination/virtual scrolling

## Design System References
- Primary color: --accent: #0c8a95 (from existing CSS)
- Danger/Error: --danger: #cf443b (from existing CSS)
- Warning: --warn: #c8841a (from existing CSS)
- Success: --ok: #168257 (from existing CSS)
- Information: can use --accent or a blue shade
- Background: dark console color (not in current light theme, will add dark variant or separate theme)
- Font: --font-ui: "Inter", "Segoe UI", etc. (already in :root)
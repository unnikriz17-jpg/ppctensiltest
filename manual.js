const token = document.querySelector('meta[name="cts-token"]').content;
const $ = (id) => document.getElementById(id);
let state = null;

function notice(message, error = false) {
  const box = $('notice');
  if (!box) return;
  const text = $('notice-text');
  if (text) text.textContent = message;
  box.classList.toggle('error', error);
  box.hidden = false;
  clearTimeout(notice._t);
  notice._t = setTimeout(() => { box.hidden = true; }, error ? 9000 : 4000);
}

// Error banner control
function showErrorBanner(message) {
  const banner = $('error-banner');
  const msgEl = banner.querySelector('.error-banner-message');
  if (msgEl) msgEl.textContent = message;
  banner.hidden = false;
}

function hideErrorBanner() {
  const banner = $('error-banner');
  banner.hidden = true;
}

async function post(path, body = {}) {
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: {'Content-Type':'application/json','X-CTS-Token':token},
      body: JSON.stringify(body),
    });
    const result = await response.json();
    notice(result.message || (result.ok ? 'Done' : 'Request failed'), !result.ok);
    await refresh();
    return result;
  } catch (error) {
    notice(error.message, true);
    return {ok:false};
  }
}

function fmt(value, digits = 4) {
  return Number.isFinite(value) ? value.toFixed(digits) : '—';
}

function render(snapshot) {
  state = snapshot;
  const connected = snapshot.connected, connecting = snapshot.connecting;
  $('status-dot').classList.toggle('online', connected);
  $('status-text').textContent = connected ? 'Connected' : connecting ? 'Connecting…' : 'Disconnected';
  $('footer-status').textContent = $('status-text').textContent;
  $('version-text').textContent = connected ? `COM1 · ${snapshot.version.firmware} · CPLD ${snapshot.version.cpld}` : 'COM1 · 115200 baud';
  $('connect-btn').disabled = connected || connecting;
  $('disconnect-btn').disabled = !connected && !connecting;
  $('servo-status').textContent = connected ? (snapshot.servo ? 'ON' : 'OFF') : 'Unknown';
  $('sample-time').textContent = snapshot.timestamp ? new Date(snapshot.timestamp).toLocaleTimeString() : 'Waiting for data';
  const box = $('manual-channels');
  box.replaceChildren();
  for (const [name, value] of Object.entries(snapshot.values)) {
    const cell = document.createElement('div'); cell.className = 'channel';
    const title = document.createElement('span'); title.textContent = name;
    const reading = document.createElement('strong'); reading.textContent = fmt(value, name === 'SUBTIME' ? 1 : 4);
    cell.append(title, reading); box.append(cell);
  }
  if (snapshot.error && snapshot.error !== render.lastError) {
    notice(snapshot.error, true);
    showErrorBanner(snapshot.error);
  }
  render.lastError = snapshot.error;
}

async function refresh() {
  try { const r = await fetch('/api/state', {cache:'no-store'}); render(await r.json()); }
  catch (e) { notice('Dashboard server is unavailable', true); }
}

function jog(dir) {
  const channel = $('jog-channel').value;
  const speed = Number($('jog-speed').value);
  if (!Number.isFinite(speed) || speed <= 0) { notice('Enter a positive speed', true); return; }
  post('/api/command', {name: dir, channel, speed});
}

function move2mm(sign) {
  if (!state || !state.connected) { notice('Connect to the controller first', true); return; }
  const cur = (state.values && Number.isFinite(state.values.DISP)) ? state.values.DISP : 0;
  const dest = cur + sign * 2;
  const speed = Number($('jog-speed').value);
  if (!Number.isFinite(speed) || speed <= 0) { notice('Enter a positive speed', true); return; }
  notice(`Moving to DISP ${dest.toFixed(4)} (from ${cur.toFixed(4)})`, false);
  post('/api/command', {name:'move_to', channel:'DISP', speed, dest});
}

document.addEventListener('DOMContentLoaded', () => {
  if (!$('connect-btn')) {
    initDebugTool();
    fetchDebugLogs();
    setInterval(fetchDebugLogs, 1000);
    return;
  }
  $('connect-btn').addEventListener('click', () => post('/api/connect', {port:1, baud:115200}));
  $('disconnect-btn').addEventListener('click', () => post('/api/disconnect'));
  $('jog-up-btn').addEventListener('click', () => jog('jog_up'));
  $('jog-down-btn').addEventListener('click', () => jog('jog_down'));
  $('jog-stop-btn').addEventListener('click', () => post('/api/command', {name:'halt', channel:$('jog-channel').value}));
  $('move2-fwd-btn').addEventListener('click', () => move2mm(1));
  $('move2-rev-btn').addEventListener('click', () => move2mm(-1));
  $('servo-on-btn').addEventListener('click', () => post('/api/command', {name:'servo_on'}));
  $('servo-off-btn').addEventListener('click', () => post('/api/command', {name:'servo_off'}));
  $('error-banner-close').addEventListener('click', hideErrorBanner);

  // Initialize debug tool
  initDebugTool();
  refresh(); setInterval(refresh, 400);
});

// ── Debug Tool State ──────────────────────────────────────────────
const debugState = {
  logs: [],           // Array of log entries
  total: 0,
  errorCount: 0,
  warningCount: 0,
  successCount: 0,
  connFailCount: 0,
  autoScroll: true,
  paused: false,
  lastTimestamp: null,
  severityCounts: { error: 0, warning: 0, success: 0, info: 0, debug: 0 },
};

// ── Format helpers ────────────────────────────────────────────────
function formatTimestamp(dateString) {
  if (!dateString) return '—';
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now - date;
  const diffM = Math.floor(diffMs / 60000);
  const diffS = Math.floor((diffMs % 60000) / 1000);
  if (diffM < 1) return diffS + 's ago';
  if (diffM < 60) return diffM + 'm ago';
  const diffH = Math.floor(diffM / 60);
  if (diffH < 24) return diffH + 'h ago';
  const diffD = Math.floor(diffH / 24);
  if (diffD < 7) return diffD + 'd ago';
  return date.toLocaleString();
}

function severityClass(severity) {
  switch (severity) {
    case 'Error': return 'severity-error';
    case 'Warning': return 'severity-warning';
    case 'Success': return 'severity-success';
    case 'Info': return 'severity-info';
    case 'Debug': return 'severity-debug';
    default: return '';
  }
}

function severityColor(severity) {
  switch (severity) {
    case 'Error': return 'var(--danger)';
    case 'Warning': return 'var(--warn)';
    case 'Success': return 'var(--ok)';
    case 'Info': return 'var(--accent)';
    case 'Debug': return 'var(--ink-muted)';
    default: return 'var(--ink-muted)';
  }
}

// ── Render functions ──────────────────────────────────────────────

function renderDebugLogTable(filters = {}) {
  const { logs = [] } = debugState;
  const searchTerm = filters.search || '';
  const severityFilter = filters.severity || 'all';
  const moduleFilter = filters.module || 'all';
  const connFilter = filters.conn || 'all';

  let filteredLogs = [...logs];

  // Filter by severity
  if (severityFilter && severityFilter !== 'all') {
    filteredLogs = filteredLogs.filter(l => l.severity.toLowerCase() === severityFilter.toLowerCase());
  }

  // Filter by module
  if (moduleFilter && moduleFilter !== 'all') {
    filteredLogs = filteredLogs.filter(l => l.module && l.module.toLowerCase().includes(moduleFilter.toLowerCase()));
  }

  // Filter by connection status
  if (connFilter && connFilter !== 'all') {
    filteredLogs = filteredLogs.filter(l => {
      if (connFilter === 'connected') return l.connected === true;
      if (connFilter === 'disconnected') return l.connected === false || l.connected === undefined;
      return true;
    });
  }

  // Filter by search
  if (searchTerm) {
    const term = searchTerm.toLowerCase();
    filteredLogs = filteredLogs.filter(l =>
      l.message.toLowerCase().includes(term) ||
      (l.errorCode && l.errorCode.toLowerCase().includes(term)) ||
      (l.module && l.module.toLowerCase().includes(term))
    );
  }

  const tbody = $('debug-log-body');
  const emptyState = $('debug-empty-state');

  if (filteredLogs.length === 0) {
    tbody.innerHTML = '';
    emptyState.style.display = 'block';
    tbody.parentElement.style.display = 'none';
    return;
  }

  emptyState.style.display = 'none';
  tbody.parentElement.style.display = 'block';

  // Group consecutive duplicate errors for repetition count
  const displayLogs = [];
  let currentGroup = { ...filteredLogs[0] };
  currentGroup.repeatCount = 1;

  for (let i = 1; i < filteredLogs.length; i++) {
    const prev = filteredLogs[i - 1];
    const curr = filteredLogs[i];
    const isDuplicate = prev.severity === curr.severity &&
                       prev.module === curr.module &&
                       prev.errorCode === curr.errorCode &&
                       prev.message === curr.message;

    if (isDuplicate) {
      currentGroup.repeatCount++;
    } else {
      if (currentGroup.repeatCount > 1) {
        currentGroup.displayRepeat = currentGroup.repeatCount;
      }
      displayLogs.push(currentGroup);
      currentGroup = { ...curr };
      currentGroup.repeatCount = 1;
    }
  }
  // Handle last group
  if (currentGroup.repeatCount > 1) {
    currentGroup.displayRepeat = currentGroup.repeatCount;
  }
  displayLogs.push(currentGroup);

  // Build table rows
  let html = '';
  displayLogs.forEach((log, index) => {
    const timeAgo = formatTimestamp(log.timestamp);
    const isNew = index === 0 && debugState.lastTimestamp
      ? new Date() - new Date(log.timestamp) < 10000
      : false;

    html += `
      <tr ${isNew ? 'class="debug-new"' : ''}>
        <td class="time-cell">${timeAgo}</td>
        <td class="severity-cell">
          <span class="severity-badge ${severityClass(log.severity)}">${log.severity}</span>
        </td>
        <td class="module-cell">${log.module || '—'}</td>
        <td class="error-code-cell">${log.errorCode || '—'}</td>
        <td class="message-cell" title="${log.message}">${log.message.substring(0, 60)}${log.message.length > 60 ? '…' : ''}</td>
        <td class="details-cell">${log.details || '—'}</td>
        <td class="status-cell">${log.status || '—'}</td>
      </tr>`;
  });

  tbody.innerHTML = html;

  // Update summary cards
  updateSummaryCards(filteredLogs.length, filteredLogs.filter(l => l.severity === 'Error').length, filteredLogs.filter(l => l.severity === 'Warning').length, filteredLogs.filter(l => l.severity === 'Success').length, debugState.connFailCount);
}

function updateSummaryCards(total, errors, warnings, successes, connFailures) {
  debugState.total = total;
  debugState.errorCount = errors;
  debugState.warningCount = warnings;
  debugState.successCount = successes;
  debugState.connFailCount = connFailures;

  document.getElementById('total-logs').textContent = total;
  document.getElementById('error-count').textContent = errors;
  document.getElementById('warning-count').textContent = warnings;
  document.getElementById('success-count').textContent = successes;
  document.getElementById('conn-fail-count').textContent = connFailures;

  // Update severity badge counts on the table header if needed
  const severityBadges = {
    error: document.querySelector('.severity-error') ? null : null, // placeholder
    // Counts are shown in the summary cards
  };
}

// ── API & Real-time ──────────────────────────────────────────────

async function fetchDebugLogs() {
  try {
    const response = await fetch('/api/state', { cache: 'no-store' });
    const snapshot = await response.json();

    if (!snapshot) return;

    // Extract debug/log information from snapshot
    // The snapshot may contain error info, history, etc.
    processSnapshotLogs(snapshot);

    // Update connection status display
    updateConnectionStatus(snapshot.connected, snapshot.connecting);

    // Show/hide debug tool based on connection
    renderDebugTool();

    // Trigger re-render with new logs
    renderDebugLogTable(filters);

    // Play notification for critical errors
    if (debugState.errorCount > (debugState._prevErrorCount || 0)) {
      showCriticalNotification();
    }
    debugState._prevErrorCount = debugState.errorCount;

  } catch (err) {
    notice('Dashboard server is unavailable', true);
  }
}

function processSnapshotLogs(snapshot) {
  const { error, version, values, timestamp, servo, history, config } = snapshot;
  const connected = snapshot.connected;
  const connecting = snapshot.connecting;
  if (debugState.paused) return;

  const conditions = {
    Connection: connected ? 'Connected' : connecting ? 'Connecting' : 'Disconnected',
    Servo: snapshot.servo === true ? 'ON' : snapshot.servo === false ? 'OFF' : 'Unknown',
    Test: snapshot.test_bit === true ? 'Active' : snapshot.test_bit === false ? 'Inactive' : 'Unknown',
    Recording: snapshot.recording ? 'Recording' : 'Stopped',
  };
  for (const [name, value] of Object.entries(conditions)) {
    if (debugState._conditions?.[name] !== undefined && debugState._conditions[name] !== value) {
      debugState.logs.unshift({ id: Date.now() + Math.random(), timestamp: timestamp || new Date().toISOString(),
        severity: name === 'Connection' && value === 'Disconnected' ? 'Warning' : 'Info',
        module: 'Machine Condition', errorCode: `COND-${name.toUpperCase()}`,
        message: `${name}: ${debugState._conditions[name]} → ${value}`, details: 'Condition changed',
        status: value, connected, repeatCount: 1 });
    }
  }
  debugState._conditions = conditions;

  // Create a log entry from the error field if present
  if (error) {
    const newLog = {
      id: Date.now() + Math.random(),
      timestamp: timestamp || new Date().toISOString(),
      severity: 'Error',
      module: error.module || 'Controller',
      errorCode: error.code || 'CTS-ERR',
      message: error.message || error,
      details: error.details || '',
      status: connected ? 'Connected' : connecting ? 'Reconnecting' : 'Disconnected',
      connected: connected,
      repeatCount: 1
    };

    // Check for duplicate (same message within last 30s)
    const lastLog = debugState.logs[debugState.logs.length - 1];
    if (lastLog && lastLog.message === newLog.message && new Date() - new Date(lastLog.timestamp) < 30000) {
      lastLog.repeatCount++;
    } else {
      debugState.logs.unshift(newLog); // Add to front (newest first)
    }
  }

  // Process history samples as logs if available
  if (history && Array.isArray(history)) {
    // Take recent samples, limit to prevent flooding
    const recent = history.slice(0, 20);
    recent.forEach(sample => {
      if (sample && sample.values) {
        const values = sample.values;
        // Create informational logs from system status only (no measurement data)
        // Build message from available non-measurement fields
        const statusParts = [];
        if (values.SERVO !== undefined) statusParts.push(`Servo: ${values.SERVO ? 'ON' : 'OFF'}`);
        if (values.CONNECTED !== undefined) statusParts.push(`Conn: ${values.CONNECTED ? 'Yes' : 'No'}`);
        if (values.MODBUS && values.MODBUS.velocity !== undefined) statusParts.push(`Vel: ${values.MODBUS.velocity}`);

        if (statusParts.length > 0) {
          const newLog = {
            id: sample.id || Date.now(),
            timestamp: sample.timestamp,
            severity: 'Info',
            module: 'TensioPilot System',
            errorCode: 'SYS-STATUS',
            message: statusParts.join(' | '),
            details: 'System status update',
            status: connected ? 'Online' : 'Offline',
            connected: connected,
            repeatCount: 1
          };

          // Check for duplicate
          const lastLog = debugState.logs[debugState.logs.length - 1];
          if (lastLog && lastLog.message === newLog.message && new Date() - new Date(lastLog.timestamp) < 10000) {
            lastLog.repeatCount++;
          } else {
            debugState.logs.unshift(newLog);
          }
        }
      }
    });
  }

  // Store timestamp for new-entry detection
  debugState.lastTimestamp = timestamp;
}

function updateConnectionStatus(connected, connecting) {
  const statusDot = $('debug-status-dot');
  const statusText = $('debug-status-text');

  if (connected) {
    statusDot.classList.add('online');
    statusDot.classList.remove('warning', 'critical');
    statusText.textContent = 'Connected';
    statusText.style.color = 'var(--ok)';
  } else if (connecting) {
    statusDot.classList.remove('online');
    statusDot.classList.add('warning');
    statusText.textContent = 'Reconnecting';
    statusText.style.color = 'var(--warn)';
  } else {
    statusDot.classList.remove('online', 'warning');
    statusDot.classList.add('critical');
    statusText.textContent = 'Disconnected';
    statusText.style.color = 'var(--danger)';
  }
}

function showCriticalNotification() {
  notice('New critical error logged in Software Debug Tool', true);
}

// ── Event Handlers ──────────────────────────────────────────────

function initDebugTool() {
  // Auto-scroll toggle
  $('auto-scroll').addEventListener('change', (e) => {
    debugState.autoScroll = e.target.checked;
  });

  // Pause live logging
  $('pause-logging').addEventListener('change', (e) => {
    debugState.paused = !e.target.checked;
    $('pause-logging').textContent = debugState.paused ? 'Resume Live' : 'Pause Live';
  });

  // Clear logs
  $('clear-logs').addEventListener('click', () => {
    debugState.logs = [];
    renderDebugLogTable(filters);
    notice('Logs cleared');
  });

  // Export logs
  $('export-logs').addEventListener('click', () => {
    exportLogs();
  });

  // Dashboard button
  $('dashboard-btn').addEventListener('click', () => {
    window.location.href = '/';
  });

  // Search filtering
  $('log-search').addEventListener('input', (e) => {
    renderDebugLogTable({ search: e.target.value, severity: $('severity-filter').value, module: $('module-filter').value, conn: $('connection-filter').value });
  });

  // Severity filter
  $('severity-filter').addEventListener('change', (e) => {
    renderDebugLogTable({ search: $('log-search').value, severity: e.target.value, module: $('module-filter').value, conn: $('connection-filter').value });
  });

  // Module filter
  $('module-filter').addEventListener('change', (e) => {
    renderDebugLogTable({ search: $('log-search').value, severity: $('severity-filter').value, module: e.target.value, conn: $('connection-filter').value });
  });

  // Connection filter
  $('connection-filter').addEventListener('change', (e) => {
    renderDebugLogTable({ search: $('log-search').value, severity: $('severity-filter').value, module: $('module-filter').value, conn: e.target.value });
  });

  // Row click - show details
  const logRows = document.querySelectorAll('#debug-log-table tbody tr');
  logRows.forEach(row => {
    row.addEventListener('click', (e) => {
      // Don't handle click on input elements or buttons within the row
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON' || e.target.tagName === 'SELECT') return;
      
      const row = e.currentTarget;
      const cells = row.querySelectorAll('td');
      if (cells.length < 7) return;
      
      const severity = cells[1].querySelector('.severity-badge')?.textContent || '—';
      const module = cells[2].textContent || '—';
      const errorCode = cells[3].textContent || '—';
      const message = cells[4].getAttribute('title') || cells[4].textContent || '—';
      const details = cells[5].textContent || '—';
      const status = cells[6].textContent || '—';
      const time = cells[0].textContent || '—';
      
      // Build log entry object from row data and state
      const logIndex = Array.from(logRows).indexOf(row);
      const logEntry = debugState.logs[logIndex] || {};
      
      showLogDetails(severity, module, errorCode, message, details, status, time, logEntry);
    });
  });
}

function showLogDetails(severity, module, errorCode, message, details, status, time, logEntry) {
  // Create or reuse details panel
  let panel = document.querySelector('.log-details-panel');
  if (!panel) {
    panel = document.createElement('div');
    panel.className = 'log-details-panel';
    panel.innerHTML = `
      <div class="log-details-header">
        <span class="log-details-severity" id="log-details-severity"></span>
        <button class="log-details-close" aria-label="Close details">&times;</button>
      </div>
      <div class="log-details-body">
        <div class="log-detail-row">
          <span class="log-detail-label">Time</span>
          <span class="log-detail-value" id="log-detail-time"></span>
        </div>
        <div class="log-detail-row">
          <span class="log-detail-label">Module</span>
          <span class="log-detail-value" id="log-detail-module"></span>
        </div>
        <div class="log-detail-row">
          <span class="log-detail-label">Error Code</span>
          <span class="log-detail-value" id="log-detail-error-code"></span>
        </div>
        <div class="log-detail-row">
          <span class="log-detail-label">Message</span>
          <p class="log-detail-message" id="log-detail-message"></p>
        </div>
        <div class="log-detail-row">
          <span class="log-detail-label">Details</span>
          <p class="log-detail-info" id="log-detail-details"></p>
        </div>
        <div class="log-detail-row">
          <span class="log-detail-label">Status</span>
          <span class="log-detail-value" id="log-detail-status"></span>
        </div>
        <!-- Extended info -->
        <div class="log-detail-row extended" style.display: none;">
          <span class="log-detail-label">File</span>
          <span class="log-detail-value" id="log-detail-file"></span>
        </div>
        <div class="log-detail-row extended" style.display: none;">
          <span class="log-detail-label">Function</span>
          <span class="log-detail-value" id="log-detail-function"></span>
        </div>
        <div class="log-detail-row extended" style.display: none;">
          <span class="log-detail-label">Line</span>
          <span class="log-detail-value" id="log-detail-line"></span>
        </div>
        <div class="log-detail-row extended" style.display: none;">
          <span class="log-detail-label">Request/Response</span>
          <span class="log-detail-value" id="log-detail-request"></span>
        </div>
        <div class="log-detail-row extended" style.display: none;">
          <span class="log-detail-label">Suggested Action</span>
          <p class="log-detail-suggested" id="log-detail-suggested"></p>
        </div>
        <div class="log-detail-actions">
          <button class="copy-error-btn" id="copy-error-btn" title="Copy error message">Copy Error</button>
        </div>
      </div>
    `;
    document.body.appendChild(panel);
    
    // Close button
    panel.querySelector('.log-details-close').addEventListener('click', () => {
      panel.remove();
    });
    
    // Close on outside click
    panel.addEventListener('click', (e) => {
      if (e.target === panel || e.target.closest('.log-details-close')) panel.remove();
    });
    
    // Copy error button
    const copyBtn = panel.querySelector('#copy-error-btn');
    copyBtn.addEventListener('click', () => {
      const msg = panel.querySelector('#log-detail-message').textContent || '';
      navigator.clipboard.writeText(msg).then(() => {
        const origText = copyBtn.textContent;
        copyBtn.textContent = 'Copied!';
        setTimeout(() => { copyBtn.textContent = origText; }, 2000);
      }).catch(() => {
        notice('Failed to copy to clipboard', true);
      });
    });
  }
  
  // Update panel content
  panel.querySelector('#log-details-severity').textContent = severity;
  panel.querySelector('#log-detail-time').textContent = time;
  panel.querySelector('#log-detail-module').textContent = module || '—';
  panel.querySelector('#log-detail-error-code').textContent = errorCode || '—';
  panel.querySelector('#log-detail-message').textContent = message || '—';
  panel.querySelector('#log-detail-details').textContent = details || '—';
  panel.querySelector('#log-detail-status').textContent = status || '—';
  
  // Set optional extended fields if logEntry provides them
  if (logEntry) {
    panel.querySelector('#log-detail-file').textContent = logEntry.fileName || '—';
    panel.querySelector('#log-detail-function').textContent = logEntry.functionName || '—';
    panel.querySelector('#log-detail-line').textContent = logEntry.lineNumber || '—';
    panel.querySelector('#log-detail-request').textContent = logEntry.requestResponse || '—';
    panel.querySelector('#log-detail-suggested').textContent = logEntry.suggestedAction || '—';
    
    // Show extended fields
    const extendedRows = panel.querySelectorAll('.extended');
    extendedRows.forEach(row => row.style.display = 'table-row');
  } else {
    // Hide extended fields
    const extendedRows = panel.querySelectorAll('.extended');
    extendedRows.forEach(row => row.style.display = 'none');
  }
  
  // Set severity color
  const sevSpan = panel.querySelector('#log-details-severity');
  const severityClasses = { 'Error': 'error', 'Warning': 'warning', 'Success': 'success', 'Info': 'info', 'Debug': 'debug' };
  sevSpan.className = `log-severity ${severityClasses[severity] || 'info'}`;
  sevSpan.style.color = severityColor(severity);
  
  // Smooth show
  panel.style.opacity = '0';
  panel.style.display = 'block';
  setTimeout(() => panel.style.opacity = '1', 10);
}

function exportLogs() {
  const { logs } = debugState;
  if (!logs.length) {
    notice('No logs to export');
    return;
  }

  // Create CSV content
  const headers = ['Timestamp', 'Severity', 'Module', 'Error Code', 'Message', 'Details', 'Status'];
  const rows = [headers];

  // Take last 100 logs for export (performance)
  const exportLogs = logs.slice(0, 100);

  exportLogs.forEach(log => {
    const row = [
      formatTimestamp(log.timestamp),
      log.severity,
      log.module || '',
      log.errorCode || '',
      `"${log.message.replace(/"/g, '""')}"`,
      `"${log.details.replace(/"/g, '""')}"`,
      log.status || ''
    ];
    rows.push(row);
  });

  const csvContent = rows.map(row => row.map(cell => cell.replace(/\n/g, ' ')).join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `tensiopilot_logs_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  notice('Logs exported');
}

// ── Initial render ──────────────────────────────────────────────
function renderDebugTool() {
  const debugTool = $('debug-tool');
  if (debugTool) debugTool.hidden = false;
}

// Set up initial filters object
const filters = {
  search: '',
  severity: 'all',
  module: 'all',
  conn: 'all'
};

// Initial render
renderDebugLogTable(filters);

// Connect refresh to also update debug tool
const originalRefresh = refresh;
refresh = async () => {
  await originalRefresh();
  await fetchDebugLogs();
};

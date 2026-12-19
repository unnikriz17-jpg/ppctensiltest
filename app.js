const token = document.querySelector('meta[name="cts-token"]').content;
const $ = (id) => document.getElementById(id);

document.addEventListener('click', (event) => {
  const closeButton = event.target.closest?.('.close-dialog');
  const dialog = closeButton?.closest('dialog') ||
    (event.target instanceof HTMLDialogElement && event.target.open ? event.target : null);
  if (!dialog) return;
  if (closeButton) event.preventDefault();
  if (dialog.open) dialog.close();
}, true);

const ICONS = {
  link: {d:'<path d="M6.6 9.4l2.8-2.8M5.2 11.4l-1 1a2.4 2.4 0 0 1-3.4-3.4l2.4-2.4a2.4 2.4 0 0 1 3.4 0M10.8 4.6l1-1a2.4 2.4 0 0 1 3.4 3.4l-2.4 2.4a2.4 2.4 0 0 1-3.4 0"/>'},
  unlink: {d:'<path d="M6.6 9.4l2.8-2.8M5.2 11.4l-1 1a2.4 2.4 0 0 1-3.4-3.4l2.4-2.4M10.8 4.6l1-1a2.4 2.4 0 0 1 3.4 3.4l-2.4 2.4M2.5 2.5l11 11"/>'},
  play: {d:'<path d="M5 3.4v9.2l7.8-4.6z"/>', fill:true},
  stop: {d:'<rect x="4" y="4" width="8" height="8" rx="1.3"/>', fill:true},
  record: {d:'<circle cx="8" cy="8" r="4.2"/>', fill:true},
  download: {d:'<path d="M8 2.5v7.6M4.8 7.2L8 10.4l3.2-3.2M3 13h10"/>'},
  book: {d:'<path d="M3 3.5h4.2A1.8 1.8 0 0 1 9 5.3v9A1.8 1.8 0 0 0 7.2 13H3zM13 3.5H8.8A1.8 1.8 0 0 0 7 5.3v9a1.8 1.8 0 0 1 1.8-1.3H13z"/>'},
  clipboard: {d:'<rect x="4" y="3.5" width="8" height="10.5" rx="1.2"/><path d="M6.2 3.5V2.3h3.6v1.2M6.2 7.2h3.6M6.2 10h3.6"/>'},
  sliders: {d:'<path d="M3 5h10M3 8h10M3 11h10"/><circle cx="6" cy="5" r="1.4"/><circle cx="10" cy="8" r="1.4"/><circle cx="7" cy="11" r="1.4"/>'},
  settings: {d:'<circle cx="8" cy="8" r="2.2"/><path d="M8 1.7v1.5M8 12.8v1.5M1.7 8h1.5M12.8 8h1.5M3.55 3.55l1.1 1.1M11.35 11.35l1.1 1.1M12.45 3.55l-1.1 1.1M4.65 11.35l-1.1 1.1"/>'},
  power: {d:'<path d="M8 2v5.4"/><path d="M4.6 4.6a4.8 4.8 0 1 0 6.8 0"/>'},
  'power-off': {d:'<path d="M8 2v5.4"/><path d="M4.6 4.6a4.8 4.8 0 0 0 6.8 6.8"/><path d="M2.5 2.5l11 11"/>'},
  'arrow-up': {d:'<path d="M8 13V3.8M4.2 7.6L8 3.8l3.8 3.8"/>'},
  'arrow-down': {d:'<path d="M8 3v9.2M4.2 8.4L8 12.2l3.8-3.8"/>'},
  scale: {d:'<path d="M8 3v10M3 6h10M4.3 6L2.6 10h3.4zM11.7 6l-1.7 4h3.4zM5 13h6"/>'},
  check: {d:'<path d="M3 8.3l3.2 3.2L13 4.7"/>'},
  close: {d:'<path d="M4 4l8 8M12 4l-8 8"/>'},
  plus: {d:'<path d="M8 3v10M3 8h10"/>'},
  edit: {d:'<path d="M11.2 3.3a1.4 1.4 0 0 1 2 2L6.1 12.4l-2.8.8.8-2.8z"/>'},
  trash: {d:'<path d="M3.2 4.5h9.6M6 4.5V3h4v1.5M4.7 4.5l.6 8.2h5.4l.6-8.2M6.6 7v3.5M9.4 7v3.5"/>'},
  reset: {d:'<path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5V6h-3.5"/>'},
  moon: {d:'<path d="M12.6 9.4A5.3 5.3 0 0 1 6.6 3.4 5.4 5.4 0 1 0 12.6 9.4z"/>'},
  sun: {d:'<circle cx="8" cy="8" r="3"/><path d="M8 1.4v1.4M8 13.2v1.4M1.4 8h1.4M13.2 8h1.4M3.4 3.4l1 1M11.6 11.6l1 1M12.6 3.4l-1 1M4.4 11.6l-1 1"/>'},
  logout: {d:'<path d="M9.5 3H4.8A1.8 1.8 0 0 0 3 4.8v6.4A1.8 1.8 0 0 0 4.8 13h4.7M7 8h8M12 5l3 3-3 3"/>'},
  expand: {d:'<path d="M6 2H2v4M10 14h4v-4M2 2l4 4M14 14l-4-4M14 6V2h-4M6 14H2v-4M14 2l-4 4M2 14l4-4"/>'},
  clock: {d:'<circle cx="8" cy="8" r="6"/><path d="M8 4.4V8l2.6 1.6"/>'},
  bell: {d:'<path d="M4 11h8l-1.2-2V6a2.8 2.8 0 0 0-5.6 0v3zM6.8 13a1.2 1.2 0 0 0 2.4 0"/>'},
  chart: {d:'<path d="M3 13V2.5M3 13h11M5.5 10.2l2.6-3.2 2.4 2.1 3.2-4.1"/>'},
  report: {d:'<path d="M4 2.5h5l3 3V13.5H4zM9 2.5v3h3M6 8h4M6 10.5h4"/>'},
  open: {d:'<path d="M2.5 5.5h4l1.5 1.7h5.5v5.3h-11zM2.5 5.5V3.8h4l1.5 1.7M8 10h4M10 8l2 2-2 2"/>'},
  save: {d:'<path d="M2.5 2.5h8l3 3v8h-11zM5 2.5v4h5v-4M5 13.5V9h6v4.5"/>'},
};

const CHANNEL_OPTIONS = [
  ['displacement','Displacement'], ['long_extension','Long Extension'],
  ['load','Load'], ['extension','Extension'], ['strain','Strain'], ['time','Time'],
  ['single_cable','Single cable load'],
  ['output','Output'],
];
const defaultChartConfig = {
  singleChartId:'Test Curve', overlayChartId:'Overlay Curve', singleChan:'load', overlayChan:'load',
  yAxisChannel:'load', yMin:'', yMax:'', yStep:'',
  xAxisChannel:'strain', xMin:'', xMax:'', xStep:'',
  singleCable:false,
};
let chartConfig = {...defaultChartConfig};
const chartSampleKeys = new Set();
let activeCalibrationCurve = null;
let activeLotCurve = null;
const completedCurveStorageKey = 'cts-completed-calibration-curves';
let completedCalibrationCurves = [];
let loadedDataCurve = null;
try {
  const savedCurves = JSON.parse(localStorage.getItem(completedCurveStorageKey) || '[]');
  const savedCompleted = Array.isArray(savedCurves) ? savedCurves : savedCurves.completed;
  if (Array.isArray(savedCompleted)) completedCalibrationCurves = savedCompleted
    .filter(curve => curve && Array.isArray(curve.samples) && curve.samples.length)
    .slice(-50);
  if (!Array.isArray(savedCurves) && savedCurves.loaded && Array.isArray(savedCurves.loaded.curves)) {
    loadedDataCurve = savedCurves.loaded;
  }
} catch (_) { /* ignore invalid saved graph data */ }
function persistCompletedCalibrationCurves() {
  const compact = completedCalibrationCurves.slice(-50).map(curve => ({
    ...curve,
    samples:(curve.samples || []).slice(-300),
  }));
  const loaded = loadedDataCurve ? {
    ...loadedDataCurve,
    curves:(loadedDataCurve.curves || []).slice(0, 20).map(curve => ({...curve, points:(curve.points || []).slice(-2000)})),
    points:(loadedDataCurve.points || []).slice(-2000),
  } : null;
  try { localStorage.setItem(completedCurveStorageKey, JSON.stringify({completed:compact, loaded})); }
  catch (_) { notice('Graph is visible now but could not be stored for the next refresh.', true); }
}
let reportOverlaySeries = [];
const overlayParameters = ['displacement', 'load', 'strain', 'time', 'single_cable', 'long_extension', 'extension', 'output'];
const defaultOverlayColors = {displacement:'#2056b7', load:'#0b9eb0', strain:'#d64e7b', time:'#de8a24', single_cable:'#168042', long_extension:'#8c54c7', extension:'#df6f49', output:'#a47a12'};
let overlayColorSetup = {colors:{...defaultOverlayColors}, extras:[]};
try {
  const saved = JSON.parse(localStorage.getItem('cts-overlay-colors') || 'null');
  if (saved) overlayColorSetup = {colors:{...defaultOverlayColors, ...saved.colors}, extras:Array.isArray(saved.extras) ? saved.extras.filter(key => overlayParameters.includes(key)) : []};
} catch (_) { /* use default colors */ }
try {
  const savedChartConfig = localStorage.getItem('cts-chart-config');
  if (savedChartConfig) chartConfig = {...defaultChartConfig, ...JSON.parse(savedChartConfig)};
} catch (_) { /* keep defaults if saved setup is invalid */ }
const allowedAxisChannels = new Set(['displacement', 'load', 'single_cable', 'strain', 'time']);
if (!allowedAxisChannels.has(chartConfig.xAxisChannel)) chartConfig.xAxisChannel = defaultChartConfig.xAxisChannel;
if (!allowedAxisChannels.has(chartConfig.yAxisChannel)) chartConfig.yAxisChannel = defaultChartConfig.yAxisChannel;

function iconSvg(name) {
  const def = ICONS[name];
  return def ? `<svg class="ico${def.fill ? ' ico-fill' : ''}" viewBox="0 0 16 16" aria-hidden="true">${def.d}</svg>` : '';
}

function applyIcons(root = document) {
  const nodes = root.matches && root.matches('[data-icon]')
    ? [root, ...root.querySelectorAll('[data-icon]')]
    : root.querySelectorAll('[data-icon]');
  nodes.forEach(el => {
    const name = el.dataset.icon;
    if (el.dataset.iconDone === name) return;
    const svg = iconSvg(name);
    if (!svg) return;
    el.dataset.iconDone = name;
    if (el.hasAttribute('data-icon-only')) el.innerHTML = svg;
    else el.insertAdjacentHTML('afterbegin', svg);
  });
}

function updateClock() {
  $('live-clock').querySelector('span').textContent = new Date().toLocaleTimeString([], {hour12:false});
}

function updateThemeIcon() {
  const dark = document.documentElement.dataset.theme === 'dark';
  const btn = $('theme-btn');
  btn.innerHTML = iconSvg(dark ? 'sun' : 'moon');
  btn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
}

let state = null;
let config = null;
let modalConfig = null;
let noticeTimer = null;
let editingStageRow = null;
let sequence = null;
const automaticMotionReady = true;
const peaks = {disp:null, bext:null, load:null, strain:null};

const controlUnits = {displacement:'mm/min', long_extension:'mm/s', load:'N/s', extension:'mm/s', strain:'%/s', time:'unit pending'};
const aimUnits = {displacement:'mm', long_extension:'mm', load:'N', extension:'mm', strain:'%'};
const channelLabels = {displacement:'Displacement', long_extension:'Long Extension', load:'Load', extension:'Extension', strain:'Strain', time:'Time'};
const nextStepLabels = {continue:'Continue moving', hold_control:'Hold within control channel', hold_aim:'Hold within Aim channel'};
let jogChannel = 'DISP';
let jogSpeed = 10;
let calibrationRows = [];
let calibrationRowId = 0;
let activeCalibrationRun = null;
let calibrationLotFlow = null;
let testBit = false;
const SHAPE_OPTIONS = ['bar(Cylindrical)', 'Tube', 'plate(Rectangular)', 'others(Area)'];
const DEFAULT_REPORT_TEMPLATE = [
  {item:'Company', parameter:'BELDEN'},
  {item:'MaterialType', parameter:'2mm SX SM G657A1 LSZH Cable ylw'},
  {item:'Operator', parameter:'AB'},
  {item:'RelativeHumidity', parameter:'20'},
  {item:'Reportheader', parameter:''},
  {item:'Model', parameter:''},
  {item:'Standard', parameter:'GB/T 228-2002'},
  {item:'Temperature', parameter:''},
];

function notice(message, error = false) {
  const box = $('notice');
  $('notice-text').textContent = message;
  box.classList.toggle('error', error);
  box.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { box.hidden = true; }, error ? 9000 : 5000);
}

async function post(path, body = {}, quiet = false) {
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: {'Content-Type':'application/json','X-CTS-Token':token},
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!quiet) notice(result.message || (result.ok ? 'Done' : 'Request failed'), !result.ok);
    await refresh();
    return result;
  } catch (error) {
    notice(error.message, true);
    return {ok:false};
  }
}

function lotRowsForExport(cfg, values) {
  const quantity = Number.isFinite(Number(cfg.lot_quantity))
    ? Math.max(0, Math.min(50, Number(cfg.lot_quantity)))
    : 0;
  const defaultDiameter = Number.isFinite(Number(cfg.out_diameter_mm)) ? Number(cfg.out_diameter_mm) : null;
  const lotDiameters = Array.isArray(cfg.lot_od_values) ? cfg.lot_od_values : [];
  const fallbackForce = Number.isFinite(Number(cfg.load_capacity_kn)) ? Number(cfg.load_capacity_kn) * 1000 : null;
  const strain = Number.isFinite(Number(cfg.analog_strain_percent)) ? Number(cfg.analog_strain_percent) : null;
  const longExtension = values && Number.isFinite(Number(values.BEXT)) ? Number(values.BEXT) : null;
  return Array.from({length: quantity}, (_, index) => {
    const programLoads = completedLotProgramLoads(index + 1, cfg) || [];
    const maximumForce = programLoads.length
      ? Math.max(...programLoads.map(item => item.singleLoadN))
      : fallbackForce;
    return {
      number: index + 1,
      lotId: String(cfg.specimen_lot_id || ''),
      odMm: Number.isFinite(Number(lotDiameters[index])) ? Number(lotDiameters[index]) : defaultDiameter,
      maximumForceN: maximumForce,
      maximumStrainPercent: strain,
      longExtensionMm: longExtension,
      programLoads: programLoads.map(item => ({program: item.programNumber, forceN: item.singleLoadN})),
    };
  });
}

function reportExportPayload() {
  const rows = $('report-rows')?.rows?.length ? collectReportRows() : reportRowsFromConfig();
  return {
    report_template: rows,
    lot_rows: lotRowsForExport(config || {}, state?.values),
    overlay_series: reportOverlaySeries,
    overlay_chart_title: (chartConfig.overlayChartId || '').trim() || 'Overlay chart',
    overlay_x_label: chartAxisLabel(chartConfig.xAxisChannel, config),
    overlay_y_label: chartAxisLabel(chartConfig.yAxisChannel, config),
  };
}

async function downloadExcelReport(event) {
  event.preventDefault();
  const link = event.currentTarget;
  try {
    const response = await fetch('/api/report.xlsx', {
      method: 'POST',
      cache: 'no-store',
      headers: {'Content-Type':'application/json','X-CTS-Token':token},
      body: JSON.stringify(reportExportPayload()),
    });
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || !contentType.includes('spreadsheetml')) {
      let message = `Excel download failed (${response.status})`;
      try {
        const result = await response.json();
        if (result.message) message = result.message;
      } catch (_) { /* keep the HTTP error */ }
      notice(message, true);
      return false;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const download = document.createElement('a');
    download.href = url;
    download.download = link.download || 'tensiopilot_report.xlsx';
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch (error) {
    notice(`Excel download failed: ${error.message}`, true);
    return false;
  }
}

async function openTestData(file) {
  if (!file) return;
  try {
    if (!file.name.toLowerCase().endsWith('.xlsx')) throw new Error('Choose a TensioPilot Excel workbook (.xlsx).');
    const response = await fetch('/api/open-data.xlsx', {
      method:'POST',
      headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','X-CTS-Token':token},
      body:await file.arrayBuffer(),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.message || `Could not read workbook (${response.status})`);
    const curves = Array.isArray(result.curves) ? result.curves : [];
    if (!curves.length) throw new Error('The workbook has no readable TensioPilot test curves.');
    loadedDataCurve = {key:file.name, lotId:file.name.replace(/\.[^.]+$/, ''), curves, points:curves[0].points};
    persistCompletedCalibrationCurves();
    renderCharts(state || {history:[], config:config || {}});
    const pointCount = curves.reduce((total, curve) => total + curve.points.length, 0);
    notice(`Opened ${file.name} · ${curves.length} curve${curves.length === 1 ? '' : 's'} · ${pointCount.toLocaleString()} readings`);
  } catch (error) {
    notice(`Could not open test data: ${error.message}`, true);
  }
}

async function saveTestData() {
  try {
    if (!config) { notice('Test setup is still loading. Try saving again in a moment.', true); return; }
    const reportTemplate = $('report-rows')?.rows?.length ? collectReportRows() : reportRowsFromConfig();
    const savedConfig = await post('/api/config', {...(config || {}), report_template:reportTemplate}, true);
    if (!savedConfig.ok) { notice('Could not save the revised environment and condition data.', true); return; }
    config = {...(config || {}), report_template:reportTemplate};
    const saved = await downloadExcelReport({preventDefault(){}, currentTarget:$('main-download-excel-btn')});
    if (saved) {
      notice('Test data saved successfully as an Excel workbook');
    }
  } catch (error) {
    notice(`Could not save test data: ${error.message}`, true);
  }
}

async function saveTestMethod() {
  if (!config) { notice('Test setup is still loading. Try again in a moment.', true); return; }
  const settings = Object.fromEntries(['specimen_lot_id','lot_quantity','out_diameter_mm']
    .filter(key => config[key] !== undefined).map(key => [key, config[key]]));
  const programs = calibrationRows.slice(0, 50).map((row, index) => ({
    id:index + 1,
    target:String(row.target ?? ''),
    speed:String(row.speed ?? '10'),
    direction:row.direction === 'backward' ? 'backward' : 'forward',
    hold:String(row.hold ?? '0'),
  }));
  try {
    const response = await fetch('/api/test-method.xlsx', {
      method:'POST',
      headers:{'Content-Type':'application/json','X-CTS-Token':token},
      body:JSON.stringify({settings, programs}),
    });
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || !contentType.includes('spreadsheetml')) {
      let message = `Test Method save failed (${response.status})`;
      try { const result = await response.json(); if (result.message) message = result.message; } catch (_) { /* keep status */ }
      throw new Error(message);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const download = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    download.href = url;
    download.download = `tensiopilot_test_method_${stamp}.xlsx`;
    document.body.append(download); download.click(); download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notice('Test Method saved as an Excel workbook');
  } catch (error) {
    notice(`Could not save Test Method: ${error.message}`, true);
  }
}

async function openTestMethod(file) {
  if (!file) return;
  if (!config) { notice('Test setup is still loading. Try opening the method again in a moment.', true); return; }
  if (activeCalibrationRun || calibrationLotFlow) {
    notice('Stop the active calibration before opening a Test Method', true);
    return;
  }
  try {
    if (!file.name.toLowerCase().endsWith('.xlsx')) throw new Error('Choose a TensioPilot Test Method Excel workbook (.xlsx).');
    const response = await fetch('/api/open-method.xlsx', {
      method:'POST',
      headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','X-CTS-Token':token},
      body:await file.arrayBuffer(),
    });
    const method = await response.json();
    if (!response.ok || !method.ok) throw new Error(method.message || `Workbook read failed (${response.status})`);
    if (method.format !== 'tensiopilot-test-method-v1' || !method.settings || typeof method.settings !== 'object') {
      throw new Error('Choose a TensioPilot Test Method Excel workbook.');
    }
    const configKeys = ['specimen_lot_id','lot_quantity','out_diameter_mm'];
    const settings = Object.fromEntries(configKeys.filter(key => method.settings[key] !== undefined).map(key => [key, method.settings[key]]));
    const updatedConfig = {...config, ...settings};
    const saved = await post('/api/config', updatedConfig, true);
    if (!saved.ok) throw new Error('The method settings were rejected. Check the file values and try again.');
    config = updatedConfig;
    const programs = Array.isArray(method.programs) ? method.programs.slice(0, 50) : [];
    calibrationRows = programs.length
      ? programs.map((program, index) => newCalibrationRow({
          id:index + 1,
          target:String(program.target ?? ''),
          speed:String(program.speed ?? '10'),
          direction:program.direction === 'backward' ? 'backward' : 'forward',
          hold:String(program.hold ?? '0'),
        }))
      : [newCalibrationRow()];
    saveCalibrationRows();
    renderCalibrationRows();
    renderCalibrationResults();
    updateCalibrationUi();
    renderLotRows(config, state?.values);
    notice(`Opened Test Method · ${file.name}`);
  } catch (error) {
    notice(`Could not open Test Method: ${error.message}`, true);
  }
}

function fmt(value, digits = 4) {
  return Number.isFinite(value) ? value.toFixed(digits) : '\u2014';
}

let speedDirty = false;
let speedWriting = false;
let jogCommandPending = false;
async function applySpeed() {
  const speed = Number($('jog-speed').value);
  if (!Number.isFinite(speed) || speed <= 0) { notice('Enter a positive jog speed', true); return false; }
  if (speedWriting) return false;
  speedWriting = true;
  const input = $('jog-speed');
  input.classList.add('pending-write');
  $('speed-status').textContent = 'Applying speed…';
  try {
    const result = await post('/api/command', {name:'set_speed', speed});
    if (result.ok) {
      jogSpeed = result.speed;
      if (Number(input.value) === speed) {
        speedDirty = false;
        input.value = result.speed;
        input.classList.remove('pending-write');
        $('speed-status').textContent = `Applied: ${result.speed} mm/sec`;
        return true;
      }
    } else {
      speedDirty = true;
      $('speed-status').textContent = 'Write failed — press OK to retry';
    }
    return false;
  } finally { speedWriting = false; }
}

async function jog(direction) {
  if (jogCommandPending) return;
  if (speedWriting) { notice('Wait for the jog speed write to finish', true); return; }
  const enteredSpeed = Number($('jog-speed').value);
  if (!Number.isFinite(enteredSpeed) || enteredSpeed <= 0) { notice('Apply a valid speed first', true); return; }
  if (speedDirty || enteredSpeed !== jogSpeed) {
    const applied = await applySpeed();
    if (!applied) return;
  }
  if (!Number.isFinite(jogSpeed) || jogSpeed <= 0) { notice('Apply a valid speed first', true); return; }
  jogCommandPending = true;
  try {
    await post('/api/command', {name: direction, channel: jogChannel, speed: jogSpeed});
  } finally {
    jogCommandPending = false;
  }
}

async function donutJog(direction, channel = jogChannel, shouldCancel = () => false) {
  const speed = Number($('donut-jog-speed').value);
  if (!Number.isFinite(speed) || speed <= 0) { notice('Enter a positive Donut jog speed', true); return {ok:false, message:'Invalid Donut jog speed'}; }
  const speedResult = await post('/api/command', {name:'set_speed', speed});
  if (shouldCancel()) return {ok:false, message:'Jog cancelled'};
  if (!speedResult.ok) {
    // Some PLC command maps accept speed with the jog request itself and do
    // not expose a separate set_speed operation.
    return post('/api/command', {name:direction, channel, speed});
  }
  return post('/api/command', {name:direction, channel, speed:speedResult.speed});
}

let tarePending = false;
const displayTares = {};
async function tareChannel(channel) {
  if (tarePending) return;
  const resolvedChannel = channel === 'STRAIN' ? ((config && config.strain_channel) || 'DISP') : channel;
  if (!state?.connected || (resolvedChannel !== 'LOAD1' && !state?.measurements_connected)) {
    notice(resolvedChannel === 'LOAD1' ? 'Connect the PLC before taring load.' : 'Connect both the PLC and measurement controller before taring.', true);
    return;
  }
  if (!['DISP', 'BEXT', 'LOAD1', 'EXT1', 'EXT2'].includes(resolvedChannel)) {
    notice('Select a valid tare channel.', true);
    return;
  }
  $('tare-channel').value = channel;
  tarePending = true;
  if (state) render(state);
  const before = state?.values?.[resolvedChannel];
  try {
    const result = await post('/api/command', {name:'tare', channel:resolvedChannel});
    if (result.ok && Number.isFinite(before)) displayTares[resolvedChannel] = before;
  }
  finally { tarePending = false; if (state) render(state); }
}

function newCalibrationRow(values = {}) {
  const {id:storedId, ...fields} = values;
  const id = Number.isInteger(storedId) ? storedId : calibrationRowId + 1;
  calibrationRowId = Math.max(calibrationRowId, id);
  return {target:'', speed:'10', direction:'forward', hold:'0', elapsed:null, actualLoad:null, result:'', results:[], ...fields, id, editing:false, editBackup:null};
}

function saveCalibrationRows() {
  try { localStorage.setItem('cts-calibration-rows', JSON.stringify(calibrationRows)); } catch (_) { /* storage optional */ }
}

function loadCalibrationRows() {
  try {
    const saved = JSON.parse(localStorage.getItem('cts-calibration-rows') || 'null');
    if (Array.isArray(saved) && saved.length) {
      calibrationRows = saved.slice(0, 50).map(row => newCalibrationRow({
        id:Number.isInteger(row.id) ? row.id : undefined,
        target:typeof row.target === 'string' ? row.target : '',
        speed:typeof row.speed === 'string' ? row.speed : '10',
        direction:row.direction === 'backward' ? 'backward' : 'forward',
        hold:typeof row.hold === 'string' ? row.hold : '0',
        elapsed:Number.isFinite(row.elapsed) ? row.elapsed : null,
        actualLoad:Number.isFinite(row.actualLoad) ? row.actualLoad : null,
        result:typeof row.result === 'string' ? row.result : '',
        results:Array.isArray(row.results) ? row.results.filter(item => item && Number.isFinite(item.lotIndex) && Number.isFinite(item.target)) : [],
      }));
      calibrationRowId = Math.max(calibrationRowId, ...calibrationRows.map(row => row.id));
    }
  } catch (_) { /* use a blank row */ }
  if (!calibrationRows.length) calibrationRows = [newCalibrationRow()];
  renderCalibrationRows();
  renderCalibrationResults();
}

function renderCalibrationResults() {
  const body = $('calibration-results');
  if (!body) return;
  body.replaceChildren();
  const allResults = calibrationRows.flatMap((row, rowIndex) => (row.results || []).map((result, resultIndex) => ({row, rowIndex, result, resultIndex})))
    .sort((a, b) => String(a.result.timestamp || '').localeCompare(String(b.result.timestamp || '')));
  allResults.forEach(({row, rowIndex, result, resultIndex}) => {
    const tr = document.createElement('tr');
    const lotLabel = result.lotIndex ? (result.lotQuantity ? `${result.lotIndex}/${result.lotQuantity}` : String(result.lotIndex)) : 'Manual';
    for (const value of [String(rowIndex + 1), lotLabel, `${result.target} ${config?.load_unit || 'N'}`, Number.isFinite(result.elapsed) ? result.elapsed.toFixed(2) : '—', Number.isFinite(result.actualLoad) ? `${result.actualLoad.toFixed(3)} ${config?.load_unit || 'N'}` : '—', result.status || '—']) {
      const td = document.createElement('td'); td.textContent = value; tr.append(td);
    }
    const actionCell = document.createElement('td');
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'secondary remove'; remove.textContent = 'Delete'; remove.dataset.calResultDelete = 'true';
    remove.addEventListener('click', () => {
      row.results = (row.results || []).filter(item => item !== result);
      saveCalibrationRows();
      renderCalibrationResults();
    });
    actionCell.append(remove); tr.append(actionCell);
    body.append(tr);
  });
}

function renderCalibrationRows() {
  const body = $('calibration-rows');
  if (!body) return;
  body.replaceChildren();
  for (const [rowIndex, row] of calibrationRows.entries()) {
    const tr = document.createElement('tr');
    const programCell = document.createElement('td'); programCell.className = 'calibration-program-cell';
    const programNumber = document.createElement('span'); programNumber.className = 'calibration-program-number'; programNumber.textContent = String(rowIndex + 1).padStart(2, '0');
    programCell.append(programNumber);
    const targetCell = document.createElement('td');
    const target = document.createElement('input');
    target.type = 'number'; target.step = 'any'; target.value = row.target; target.dataset.calField = 'target'; target.dataset.calRow = row.id; target.setAttribute('aria-label', 'Target load');
    targetCell.append(target);
    const timeCell = document.createElement('td');
    const time = document.createElement('output'); time.id = `cal-time-${row.id}`; time.textContent = Number.isFinite(row.elapsed) ? row.elapsed.toFixed(2) : '—';
    timeCell.append(time);
    const actualCell = document.createElement('td');
    const actual = document.createElement('output'); actual.id = `cal-load-${row.id}`; actual.textContent = Number.isFinite(row.actualLoad) ? row.actualLoad.toFixed(3) : '—';
    actualCell.append(actual);
    const speedCell = document.createElement('td');
    const speed = document.createElement('input'); speed.type = 'number'; speed.min = '0.001'; speed.step = 'any'; speed.value = row.speed; speed.dataset.calField = 'speed'; speed.dataset.calRow = row.id; speed.setAttribute('aria-label', 'Jog speed in millimetres per second');
    speedCell.append(speed);
    const directionCell = document.createElement('td');
    const direction = document.createElement('select'); direction.dataset.calField = 'direction'; direction.dataset.calRow = row.id; direction.setAttribute('aria-label', 'Motion direction');
    for (const [value, label] of [['forward', 'Forward'], ['backward', 'Backward']]) { const option = document.createElement('option'); option.value = value; option.textContent = label; direction.append(option); }
    direction.value = row.direction; directionCell.append(direction);
    const holdCell = document.createElement('td');
    const hold = document.createElement('input'); hold.type = 'number'; hold.min = '0'; hold.step = 'any'; hold.value = row.hold; hold.dataset.calField = 'hold'; hold.dataset.calRow = row.id; hold.setAttribute('aria-label', 'Holding time in seconds');
    holdCell.append(hold);
    const editCell = document.createElement('td');
    const actionButton = (action, label, className = 'secondary') => {
      const button = document.createElement('button'); button.type = 'button'; button.className = className; button.textContent = label; button.dataset.calAction = action; button.dataset.calRow = row.id; button.disabled = !!activeCalibrationRun; return button;
    };
    if (row.editing) editCell.append(actionButton('save', 'Save', 'primary'), actionButton('cancel', 'Cancel'));
    else editCell.append(actionButton('edit', 'Edit'), actionButton('delete', 'Delete', 'secondary remove'));
    const resultCell = document.createElement('td'); resultCell.id = `cal-result-${row.id}`; resultCell.textContent = row.result || '—';
    tr.append(programCell, targetCell, timeCell, actualCell, speedCell, directionCell, holdCell, editCell, resultCell);
    body.append(tr);
  }
  updateCalibrationUi();
}

function currentCalibrationLoad() {
  if (!state || !config || !state.values) return null;
  const value = metrics(state.values, config).loadShown;
  return Number.isFinite(value) ? value : null;
}

function currentCalibrationSingleLoadN() {
  if (!state || !config || !state.values) return null;
  const value = metrics(state.values, config).single;
  if (!Number.isFinite(value)) return null;
  return config.load_unit === 'kN' ? value * 1000 : value;
}

function completedLotProgramLoads(lotIndex, cfg) {
  const lotId = String(cfg.specimen_lot_id || '').trim() || 'Unassigned';
  const quantity = Math.max(1, Number(cfg.cable_quantity) || 1);
  const loads = [];
  for (const [programIndex, row] of calibrationRows.entries()) {
    const matches = (row.results || []).filter(result => result.lotIndex === lotIndex && result.lotId === lotId);
    const result = matches[matches.length - 1];
    if (!result || result.status !== 'Target reached') return null;
    let singleLoadN = result.singleLoadN;
    if (!Number.isFinite(singleLoadN) && Number.isFinite(result.actualLoad)) {
      const totalLoadN = cfg.load_unit === 'kN' ? result.actualLoad * 1000 : result.actualLoad;
      singleLoadN = totalLoadN / quantity;
    }
    if (!Number.isFinite(singleLoadN)) return null;
    loads.push({programNumber:programIndex + 1, singleLoadN});
  }
  return loads.length ? loads : null;
}

function clearCurrentLotResults() {
  if (activeCalibrationRun || calibrationLotFlow) {
    notice('Stop the active LOT calibration before clearing its results', true);
    return;
  }
  const lotId = String(config?.specimen_lot_id || '').trim() || 'Unassigned';
  const resultCount = calibrationRows.reduce((count, row) => count + (row.results || []).filter(result => result.lotIndex > 0 && result.lotId === lotId).length, 0);
  if (!resultCount) {
    notice(`No saved LOT calibration results for ${lotId}`);
    return;
  }
  if (!window.confirm(`Clear ${resultCount} saved program result${resultCount === 1 ? '' : 's'} for LOT ID ${lotId}? The next calibration run will start at LOT 1.`)) return;

  for (const row of calibrationRows) {
    const previousLength = (row.results || []).length;
    row.results = (row.results || []).filter(result => !(result.lotIndex > 0 && result.lotId === lotId));
    if (row.results.length !== previousLength) {
      const latest = row.results[row.results.length - 1];
      row.elapsed = Number.isFinite(latest?.elapsed) ? latest.elapsed : null;
      row.actualLoad = Number.isFinite(latest?.actualLoad) ? latest.actualLoad : null;
      row.result = latest?.status || '';
    }
  }
  for (let i = completedCalibrationCurves.length - 1; i >= 0; i -= 1) {
    const curve = completedCalibrationCurves[i];
    if (curve.lotIndex > 0 && curve.lotId === lotId) completedCalibrationCurves.splice(i, 1);
  }
  persistCompletedCalibrationCurves();
  saveCalibrationRows();
  renderCalibrationRows();
  renderCalibrationResults();
  if (state) renderCharts(state);
  if (config) renderLotRows(config, state?.values);
  notice(`Cleared saved calibration results for LOT ID ${lotId}`);
}

function updateCalibrationUi() {
  const running = !!activeCalibrationRun;
  const unit = config?.load_unit || 'N';
  $('calibration-target-heading').textContent = `Target load (${unit})`;
  $('calibration-load-heading').textContent = `Reached load (${unit})`;
  $('calibration-lot-start-btn').querySelector('span').textContent = 'Run LOT Calibration';
  $('calibration-lot-start-btn').disabled = running || !!calibrationLotFlow;
  const calibrationActive = running || !!calibrationLotFlow;
  $('calibration-lot-stop-btn').hidden = !calibrationActive;
  $('calibration-lot-stop-btn').disabled = !calibrationActive;
  $('clear-lot-results-btn').disabled = calibrationActive;
  $('calibration-add-row-btn').disabled = running || calibrationRows.length >= 50;
  $('calibration-save-btn').disabled = running;
  document.querySelectorAll('[data-cal-field]').forEach(input => { input.disabled = running; });
  document.querySelectorAll('[data-cal-action]').forEach(button => { button.disabled = running; });
  if (running) {
    const row = calibrationRows.find(item => item.id === activeCalibrationRun.rowId);
    const elapsedEnd = activeCalibrationRun.reachedAt || Date.now();
    const elapsed = activeCalibrationRun.startedAt ? Math.max(0, (elapsedEnd - activeCalibrationRun.startedAt) / 1000) : 0;
    const time = $(`cal-time-${activeCalibrationRun.rowId}`);
    if (time) time.textContent = elapsed.toFixed(2);
    $('calibration-status').textContent = activeCalibrationRun.phase === 'starting'
      ? `Starting ${activeCalibrationRun.direction} at ${activeCalibrationRun.speed} mm/s…`
      : activeCalibrationRun.phase === 'holding'
        ? `Holding target · ${Math.max(0, (activeCalibrationRun.holdUntil - Date.now()) / 1000).toFixed(1)} s remaining`
        : `Running ${activeCalibrationRun.direction} at ${(activeCalibrationRun.currentSpeed ?? activeCalibrationRun.speed).toFixed(3)} mm/s · load ${currentCalibrationLoad()?.toFixed(3) ?? '—'} ${config?.load_unit || 'N'} · target ${row?.target} ${config?.load_unit || 'N'}`;
  }
}

function startCalibrationLotFlow() {
  if (activeCalibrationRun || calibrationLotFlow) return;
  if (!state?.connected) { notice('Connect the PLC first', true); return; }
  if (!calibrationRows.length) { notice('Add at least one calibration program', true); return; }
  const invalid = calibrationRows.findIndex(row => !Number.isFinite(Number(row.target)) || !Number.isFinite(Number(row.speed)) || Number(row.speed) <= 0 || !Number.isFinite(Number(row.hold)) || Number(row.hold) < 0);
  if (invalid >= 0) { notice(`Program ${invalid + 1} needs a target, positive speed, and valid hold time`, true); return; }
  const lotIndex = nextCalibrationLotNumber();
  const lotId = String(config?.specimen_lot_id || '').trim() || 'Unassigned';
  calibrationLotFlow = {rowIndex:0, lotIndex, lotId};
  activeLotCurve = {lotIndex, lotId, samples:[]};
  setFlowCalibrationStatus();
  updateCalibrationUi();
  runNextCalibrationProgram();
}

function nextCalibrationLotNumber() {
  const lotId = String(config?.specimen_lot_id || '').trim() || 'Unassigned';
  const resultsForLotId = calibrationRows.flatMap(row => (row.results || []).filter(result => result.lotId === lotId));
  const savedLotNumbers = resultsForLotId.map(result => result.lotIndex || 0);
  const lastSavedLot = Math.max(0, ...savedLotNumbers);
  for (let lotIndex = 1; lotIndex <= lastSavedLot + 1; lotIndex += 1) {
    const allProgramsComplete = calibrationRows.length > 0 && calibrationRows.every(row =>
      (row.results || []).some(result => result.lotId === lotId && result.lotIndex === lotIndex && result.status === 'Target reached')
    );
    if (!allProgramsComplete) return lotIndex;
  }
  return lastSavedLot + 1;
}

function setFlowCalibrationStatus() {
  if (!calibrationLotFlow) return;
  $('calibration-status').textContent = `Calibration LOT flow · Program ${calibrationLotFlow.rowIndex + 1}/${calibrationRows.length} · ${calibrationLotFlow.lotId} · LOT ${calibrationLotFlow.lotIndex}`;
}

function runNextCalibrationProgram() {
  if (!calibrationLotFlow || activeCalibrationRun) return;
  setFlowCalibrationStatus();
  const row = calibrationRows[calibrationLotFlow.rowIndex];
  startCalibrationRun(row.id, {
    managed:true,
    lotIndex:calibrationLotFlow.lotIndex,
    lotId:calibrationLotFlow.lotId,
  }).then(started => {
    if (!started && calibrationLotFlow) stopCalibrationLotFlow('LOT calibration stopped: program could not start');
  });
}

function stopCalibrationLotFlow(message) {
  calibrationLotFlow = null;
  if (message) $('calibration-status').textContent = message;
  updateCalibrationUi();
}

async function stopCalibrationFromToolbar() {
  const wasLotFlow = !!calibrationLotFlow;
  calibrationLotFlow = null;
  if (activeCalibrationRun) {
    await finishCalibrationRun(wasLotFlow ? 'LOT calibration stopped manually' : 'Calibration stopped manually');
    return;
  }
  const result = await post('/api/command', {name:'halt', channel:jogChannel});
  $('calibration-status').textContent = result.ok
    ? 'LOT calibration stopped manually'
    : `Stop failed: ${result.message || 'controller did not confirm halt'}`;
  updateCalibrationUi();
}

async function startCalibrationRun(rowId, options = {}) {
  if (activeCalibrationRun) return;
  const row = calibrationRows.find(item => item.id === Number(rowId));
  const target = Number(row?.target), speed = Number(row?.speed), hold = Number(row?.hold), startLoad = currentCalibrationLoad();
  if (!row || !Number.isFinite(target) || !Number.isFinite(speed) || speed <= 0 || !Number.isFinite(hold) || hold < 0) { notice('Enter a target load, positive speed, and valid holding time', true); return; }
  if (!state?.connected) { notice('Connect the PLC first', true); return; }
  if (!Number.isFinite(startLoad)) { notice('A live load reading is required to start', true); return; }
  const run = {rowId:row.id, target, speed, currentSpeed:speed, speedMultiplier:1, speedChangePending:false, hold, direction:row.direction, startLoad, startedAt:null, phase:'starting', cancelled:false, managed:!!options.managed, lotIndex:options.lotIndex || null, lotId:options.lotId || config?.specimen_lot_id || 'Unassigned', lotQuantity:options.lotQuantity || null};
  activeCalibrationRun = run;
  activeCalibrationCurve = {rowId:row.id, programNumber:calibrationRows.findIndex(item => item.id === row.id) + 1, lotIndex:run.lotIndex, lotId:run.lotId, samples:[]};
  updateCalibrationUi();
  if (Math.abs(target - startLoad) < 1e-9) { beginCalibrationHold(run); return true; }
  const motionName = run.direction === 'forward' ? 'jog_up' : 'jog_down';
  $('donut-jog-speed').value = String(speed);
  const motionResult = await donutJog(motionName, jogChannel, () => activeCalibrationRun !== run || run.cancelled);
  if (activeCalibrationRun !== run || run.cancelled) return false;
  if (!motionResult.ok) { activeCalibrationRun = null; activeCalibrationCurve = null; $('calibration-status').textContent = `Could not start motion: ${motionResult.message}`; if (state) renderCharts(state); updateCalibrationUi(); return false; }
  run.startedAt = Date.now();
  run.phase = 'running';
  const time = $(`cal-time-${row.id}`); if (time) time.textContent = '0.00';
  row.result = 'Running'; saveCalibrationRows();
  const resultCell = $(`cal-result-${row.id}`); if (resultCell) resultCell.textContent = row.result;
  updateCalibrationUi();
  return true;
}

async function beginCalibrationHold(run) {
  if (activeCalibrationRun !== run || run.cancelled) return;
  run.phase = 'holding';
  run.reachedAt = Date.now();
  run.holdUntil = run.reachedAt + run.hold * 1000;
  const stopResult = await post('/api/command', {name:'halt', channel:jogChannel});
  if (activeCalibrationRun !== run || run.cancelled) return;
  if (!stopResult.ok) { await finishCalibrationRun(`Target reached, but stop failed: ${stopResult.message}`); return; }
  const row = calibrationRows.find(item => item.id === run.rowId);
  if (row) {
    row.elapsed = run.startedAt ? Math.max(0, (run.reachedAt - run.startedAt) / 1000) : 0;
    row.actualLoad = currentCalibrationLoad();
    row.result = run.hold > 0 ? 'Holding' : 'Target reached';
    saveCalibrationRows();
    const time = $(`cal-time-${row.id}`); if (time) time.textContent = row.elapsed.toFixed(2);
    const load = $(`cal-load-${row.id}`); if (load && row.actualLoad !== null) load.textContent = row.actualLoad.toFixed(3);
    const result = $(`cal-result-${row.id}`); if (result) result.textContent = row.result;
  }
  if (run.hold <= 0) await finishCalibrationRun('Target reached', {completed:true});
  else { $('calibration-status').textContent = `Holding target for ${run.hold} s.`; updateCalibrationUi(); }
}

async function finishCalibrationRun(result, {completed = false} = {}) {
  const run = activeCalibrationRun;
  if (!run || run.phase === 'stopping') return;
  run.phase = 'stopping'; run.cancelled = true;
  updateCalibrationUi();
  let stopResult;
  try {
    stopResult = await post('/api/command', {name:'halt', channel:jogChannel});
  } catch (error) {
    stopResult = {ok:false, message:error.message || 'request failed'};
  }
  const row = calibrationRows.find(item => item.id === run.rowId);
  const actualLoad = currentCalibrationLoad();
  const singleLoadN = currentCalibrationSingleLoadN();
  const elapsed = run.startedAt ? Math.max(0, ((run.reachedAt || Date.now()) - run.startedAt) / 1000) : null;
  if (row) {
    if (elapsed !== null) row.elapsed = elapsed;
    if (actualLoad !== null) row.actualLoad = actualLoad;
    row.result = completed && stopResult.ok ? 'Target reached' : result;
    row.results = Array.isArray(row.results) ? row.results : [];
    row.results.push({lotIndex:run.lotIndex || 0, lotId:run.lotId, lotQuantity:run.lotQuantity || 0, target:run.target, elapsed, actualLoad, singleLoadN, status:row.result, timestamp:new Date().toISOString()});
    saveCalibrationRows();
    const time = $(`cal-time-${row.id}`); if (time && row.elapsed !== null) time.textContent = row.elapsed.toFixed(2);
    const load = $(`cal-load-${row.id}`); if (load && row.actualLoad !== null) load.textContent = row.actualLoad.toFixed(3);
    const cell = $(`cal-result-${row.id}`); if (cell) cell.textContent = row.result;
  }
  if (completed && stopResult.ok && !run.managed && activeCalibrationCurve?.samples.length) {
    completedCalibrationCurves.push({...activeCalibrationCurve, samples:[...activeCalibrationCurve.samples]});
    if (completedCalibrationCurves.length > 50) completedCalibrationCurves.shift();
    persistCompletedCalibrationCurves();
  }
  activeCalibrationCurve = null;
  renderCalibrationResults();
  if (config) renderLotRows(config, state?.values);
  activeCalibrationRun = null;
  if (state) renderCharts(state);
  $('calibration-status').textContent = completed
    ? stopResult.ok ? 'Target reached; load and elapsed time saved.' : `Target reached, but stop command failed: ${stopResult.message}`
    : stopResult.ok ? result : `${result}; stop command failed: ${stopResult.message}`;
  if (!stopResult.ok) notice(`Calibration stop failed: ${stopResult.message}`, true);
  updateCalibrationUi();
  if (run.managed && calibrationLotFlow) {
    if (completed && stopResult.ok) {
      calibrationLotFlow.rowIndex += 1;
      if (calibrationLotFlow.rowIndex >= calibrationRows.length) {
        const completedLot = calibrationLotFlow.lotIndex;
        if (completed && stopResult.ok && activeLotCurve?.samples.length) {
          completedCalibrationCurves.push({...activeLotCurve, samples:[...activeLotCurve.samples]});
          if (completedCalibrationCurves.length > 50) completedCalibrationCurves.shift();
          persistCompletedCalibrationCurves();
        }
        activeLotCurve = null;
        calibrationLotFlow = null;
        $('calibration-status').textContent = `LOT ${completedLot} complete · click Run LOT to run the whole program again`;
        updateCalibrationUi();
        if (state) renderCharts(state);
        notice(`LOT ${completedLot} calibration complete`);
        return;
      }
      runNextCalibrationProgram();
    } else {
      stopCalibrationLotFlow(`LOT calibration stopped · ${result}`);
    }
  }
}

function tickCalibration() {
  const run = activeCalibrationRun;
  if (!run || !['running', 'holding'].includes(run.phase)) { updateCalibrationUi(); return; }
  if (!state?.connected) { finishCalibrationRun('Run interrupted: PLC disconnected'); return; }
  if (run.phase === 'holding') {
    if (Date.now() >= run.holdUntil) finishCalibrationRun('Target reached', {completed:true});
    else updateCalibrationUi();
    return;
  }
  const load = currentCalibrationLoad();
  if (!Number.isFinite(load)) return;
  const reached = run.target >= run.startLoad ? load >= run.target : load <= run.target;
  if (reached) { beginCalibrationHold(run); return; }
  const loadSpan = run.target - run.startLoad;
  const progress = loadSpan === 0 ? 1 : (load - run.startLoad) / loadSpan;
  const requestedMultiplier = progress >= 0.9 ? 0.10 : progress >= 0.8 ? 0.25 : 1;
  if (requestedMultiplier < run.speedMultiplier && !run.speedChangePending) {
    reduceCalibrationSpeed(run, requestedMultiplier);
  }
  updateCalibrationUi();
}

async function reduceCalibrationSpeed(run, multiplier) {
  if (activeCalibrationRun !== run || run.speedChangePending || multiplier >= run.speedMultiplier) return;
  run.speedChangePending = true;
  updateCalibrationUi();
  const reducedSpeed = run.speed * multiplier;
  const result = await post('/api/command', {name:'set_speed', speed:reducedSpeed});
  if (activeCalibrationRun !== run || run.cancelled) return;
  run.speedChangePending = false;
  if (!result.ok) {
    await finishCalibrationRun(`Speed reduction to ${Math.round(multiplier * 100)}% failed: ${result.message || 'Modbus write failed'}`);
    return;
  }
  run.speedMultiplier = multiplier;
  run.currentSpeed = result.speed || reducedSpeed;
  updateCalibrationUi();
}

function seqChannel(key) {
  if (key === 'displacement') return 'DISP';
  if (key === 'long_extension') return 'BEXT';
  if (key === 'extension') return 'EXT1';
  if (key === 'load') return (config && config.load_channel) || 'LOAD1';
  if (key === 'strain') return (config && config.strain_channel) || 'DISP';
  return 'DISP';
}

function seqAim(key) {
  const v = state && state.values;
  if (!v) return null;
  if (key === 'displacement') return v.DISP;
  if (key === 'long_extension') return v.BEXT;
  if (key === 'extension') return v.EXT1;
  if (key === 'load') {
    const raw = v.LOAD1;
    return Number.isFinite(raw) ? raw * 1000 : null;
  }
  if (key === 'strain') {
    const raw = v[(config && config.strain_channel) || 'DISP'];
    const gauge = (config && config.gauge_length_mm) || 1;
    return Number.isFinite(raw) ? raw / gauge * 100 : null;
  }
  return null;
}

function seqTarget(stage) {
  const target = Number(stage.target_n);
  if (stage.aim_channel !== 'load') return target;
  const sign = stage.direction === 'back' ? -1 : 1;
  return (sequence?.loadBaseline || 0) + sign * target * ((config && config.cable_quantity) || 1);
}

function loadTargetTolerance(target) {
  return Math.max(1, Math.abs(target) * 0.01);
}

function beginLoadCorrection(target, current) {
  const sequenceRef = sequence;
  if (!sequenceRef || sequenceRef.commandPending) return;
  const stage = sequenceRef.stages[sequenceRef.index];
  const movingLoadUp = current < target;
  const selectedFront = stage.direction !== 'back';
  const movingAlongSelected = movingLoadUp === selectedFront;
  const jogCommand = movingAlongSelected
    ? (selectedFront ? 'jog_up' : 'jog_down')
    : (selectedFront ? 'jog_down' : 'jog_up');
  sequenceRef.commandPending = true;
  $('donut-jog-speed').value = String(stage.speed_n_s);
  donutJog(jogCommand, seqChannel('load')).then(result => {
    if (!sequence || sequence !== sequenceRef || !sequence.running) return;
    sequence.commandPending = false;
    if (!result?.ok) finishSequence(`Load jog failed: ${result?.message || 'command failed'}`, 'error');
  });
}

function setFlowStatus(text, kind = '') {
  const el = $('flow-status');
  el.textContent = text;
  el.className = 'flow-status' + (kind ? ' ' + kind : '');
}

function highlightStage(index) {
  [...$('stages-body').rows].forEach((row, i) => {
    row.classList.toggle('stage-active', !!sequence && sequence.running && i === index);
  });
}

function updateFlowButtons() {
  const running = !!sequence && sequence.running;
  $('flow-start-btn').disabled = running || !state || !state.measurements_connected;
  $('flow-stop-btn').disabled = !running;
  $('flow-start-btn').classList.toggle('active', running);
}

function advanceStage() {
  sequence.phase = 'start';
  sequence.channel = null;
  sequence.direction = null;
  sequence.holdUntil = 0;
  sequence.holdAccumulated = 0;
  sequence.lastHoldTick = 0;
  sequence.commandSent = false;
  sequence.commandPending = false;

  // Complete the current stage for every LOT item before advancing to the
  // next stage (stage-major order).
  sequence.lotIndex += 1;
  if (sequence.lotIndex >= sequence.lotQuantity) {
    sequence.lotIndex = 0;
    sequence.index += 1;
    if (sequence.index >= sequence.stages.length) {
      finishSequence(`Sequence complete · ${sequence.stages.length} stages × ${sequence.lotQuantity} LOT items`, 'done');
      return;
    }
  }
  sequence.loadBaseline = seqAim('load') ?? 0;
  sequence.peakLoad = sequence.loadBaseline;
  setFlowStatus(`LOT ${sequence.lotIndex + 1}/${sequence.lotQuantity} · stage ${sequence.index + 1}/${sequence.stages.length}`, 'running');
  highlightStage(sequence.index);
}

function finishSequence(message, kind) {
  if (!sequence) return;
  sequence.running = false;
  highlightStage(-1);
  updateFlowButtons();
  setFlowStatus(message, kind);
  notice(message);
  sequence = null;
}

function stopSequence() {
  if (!sequence || !sequence.running) return;
  const channel = sequence.channel;
  sequence.running = false;
  post('/api/command', channel ? {name:'controller_halt', channel} : {name:'controller_halt', channel:'DISP'});
  highlightStage(-1);
  updateFlowButtons();
  setFlowStatus('Idle', '');
  notice('Sequence stopped');
  sequence = null;
}

function startSequence() {
  if (sequence && sequence.running) return;
  if (!state || !state.measurements_connected) { notice('Bring the measurement controller Online first', true); return; }
  if (state.measurement_servo !== true) { notice('Power UP the servo before starting automatic stages', true); return; }
  const stages = (config && Array.isArray(config.stages)) ? config.stages.filter(stage => stage.type !== 'enter_test') : [];
  if (!stages.length) { notice('No control stages saved in Controls', true); return; }
  if (stages.some(stage => stage.control_channel === 'time')) {
    setFlowStatus('Time control is saved but its PLC program mapping is pending', 'error');
    notice('Time control can be configured, but cannot run until its PLC program is provided', true);
    return;
  }
  const loadBaseline = seqAim('load');
  if (!Number.isFinite(loadBaseline)) { notice('A live main-page load reading is required to start the LOT sequence', true); return; }
  // Generic Modbus jog bits do not encode a stage's control channel, speed,
  // target, or arrival behavior. Do not run a saved recipe through them.
  if (!automaticMotionReady) {
    setFlowStatus('Automatic stages unavailable: controller command mapping needed', 'error');
    notice('Saved stages cannot run until the controller Move3 units and channel mapping are verified', true);
    return;
  }
  if (state.measurement_servo === false) notice('Servo is OFF - power it up before starting', true);
  const lotQuantity = Math.max(1, Math.floor(Number(config.lot_quantity) || 1));
  sequence = {running:true, index:0, lotIndex:0, lotQuantity, phase:'start', stages, channel:null, direction:null, holdUntil:0, holdAccumulated:0, lastHoldTick:0, loadBaseline, peakLoad:loadBaseline, commandSent:false, commandPending:false};
  setFlowStatus(`${config.test_space || 'Front'} · LOT 1/${lotQuantity} · stage 1/${stages.length}`, 'running');
  updateFlowButtons();
  highlightStage(0);
  notice('Sequence started');
}

function tickSequence() {
  if (!sequence || !sequence.running || !state) return;
  if (!state.measurements_connected) { finishSequence('Measurement controller went Offline', 'error'); return; }
  const stage = sequence.stages[sequence.index];
  if (!stage) { finishSequence('Sequence complete', 'done'); return; }

  const loadNow = seqAim('load');
  if (Number.isFinite(loadNow) && loadNow > sequence.peakLoad) sequence.peakLoad = loadNow;

  if (stage.type === 'enter_test') {
    advanceStage();
    return;
  }

  const target = seqTarget(stage);
  if (stage.detect_break && sequence.peakLoad >= target * 0.8 && Number.isFinite(loadNow) &&
      loadNow < sequence.peakLoad * ((config.break_detection_percent || 50) / 100)) {
    finishSequence('Break detected - sequence stopped', 'done');
    return;
  }

  const current = seqAim(stage.aim_channel);
  if (!Number.isFinite(target) || !Number.isFinite(current)) return;

  if (sequence.phase === 'start') {
    let speed = Number(stage.speed_n_s);
    if (!Number.isFinite(speed) || speed <= 0) { finishSequence('Invalid stage speed', 'error'); return; }
    sequence.channel = seqChannel(stage.control_channel);
    const compare = seqChannel(stage.aim_channel);
    const arrived = stage.next_step === 'continue' ? 0 : stage.next_step === 'hold_control' ? 1 : 2;
    if (stage.control_channel === 'load' && stage.aim_channel === 'load' && stage.next_step !== 'continue') {
      sequence.channel = seqChannel('load');
      sequence.holdAccumulated = 0;
      sequence.lastHoldTick = Date.now();
      if (Math.abs(current - target) <= loadTargetTolerance(target)) {
        sequence.phase = 'hold';
        setFlowStatus(`LOT ${sequence.lotIndex + 1}/${sequence.lotQuantity} · holding at load target`, 'running');
      } else {
        sequence.phase = 'move';
        beginLoadCorrection(target, current);
      }
      return;
    }
    sequence.direction = target >= current ? 'up' : 'down';
    sequence.commandSent = true;
    post('/api/command', {name:'move_to', channel:sequence.channel, speed, compare, dest:target, arrived})
      .then(result => { if (!result.ok && sequence && sequence.running) finishSequence(`Automatic stage failed: ${result.message}`, 'error'); });
    sequence.phase = 'move';
    return;
  }

  if (sequence.phase === 'move') {
    if (stage.control_channel === 'load' && stage.aim_channel === 'load' && stage.next_step !== 'continue') {
      if (sequence.commandPending) return;
      if (Math.abs(current - target) > loadTargetTolerance(target)) return;
      post('/api/command', {name:'controller_halt', channel:sequence.channel});
      sequence.phase = 'hold';
      sequence.holdAccumulated = 0;
      sequence.lastHoldTick = Date.now();
      setFlowStatus(`LOT ${sequence.lotIndex + 1}/${sequence.lotQuantity} · holding at load target`, 'running');
      return;
    }
    const reached = sequence.direction === 'up' ? current >= target : current <= target;
    if (!reached) return;
    post('/api/command', {name:'controller_halt', channel:sequence.channel});
    if (stage.next_step === 'continue') { advanceStage(); return; }
    sequence.phase = 'hold';
    sequence.holdUntil = Date.now() + Math.max(0, Number(stage.hold_s) || 0) * 1000;
    setFlowStatus(`LOT ${sequence.lotIndex + 1}/${sequence.lotQuantity} · holding stage ${sequence.index + 1}/${sequence.stages.length}`, 'running');
    return;
  }

  if (sequence.phase === 'hold' && stage.control_channel === 'load' && stage.aim_channel === 'load') {
    const now = Date.now();
    const elapsed = Math.max(0, Math.min(1, (now - (sequence.lastHoldTick || now)) / 1000));
    sequence.lastHoldTick = now;
    if (Math.abs(current - target) <= loadTargetTolerance(target)) {
      sequence.holdAccumulated += elapsed;
      const holdSeconds = Math.max(0, Number(stage.hold_s) || 0);
      setFlowStatus(`LOT ${sequence.lotIndex + 1}/${sequence.lotQuantity} · load hold ${Math.min(sequence.holdAccumulated, holdSeconds).toFixed(1)}/${holdSeconds}s`, 'running');
      if (sequence.holdAccumulated >= holdSeconds) advanceStage();
    } else {
      sequence.phase = 'recovery';
      beginLoadCorrection(target, current);
      setFlowStatus(`LOT ${sequence.lotIndex + 1}/${sequence.lotQuantity} · correcting load back to target`, 'running');
    }
    return;
  }

  if (sequence.phase === 'recovery') {
    if (sequence.commandPending || Math.abs(current - target) > loadTargetTolerance(target)) return;
    post('/api/command', {name:'controller_halt', channel:sequence.channel});
    sequence.phase = 'hold';
    sequence.lastHoldTick = Date.now();
    return;
  }

  if (sequence.phase === 'hold' && Date.now() >= sequence.holdUntil) advanceStage();
}

function metrics(values, cfg) {
  const loadRaw = values.LOAD1;
  const loadN = Number.isFinite(loadRaw) ? loadRaw * 1000 : null;
  const strainRaw = values[cfg.strain_channel];
  const strain = Number.isFinite(strainRaw) ? strainRaw / cfg.gauge_length_mm * 100 : null;
  const loadShown = cfg.load_unit === 'kN' ? loadRaw : loadN;
  const cableQuantity = Number(cfg.cable_quantity);
  const single = Number.isFinite(loadShown) && Number.isFinite(cableQuantity) && cableQuantity > 0
    ? loadShown / cableQuantity : null;
  return {loadN, strain, loadShown, single};
}

function openFieldEdit(dialogId, formId, field, value) {
  $(formId).elements.namedItem(field).value = value;
  $(dialogId).showModal();
}

function openLotEdit() {
  openFieldEdit('lot-dialog', 'lot-form', 'specimen_lot_id', config.specimen_lot_id);
}

function openDiameterEdit() {
  openFieldEdit('od-dialog', 'od-form', 'out_diameter_mm', config.out_diameter_mm);
}

function summarySelect(options, current, onChange) {
  const select = document.createElement('select');
  select.className = 'summary-select';
  for (const option of options) {
    const item = document.createElement('option'); item.value = option; item.textContent = option;
    select.append(item);
  }
  select.value = String(current);
  select.addEventListener('change', () => onChange(select.value));
  return select;
}

function renderSummary(cfg) {
  const dl = $('specimen-summary');
  if (dl.contains(document.activeElement)) return;
  const pairs = [
    ['LOT ID', cfg.specimen_lot_id], ['Specimen shape', cfg.specimen_shape],
    ['Quantity of LOT', cfg.lot_quantity], ['Out OD Diameter (mm)', `${cfg.out_diameter_mm} mm`],
    ['Load cell', ({2000:'Cell 1 — 2,000 kg', 250:'Cell 2 — 250 kg', 50:'Cell 3 — 50 kg'})[Number(cfg.load_cell_capacity_kg)] || 'Not selected'],
  ];
  const editHandlers = {'LOT ID':openLotEdit, 'Out OD Diameter (mm)':openDiameterEdit};
  dl.replaceChildren();
  for (const [label, value] of pairs) {
    const dt = document.createElement('dt'); dt.textContent = label;
    const dd = document.createElement('dd'); dd.textContent = value;
    if (editHandlers[label]) {
      const edit = document.createElement('button'); edit.type = 'button';
      edit.className = 'text-button lot-edit'; edit.textContent = 'Edit'; edit.dataset.icon = 'edit';
      edit.addEventListener('click', editHandlers[label]);
      dd.append(edit);
    } else if (label === 'Specimen shape') {
      dd.replaceChildren(summarySelect(SHAPE_OPTIONS, cfg.specimen_shape,
        selected => post('/api/config', {...config, specimen_shape:selected})));
    } else if (label === 'Quantity of LOT') {
      const quantities = Array.from({length:50}, (_, i) => String(i + 1));
      dd.replaceChildren(summarySelect(quantities, cfg.lot_quantity,
        selected => post('/api/config', {...config, lot_quantity:Number(selected)})));
    }
    dl.append(dt, dd);
  }
}

function renderLotRows(cfg, values) {
  const body = $('lot-rows-body');
  if (body.contains(document.activeElement)) return;
  const expandedForces = new Set([...body.querySelectorAll('.lot-force-details[open]')].map(details => details.dataset.lotIndex));
  const quantity = Number.isFinite(cfg.lot_quantity) ? Math.max(0, Math.min(50, cfg.lot_quantity)) : 0;
  const defaultDiameter = Number.isFinite(cfg.out_diameter_mm) ? cfg.out_diameter_mm : null;
  const lotDiameters = Array.isArray(cfg.lot_od_values) ? cfg.lot_od_values : [];
  const force = Number.isFinite(peaks.load) ? fmt(peaks.load, 0) : '\u2014';
  const strain = Number.isFinite(peaks.strain) ? fmt(peaks.strain, 2) : '\u2014';
  const longExtension = Number.isFinite(peaks.bext) ? fmt(peaks.bext, 2) : '\u2014';
  const filter = (($('lot-filter') && $('lot-filter').value) || '').trim().toLowerCase();
  body.replaceChildren();
  let shown = 0;
  for (let i = 0; i < 50; i++) {
    const row = document.createElement('tr');
    if (i >= quantity) row.className = 'inactive';
    const number = row.insertCell();
    const lotId = row.insertCell();
    const od = row.insertCell();
    const maximumForce = row.insertCell();
    const maximumStrain = row.insertCell();
    const extension = row.insertCell();
    if (i < quantity) {
      number.textContent = String(i + 1);
      lotId.textContent = cfg.specimen_lot_id || '\u2014';
      lotId.title = lotId.textContent;
      lotId.className = 'lot-id-cell';
      const diameter = Number.isFinite(lotDiameters[i]) ? lotDiameters[i] : defaultDiameter;
      const odInput = document.createElement('input');
      odInput.type = 'number';
      odInput.min = '0';
      odInput.max = '1000000';
      odInput.step = 'any';
      odInput.required = true;
      odInput.className = 'lot-od-input';
      odInput.value = diameter === null ? '' : String(diameter);
      odInput.dataset.lotOdIndex = String(i);
      odInput.setAttribute('aria-label', `LOT ${i + 1} outer diameter in millimeters`);
      odInput.title = 'Edit outer diameter (mm)';
      od.append(odInput);
      const programLoads = completedLotProgramLoads(i + 1, cfg);
      if (programLoads) {
        const maximumSingleLoad = Math.max(...programLoads.map(item => item.singleLoadN));
        const details = document.createElement('details');
        details.className = 'lot-force-details';
        details.dataset.lotIndex = String(i + 1);
        details.open = expandedForces.has(String(i + 1));
        const summary = document.createElement('summary');
        summary.textContent = fmt(maximumSingleLoad, 0);
        summary.title = 'Click to view each program single cable load';
        details.append(summary);
        const list = document.createElement('ul');
        list.className = 'lot-force-programs';
        for (const item of programLoads) {
          const entry = document.createElement('li');
          entry.textContent = `Program ${item.programNumber}: ${fmt(item.singleLoadN, 3)} N`;
          list.append(entry);
        }
        details.append(list);
        maximumForce.append(details);
      } else maximumForce.textContent = force;
      maximumStrain.textContent = strain;
      extension.textContent = longExtension;
      shown += 1;
    }
    if (i >= quantity || (filter && !row.textContent.toLowerCase().includes(filter))) row.hidden = true;
    body.append(row);
  }
  $('lot-rows-count').textContent = filter ? `${shown} matching of ${quantity} rows` : `Showing ${quantity} of 50 rows`;
}

function channelLabel(key) {
  const found = CHANNEL_OPTIONS.find(option => option[0] === key);
  return found ? found[1] : key;
}

function chartAxisLabel(key, cfg = null) {
  const units = {displacement:'mm', long_extension:'mm', extension:'mm', load:'N', single_cable:cfg?.load_unit || 'N', strain:'%', time:'sec'};
  const label = channelLabel(key);
  return units[key] ? `${label} (${units[key]})` : label;
}

function updateChartHeadings(singleYKey, overlayYKey, xKey, cfg) {
  const cc = chartConfig;
  $('overlay-chart-title').textContent = (cc.overlayChartId || '').trim() || 'Overlay Curve';
  $('single-chart-title').textContent = (cc.singleChartId || '').trim() || 'Test Curve';
  $('overlay-chart').setAttribute('aria-label', `${chartAxisLabel(overlayYKey, cfg)} versus ${chartAxisLabel(xKey, cfg)} chart`);
  $('single-chart').setAttribute('aria-label', `${chartAxisLabel(singleYKey, cfg)} versus ${chartAxisLabel(xKey, cfg)} chart`);
}

function chartSeriesValue(values, cfg, key, index, elapsed = null) {
  const m = metrics(values, cfg);
  if (key === 'displacement') return values.DISP;
  if (key === 'long_extension') return values.BEXT;
  if (key === 'load') return m.loadN;
  if (key === 'single_cable') return m.single;
  if (key === 'extension') return values.EXT1;
  if (key === 'output') return values.OUTPUT;
  if (key === 'strain') return m.strain;
  if (key === 'time') return Number.isFinite(elapsed) ? elapsed : Number.isFinite(values.SUBTIME) ? values.SUBTIME : index * 0.2;
  return null;
}

function calibrationGraphPoints(curve, cfg, xChannel = 'time', yChannel = 'single_cable') {
  if (Array.isArray(curve.points)) {
    const points = curve.points.filter(point => Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]));
    if (xChannel === 'time' && ['single_cable','load'].includes(yChannel)) return points;
    if (xChannel === 'single_cable' && yChannel === 'time') return points.map(([x, y]) => [y, x]);
    return [];
  }
  const origin = Date.parse(curve.samples[0]?.timestamp);
  return curve.samples.map((sample, index) => {
    const timestamp = Date.parse(sample.timestamp);
    const elapsed = Number.isFinite(timestamp) && Number.isFinite(origin) ? (timestamp - origin) / 1000 : index * 0.2;
    const x = chartSeriesValue(sample.values, cfg, xChannel, index, elapsed);
    const y = chartSeriesValue(sample.values, cfg, yChannel, index, elapsed);
    return [x, y];
  }).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
}

function clearOverlayGraphs() {
  if (!completedCalibrationCurves.length && !loadedDataCurve) return;
  completedCalibrationCurves.length = 0;
  loadedDataCurve = null;
  persistCompletedCalibrationCurves();
  reportOverlaySeries = [];
  renderCharts(state || {history:[], config:config || {}});
  notice('Overlay graphs cleared');
}

function overlayCurveSources() {
  return [...completedCalibrationCurves, ...(loadedDataCurve?.curves || [])];
}

function updateOverlayVisibilityButtons() {
  const curves = overlayCurveSources();
  const selected = curves.filter(curve => curve.visible !== false).length;
  $('overlay-select-all-btn').disabled = curves.length === 0 || selected === curves.length;
  $('overlay-deselect-all-btn').disabled = selected === 0;
}

function setAllOverlayCurvesVisible(visible) {
  for (const curve of overlayCurveSources()) curve.visible = visible;
  renderCharts(state || {history:[], config:config || {}});
}

function drawChart(canvas, points, xLabel, yLabel, color, fixedX = null, fixedY = null, xStep = '', yStep = '', seriesList = null) {
  const series = seriesList || [{points, color}];
  const allPoints = series.flatMap(item => item.points);
  const isOverlay = color === '#0b9eb0';
  const palette = {
    bg: '#ffffff', grid: '#e1e8ec', axis: '#8196a2',
    label: '#203d4d', tick: '#365565', empty: '#718895',
  };

  const bound = (fixed, fallback) => fixed != null && fixed !== '' && Number.isFinite(Number(fixed)) ? Number(fixed) : fallback;
  const xValues = allPoints.length ? allPoints.map(p => p[0]) : [0, 1];
  const yValues = allPoints.length ? allPoints.map(p => p[1]) : [0, 1];
  let minX = bound(fixedX && fixedX[0], Math.min(...xValues));
  let maxX = bound(fixedX && fixedX[1], Math.max(...xValues));
  let minY = bound(fixedY && fixedY[0], Math.min(...yValues));
  let maxY = bound(fixedY && fixedY[1], Math.max(...yValues));
  const xInterval = Number(xStep), yInterval = Number(yStep);
  if (xStep && xInterval > 0) {
    if (!fixedX || fixedX[0] === '') minX = Math.floor(minX / xInterval) * xInterval;
    if (!fixedX || fixedX[1] === '') maxX = Math.ceil(maxX / xInterval) * xInterval;
  }
  if (yStep && yInterval > 0) {
    if (!fixedY || fixedY[0] === '') minY = Math.floor(minY / yInterval) * yInterval;
    if (!fixedY || fixedY[1] === '') maxY = Math.ceil(maxY / yInterval) * yInterval;
  }
  if (maxX === minX) { maxX += 1; minX -= 1; }
  if (maxY === minY) { maxY += 1; minY -= 1; }
  if ((!fixedY || (fixedY[0] === '' && fixedY[1] === '')) && !(yStep && yInterval > 0)) {
    const padY = (maxY - minY) * .12; minY -= padY; maxY += padY;
  }
  const scrollArea = canvas.parentElement;
  const plotWidth = xInterval > 0 ? (maxX - minX) / xInterval * 72 + 140 : scrollArea.clientWidth;
  const plotHeight = yInterval > 0 ? (maxY - minY) / yInterval * 34 + 100 : 370;
  canvas.style.width = `${Math.max(scrollArea.clientWidth, plotWidth)}px`;
  canvas.style.height = `${Math.max(370, plotHeight)}px`;
  const box = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.max(100, Math.round(box.width * ratio));
  canvas.height = Math.max(100, Math.round(box.height * ratio));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const width = box.width, height = box.height;
  let left = 88, right = width - 24;
  const top = 22, bottom = height - 62;
  ctx.fillStyle = palette.bg; ctx.fillRect(0, 0, width, height);
  const tickText = value => Number(value.toPrecision(6)).toLocaleString(undefined, {maximumFractionDigits: 6});
  ctx.font = '500 14px Inter, Segoe UI, Arial';
  const ticks = (min, max, step, available, spacing) => {
    const maxIntervals = Math.max(1, Math.floor(available / spacing));
    if (!(step > 0)) return Array.from({length: maxIntervals + 1}, (_, i) => min + (max - min) * i / maxIntervals);
    const count = Math.floor((max - min) / step + 1e-9);
    if (!Number.isFinite(count)) return Array.from({length: maxIntervals + 1}, (_, i) => min + (max - min) * i / maxIntervals);
    const values = [];
    for (let i = 0; i <= count; i += 1) values.push(Number((min + i * step).toPrecision(12)));
    if (values[values.length - 1] < max - Math.abs(step) * 1e-8) values.push(max);
    return values;
  };
  const yTicks = ticks(minY, maxY, yInterval, bottom - top, 30);
  const yTickWidth = Math.max(...yTicks.map(value => ctx.measureText(tickText(value)).width));
  const firstXWidth = ctx.measureText(tickText(minX)).width;
  const lastXWidth = ctx.measureText(tickText(maxX)).width;
  left = Math.max(68, Math.ceil(yTickWidth) + 36, Math.ceil(firstXWidth / 2) + 12);
  right = width - Math.max(24, Math.ceil(lastXWidth / 2) + 12);
  const xSpacing = Math.max(58, ctx.measureText(tickText(maxX)).width + 20);
  const xTicks = ticks(minX, maxX, xInterval, right - left, xSpacing);
  ctx.strokeStyle = palette.grid; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
  for (const value of yTicks) {
    const y = bottom - (value - minY) / (maxY - minY) * (bottom - top);
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
  }
  for (const value of xTicks) {
    const x = left + (value - minX) / (maxX - minX) * (right - left);
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = palette.axis;
  ctx.beginPath(); ctx.rect(left, top, right - left, bottom - top); ctx.stroke();
  for (const value of xTicks) {
    const x = left + (value - minX) / (maxX - minX) * (right - left);
    ctx.beginPath(); ctx.moveTo(x, bottom); ctx.lineTo(x, bottom + 3); ctx.stroke();
  }
  for (const value of yTicks) {
    const y = bottom - (value - minY) / (maxY - minY) * (bottom - top);
    ctx.beginPath(); ctx.moveTo(left - 3, y); ctx.lineTo(left, y); ctx.stroke();
  }
  ctx.fillStyle = palette.label; ctx.font = '600 14px Inter, Segoe UI, Arial';
  ctx.textAlign = 'center'; ctx.fillText(xLabel, (left + right) / 2, height - 13);
  ctx.save(); ctx.translate(20, (top + bottom) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(yLabel, 0, 0); ctx.restore();
  ctx.fillStyle = palette.tick; ctx.font = '500 14px Inter, Segoe UI, Arial';
  ctx.textAlign = 'right';
  for (const [index, value] of yTicks.entries()) {
    const y = bottom - (value - minY) / (maxY - minY) * (bottom - top);
    if (index !== 0 && index !== yTicks.length - 1 && (y - top < 18 || bottom - y < 18)) continue;
    ctx.fillText(tickText(value), left - 13, y + 4);
  }
  ctx.textAlign = 'center';
  for (const [index, value] of xTicks.entries()) {
    const x = left + (value - minX) / (maxX - minX) * (right - left);
    if (index !== 0 && index !== xTicks.length - 1) {
      const labelWidth = ctx.measureText(tickText(value)).width;
      const firstWidth = ctx.measureText(tickText(minX)).width;
      const lastWidth = ctx.measureText(tickText(maxX)).width;
      if (x - left < (labelWidth + firstWidth) / 2 + 8 || right - x < (labelWidth + lastWidth) / 2 + 8) continue;
    }
    ctx.fillText(tickText(value), x, bottom + 24);
  }
  if (allPoints.length === 0) {
    ctx.fillStyle = palette.empty; ctx.font = '500 14px Inter, Segoe UI, Arial';
    ctx.fillText(state && state.connected ? 'No readings for selected channels' : 'Connect the controller for live readings', (left + right) / 2, (top + bottom) / 2);
    return;
  }
  ctx.save();
  ctx.beginPath(); ctx.rect(left, top, right - left, bottom - top); ctx.clip();
  for (const item of series) {
  if (!item.points.length) continue;
  const coordinates = item.points.map(([x, y]) => [
    left + (x - minX) / (maxX - minX) * (right - left),
    bottom - (y - minY) / (maxY - minY) * (bottom - top),
  ]);
  if (coordinates.length > 1 && series.length === 1) {
    const fill = ctx.createLinearGradient(0, top, 0, bottom);
    fill.addColorStop(0, isOverlay ? 'rgba(11, 158, 176, 0.10)' : 'rgba(237, 121, 62, 0.10)');
    fill.addColorStop(1, isOverlay ? 'rgba(11, 158, 176, 0.01)' : 'rgba(237, 121, 62, 0.01)');
    ctx.beginPath(); ctx.moveTo(coordinates[0][0], bottom);
    coordinates.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(coordinates[coordinates.length - 1][0], bottom); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
  }
  ctx.beginPath();
  coordinates.forEach(([px, py], i) => {
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.strokeStyle = item.color; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  const [lastX, lastY] = coordinates[coordinates.length - 1];
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(lastX, lastY, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = item.color; ctx.lineWidth = 2.5; ctx.stroke();
  }
  ctx.restore();
}

function renderCharts(snapshot) {
  for (const sample of (snapshot.history || [])) {
    const key = sample.timestamp;
    if (key && !chartSampleKeys.has(key)) {
      chartSampleKeys.add(key);
      if (activeLotCurve && calibrationLotFlow) activeLotCurve.samples.push(sample);
      else if (activeCalibrationCurve) activeCalibrationCurve.samples.push(sample);
    }
  }
  const cc = chartConfig;
  const yRange = [cc.yMin, cc.yMax];
  const xRange = [cc.xMin, cc.xMax];
  const xKey = allowedAxisChannels.has(cc.xAxisChannel) ? cc.xAxisChannel : defaultChartConfig.xAxisChannel;
  const singleYKey = allowedAxisChannels.has(cc.yAxisChannel) ? cc.yAxisChannel : defaultChartConfig.yAxisChannel;
  const overlayYKey = singleYKey;

  const runColors = ['#0b9eb0', '#ed793e', '#7254c7', '#168042', '#d64e7b', '#2056b7'];
  const completedSeries = completedCalibrationCurves.map((curve, index) => {
    const points = calibrationGraphPoints(curve, snapshot.config, xKey, overlayYKey);
    return {
      key:curve.lotIndex ? `${curve.lotId || 'LOT ID'} · LOT ${curve.lotIndex}` : `Program ${curve.programNumber}`,
      color:runColors[index % runColors.length],
      source:curve,
      visible:curve.visible !== false,
      points:curve.visible === false ? [] : points,
    };
  });
  for (const curve of loadedDataCurve?.curves || []) {
    const points = calibrationGraphPoints(curve, snapshot.config, xKey, overlayYKey);
    completedSeries.push({
      key:`${loadedDataCurve.key} · ${curve.key}`,
      color:runColors[completedSeries.length % runColors.length],
      source:curve,
      visible:curve.visible !== false,
      points:curve.visible === false ? [] : points,
    });
  }
  const overlaySeries = completedSeries;
  $('overlay-clear-btn').disabled = completedCalibrationCurves.length === 0 && !loadedDataCurve;
  updateOverlayVisibilityButtons();
  reportOverlaySeries = overlaySeries.filter(item => item.visible).map(item => ({key:item.key, color:item.color, points:item.points.map(([x, y]) => [x, y])}));
  const currentCurve = loadedDataCurve || activeLotCurve || activeCalibrationCurve || {samples:snapshot.history || []};
  const currentCurvePoints = calibrationGraphPoints(currentCurve, snapshot.config, xKey, singleYKey);
  const xLabel = chartAxisLabel(xKey, snapshot.config);
  const overlayYLabel = chartAxisLabel(overlayYKey, snapshot.config);
  const singleYLabel = chartAxisLabel(singleYKey, snapshot.config);
  drawChart($('overlay-chart'), overlaySeries.flatMap(item => item.points),
    xLabel, overlayYLabel, '#0b9eb0',
    xRange, yRange, cc.xStep, cc.yStep, overlaySeries);
  const legend = $('overlay-legend');
  legend.replaceChildren();
  for (const item of overlaySeries) {
    const label = document.createElement('div');
    label.className = 'chart-legend-item';
    if (!item.visible) label.classList.add('is-hidden');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'chart-legend-checkbox';
    checkbox.checked = item.visible;
    checkbox.setAttribute('aria-label', `Show ${item.key} in overlay chart`);
    checkbox.addEventListener('change', () => {
      item.source.visible = checkbox.checked;
      persistCompletedCalibrationCurves();
      renderCharts(state || {history:[], config:config || {}});
    });
    const swatch = document.createElement('i'); swatch.style.backgroundColor = item.color;
    const name = document.createElement('span'); name.textContent = item.key;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'chart-legend-delete';
    remove.textContent = '×';
    remove.title = `Delete ${item.key} graph`;
    remove.setAttribute('aria-label', `Delete ${item.key} graph`);
    remove.addEventListener('click', () => {
      const completedIndex = completedCalibrationCurves.indexOf(item.source);
      if (completedIndex >= 0) completedCalibrationCurves.splice(completedIndex, 1);
      persistCompletedCalibrationCurves();
      if (loadedDataCurve?.curves) {
        loadedDataCurve.curves = loadedDataCurve.curves.filter(curve => curve !== item.source);
        if (!loadedDataCurve.curves.length) loadedDataCurve = null;
      }
      persistCompletedCalibrationCurves();
      renderCharts(state || {history:[], config:config || {}});
      notice(`Deleted ${item.key} graph`);
    });
    label.append(checkbox, swatch, name, remove);
    legend.append(label);
  }

  drawChart($('single-chart'), currentCurvePoints,
    xLabel, singleYLabel, '#ed793e', xRange, yRange, cc.xStep, cc.yStep);
  updateChartHeadings(singleYKey, overlayYKey, xKey, snapshot.config);
  const singleTitle = (cc.singleChartId || '').trim() || 'Test Curve';
  $('single-chart-title').textContent = currentCurve?.lotId ? `${singleTitle} · ${currentCurve.lotId}` : singleTitle;
}

function updatePlcAlerts(snapshot) {
  const alert = $('sos-alert');
  if (!alert) return;
  const checked = snapshot.sos_checked === true;
  const active = snapshot.connected && checked && snapshot.sos_active === true;
  const locked = snapshot.connected && (!checked || snapshot.sos_lockout === true);
  if (alert.hidden !== !locked) alert.hidden = !locked;
  alert.classList.toggle('sos-unknown', locked && !active);
  $('sos-indicator').hidden = !locked;
  $('sos-indicator').textContent = active ? 'SOS · 40003.13 LOW' : checked ? 'SOS · PLC status unknown' : 'SOS · Checking 40003.13';
  $('sos-title').textContent = active ? 'SOS · Release the emergency button' : checked ? 'SOS · PLC status unknown' : 'SOS · Checking emergency input';
  const message = active
    ? 'Servo controls are unavailable while PLC emergency input 40003.13 is low.'
    : checked ? 'PLC status is unavailable. Servo controls will unlock after the PLC reports the input high.'
    : 'Servo controls remain locked until the dashboard reads PLC emergency input 40003.13.';
  if ($('sos-status').textContent !== message) $('sos-status').textContent = message;
  for (const [direction, visible] of [
    ['forward', snapshot.forward_limit_latched === true],
    ['reverse', snapshot.reverse_limit_latched === true]
  ]) {
    const limitAlert = $(`${direction}-limit-alert`);
    const limitActive = snapshot.connected && snapshot[`${direction}_limit_active`] === true;
    if (limitAlert.hidden !== !visible) limitAlert.hidden = !visible;
    limitAlert.classList.toggle('plc-alert-unknown', visible && !limitActive);
    $(`${direction}-limit-title`).textContent = limitActive
      ? `SOS · ${direction[0].toUpperCase() + direction.slice(1)} limit reached`
      : `SOS · ${direction[0].toUpperCase() + direction.slice(1)} limit status unknown`;
    $(`${direction}-limit-status`).textContent = limitActive
      ? `The PLC ${direction} limit input is high.`
      : 'PLC status is unavailable. This alert will clear after a low limit reading.';
  }
  $('plc-alerts').hidden = !locked && snapshot.forward_limit_latched !== true && snapshot.reverse_limit_latched !== true;
}

function render(snapshot) {
  state = snapshot; config = snapshot.config;
  if (window.updateCellsDemo) window.updateCellsDemo(snapshot);
  if (!snapshot.connected) Object.keys(displayTares).forEach(key => delete displayTares[key]);
  updatePlcAlerts(snapshot);
  window.updateLoadCellDialog?.();
  if ($('system-dialog').open) updateSystemDetails();
  const connected = snapshot.connected;
  const connecting = snapshot.connecting;
  $('status-dot').classList.toggle('online', connected);
  $('status-text').textContent = connected ? 'Connected' : connecting ? 'Connectingâ€¦' : 'Disconnected';
  $('footer-status').textContent = $('status-text').textContent;
  $('version-text').textContent = connected ? `${snapshot.version.firmware}` : 'PLC Â· not connected';
  const measurementStatus = !('measurements_connected' in snapshot) ? 'Measurements · restart dashboard'
    : snapshot.measurements_connected ? 'Measurements · connected'
    : snapshot.measurements_connecting ? 'Measurements · connecting'
    : snapshot.measurements_error ? `Measurements · ${snapshot.measurements_error}` : 'Measurements · disconnected';
  $('measurement-status').textContent = measurementStatus;
  $('measurement-status').title = !('measurements_connected' in snapshot) ? 'Restart the dashboard server to load the measurement bridge' : snapshot.measurements_error || '';
  $('measurement-status').classList.toggle('error', !!snapshot.measurements_error);
  $('online-btn').disabled = !!snapshot.measurements_connected || !!snapshot.measurements_connecting;
  $('offline-btn').disabled = !snapshot.measurements_connected && !snapshot.measurements_connecting;
  $('online-btn').classList.toggle('active', !!snapshot.measurements_connected);
  $('controller-link-indicator').textContent = snapshot.measurements_connected ? 'Controller: Online'
    : snapshot.measurements_connecting ? 'Controller: Connecting'
    : snapshot.measurements_error ? `Controller: ${snapshot.measurements_error}` : 'Controller: Offline';
  $('controller-link-indicator').classList.toggle('active', !!snapshot.measurements_connected);
  const modbus = snapshot.connected && snapshot.modbus;
  const plcLoadRaw = modbus && Number.isFinite(Number(modbus.load))
    ? Number(modbus.load) : (modbus && Number.isFinite(Number(modbus['40004']))
      ? Number(modbus['40004']) : null);
  $('modbus-data').textContent = modbus
    ? `Velocity: ${modbus.velocity} · 40004 signed: ${plcLoadRaw ?? '—'} · Load: ${fmt(plcLoadRaw)} N`
    : 'Velocity: — · Load 40004: —';
  $('connect-btn').disabled = connected || connecting;
  $('disconnect-btn').disabled = !connected && !connecting && !snapshot.measurements_connected && !snapshot.measurements_connecting;
  $('halt-btn').disabled = !connected;
  const servoControlConnected = connected || !!snapshot.measurements_connected;
  const servoLocked = snapshot.sos_lockout === true || (connected && snapshot.sos_checked !== true);
  $('servo-on-btn').disabled = !servoControlConnected || servoLocked;
  $('servo-off-btn').disabled = !servoControlConnected || servoLocked;
  $('test-toggle-btn').disabled = !connected || servoLocked;
  $('jog-forward-btn').disabled = !connected;
  $('jog-backward-btn').disabled = !connected;
  $('jog-stop-btn').disabled = !connected;
  $('donut-forward-btn').disabled = !connected;
  $('donut-backward-btn').disabled = !connected;
  $('donut-stop-btn').disabled = !connected;
  $('donut-jog-speed').disabled = !connected;
  $('donut-servo-on-btn').disabled = !servoControlConnected || servoLocked;
  $('donut-servo-off-btn').disabled = !servoControlConnected || servoLocked;
  const tareReady = connected && !!snapshot.measurements_connected && !tarePending;
  const loadTareReady = connected && !tarePending;
  $('tare-btn').disabled = $('tare-channel').value === 'LOAD1' ? !loadTareReady : !tareReady;
  $('jog-speed').disabled = !connected;
  $('jog-channel').disabled = !connected;
  $('jog-ok-btn').disabled = !connected || speedWriting;
  $('disp-zero-btn').disabled = !tareReady;
  $('bext-zero-btn').disabled = !tareReady;
  $('load-zero-btn').disabled = !loadTareReady;
  $('strain-zero-btn').disabled = !tareReady;
  ['calibration-disp-zero-btn', 'calibration-bext-zero-btn', 'calibration-load-zero-btn', 'calibration-strain-zero-btn']
    .forEach(id => { $(id).disabled = !tareReady; });
  $('calibration-load-zero-btn').disabled = !loadTareReady;
  const servoKnown = connected || !!snapshot.measurements_connected;
  const servoOn = connected ? snapshot.servo === true : snapshot.measurement_servo === true;
  $('servo-status').textContent = servoKnown ? (servoOn ? 'ON' : 'OFF') : 'Unknown';
  $('servo-on-btn').classList.toggle('active', servoKnown && servoOn);
  $('servo-off-btn').classList.toggle('active', servoKnown && !servoOn);
  $('test-toggle-btn').classList.toggle('active', connected && servoOn);
  $('test-toggle-btn').querySelector('span').textContent = connected && servoOn ? 'Test ON' : 'Test OFF';
  $('jog-forward-btn').classList.toggle('active', connected && !!snapshot.modbus?.forward);
  $('jog-backward-btn').classList.toggle('active', connected && !!snapshot.modbus?.reverse);
  $('donut-forward-btn').classList.toggle('active', connected && !!snapshot.modbus?.forward);
  $('donut-backward-btn').classList.toggle('active', connected && !!snapshot.modbus?.reverse);
  $('donut-servo-on-btn').classList.toggle('active', servoKnown && servoOn);
  $('donut-servo-off-btn').classList.toggle('active', servoKnown && !servoOn);
  if (connected && snapshot.modbus && !speedDirty && !speedWriting) {
    jogSpeed = snapshot.modbus.velocity;
    $('jog-speed').value = jogSpeed;
    $('speed-status').textContent = `Applied: ${jogSpeed} mm/sec`;
  }
  // The signed PLC register 40004 is authoritative for Load. Use the latest
  // Modbus sample directly so a controller SAMPLE cannot overwrite it while
  // the stage is jogging.
  const v = {...snapshot.values};
  if (Number.isFinite(plcLoadRaw)) v.LOAD1 = plcLoadRaw / 1000;
  for (const [channel, offset] of Object.entries(displayTares)) {
    if (Number.isFinite(v[channel]) && Number.isFinite(offset)) v[channel] -= offset;
  }
  const m = metrics(v, config);
  $('m-disp').textContent = fmt(v.DISP);
  $('m-bext').textContent = fmt(v.BEXT);
  $('m-load').textContent = fmt(m.loadShown);
  $('m-single').textContent = fmt(m.single);
  $('m-strain').textContent = fmt(m.strain);
  $('m-time').textContent = fmt(v.SUBTIME, 1);
  if (Number.isFinite(v.DISP)) peaks.disp = Math.max(peaks.disp || -Infinity, v.DISP);
  if (Number.isFinite(v.BEXT)) peaks.bext = Math.max(peaks.bext || -Infinity, v.BEXT);
  if (Number.isFinite(m.loadN)) peaks.load = Math.max(peaks.load || -Infinity, m.loadN);
  if (Number.isFinite(m.strain)) peaks.strain = Math.max(peaks.strain || -Infinity, m.strain);
  $('peak-disp').textContent = `Peak ${fmt(peaks.disp)}`;
  $('peak-bext').textContent = `Peak ${fmt(peaks.bext)}`;
  $('peak-load').textContent = `Peak ${fmt(peaks.load, 0)}`;
  $('peak-strain').textContent = `Peak ${fmt(peaks.strain, 2)}`;
  $('load-unit').textContent = config.load_unit;
  $('single-unit').textContent = config.load_unit;
  renderSummary(config); renderLotRows(config, v); renderCharts(snapshot); applyIcons($('specimen-summary'));
  updateCalibrationUi();
  if (snapshot.error && snapshot.error !== render.lastError) notice(snapshot.error, true);
  render.lastError = snapshot.error;
  if (snapshot.measurements_error && snapshot.measurements_error !== render.lastMeasurementError) notice(snapshot.measurements_error, true);
  render.lastMeasurementError = snapshot.measurements_error;
}

async function refresh() {
  if (refresh.inFlight) return;
  refresh.inFlight = true;
  try {
    const response = await fetch('/api/state', {cache:'no-store'});
    const snapshot = await response.json();
    render(snapshot);
    restoreConnections(snapshot);
  }
  catch (error) {
    updatePlcAlerts({...state, connected:false, sos_active:null});
    notice('Dashboard server is unavailable', true);
  }
  finally { refresh.inFlight = false; }
}

const connectionIntentKey = 'cts-dashboard-connection-intent';
function readConnectionIntent() {
  try { return JSON.parse(localStorage.getItem(connectionIntentKey) || '{}'); }
  catch { return {}; }
}
function saveConnectionIntent(intent) {
  localStorage.setItem(connectionIntentKey, JSON.stringify(intent));
}
window.addEventListener('pagehide', () => {
  const shouldDisconnect = !!(state?.connected || state?.connecting ||
    state?.measurements_connected || state?.measurements_connecting ||
    readConnectionIntent().plc || readConnectionIntent().measurements);
  saveConnectionIntent({});
  if (shouldDisconnect) {
    fetch('/api/disconnect', {
      method:'POST', keepalive:true,
      headers:{'Content-Type':'application/json','X-CTS-Token':token},
      body:'{}',
    }).catch(() => {});
  }
});
async function restoreConnections(snapshot) {
  if (restoreConnections.inFlight) return;
  restoreConnections.inFlight = true;
  let intent = readConnectionIntent();
  try {
    if (!intent.plc && !intent.measurements && (snapshot.connected || snapshot.measurements_connected)) {
      intent = {plc: !!snapshot.connected, measurements: !!snapshot.measurements_connected};
      saveConnectionIntent(intent);
      return;
    }
    if (!intent.plc && !intent.measurements) return;
    if (intent.plc && !snapshot.connected && !snapshot.connecting) await post('/api/connect', {}, true);
    if (intent.measurements && !snapshot.measurements_connected && !snapshot.measurements_connecting) await post('/api/controller/online', {}, true);
  } catch (error) {
    notice('Could not restore controller connections. Retrying.', true);
  } finally {
    restoreConnections.inFlight = false;
  }
}

function openSpecimen() {
  modalConfig = structuredClone(config);
  const form = $('specimen-form');
  for (const element of form.elements) {
    if (!element.name || !(element.name in modalConfig)) continue;
    if (element.type === 'checkbox') element.checked = !!modalConfig[element.name];
    else element.value = modalConfig[element.name];
  }
  $('specimen-dialog').showModal();
}

function normalizeStage(stage) {
  if (stage.type === 'enter_test') return {type:'enter_test'};
  return {
    type:'target_load', control_channel:stage.control_channel || 'load',
    speed_n_s:Number(stage.speed_n_s), direction:stage.direction === 'back' ? 'back' : 'front', aim_channel:stage.aim_channel || 'load',
    target_n:Number(stage.target_n), next_step:stage.next_step || 'hold_aim',
    hold_s:Number(stage.hold_s),
    detect_break:stage.detect_break === true ? true : stage.detect_break === false ? false : null,
  };
}

function stageDescription(stage) {
  const speed = `${stage.speed_n_s} ${controlUnits[stage.control_channel]}`;
  const aimUnit = stage.aim_channel === 'load' ? 'N per cable' : aimUnits[stage.aim_channel];
  const direction = stage.direction === 'back' ? 'Back · Donut Backward' : 'Front · Donut Forward';
  const total = stage.aim_channel === 'load'
    ? ` (${stage.direction === 'back' ? '−' : '+'}${stage.target_n * config.cable_quantity} N from LOT start load)`
    : '';
  const hold = stage.next_step === 'continue' ? '' : ` for ${stage.hold_s} s`;
  const breakSetting = stage.detect_break === null ? 'not confirmed' : stage.detect_break ? 'on' : 'off';
  return `${channelLabels[stage.control_channel]} control (${speed}), ${direction}, aim ${channelLabels[stage.aim_channel]} ${stage.target_n} ${aimUnit}${total}; ${nextStepLabels[stage.next_step]}${hold}; detect break ${breakSetting}`;
}

function renderStageRow(row) {
  const stage = row.stageValue;
  row.replaceChildren();
  const number = row.insertCell(); number.className = 'stage-number';
  row.insertCell().textContent = stage.type === 'enter_test' ? 'Enter test' : 'Fixed position move';
  const content = row.insertCell(); content.className = 'stage-description';
  content.textContent = stage.type === 'enter_test' ? 'Enter test stage; start plotting curve' : stageDescription(stage);
  const actions = row.insertCell(); actions.className = 'stage-actions';
  if (stage.type !== 'enter_test') {
    const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'secondary'; edit.textContent = 'Edit'; edit.dataset.icon = 'edit';
    edit.addEventListener('click', () => openCommand(row)); actions.append(edit);
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'secondary remove'; remove.title = 'Delete stage'; remove.textContent = 'Delete'; remove.dataset.icon = 'trash';
    remove.addEventListener('click', () => { row.remove(); renumberStages(); }); actions.append(remove);
    applyIcons(actions);
  }
}

function appendStage(stage) {
  const row = document.createElement('tr');
  row.stageValue = normalizeStage(stage);
  renderStageRow(row);
  $('stages-body').append(row);
  renumberStages();
}

function renumberStages() { [...$('stages-body').rows].forEach((row, i) => { row.querySelector('.stage-number').textContent = i + 1; }); }

function openControls() {
  $('stages-body').replaceChildren();
  for (const stage of config.stages) {
    if (stage.type !== 'enter_test') appendStage(stage);
  }
  $('controls-dialog').showModal();
}

function updateSystemDetails() {
  if (document.activeElement !== $('testing-folder-path')) $('testing-folder-path').value = state?.config?.testing_data_folder || '';
  $('system-connection').textContent = state?.connected ? 'Connected' : state?.connecting ? 'Connecting' : 'Disconnected';
  $('system-controller').textContent = state?.version?.firmware || '—';
  $('system-measurements').textContent = state && !('measurements_connected' in state) ? 'Restart dashboard to enable measurements' : state?.measurements_connected ? 'Connected' : state?.measurements_connecting ? 'Connecting' : state?.measurements_error || 'Disconnected';
  $('system-measurement-controller').textContent = state?.measurement_version?.firmware || `COM${state?.config?.bridge_port || 1} · ${state?.config?.bridge_baud || 115200} baud`;
  $('system-reading').textContent = state?.timestamp ? new Date(state.timestamp).toLocaleString() : '—';
  const channelGrid = $('system-channel-values');
  channelGrid.replaceChildren();
  for (const name of ['DISP', 'BEXT', 'LOAD1', 'EXT1', 'LOAD2', 'EXT2', 'EXT3', 'SUBTIME', 'OUTPUT', 'LOAD3']) {
    const row = document.createElement('div');
    const label = document.createElement('span'); label.textContent = name;
    const reading = document.createElement('strong');
    const value = state?.values?.[name];
    reading.textContent = Number.isFinite(value) ? value.toLocaleString(undefined, {maximumFractionDigits: 4}) : '—';
    row.append(label, reading); channelGrid.append(row);
  }
}

function initCurveColorSetup() {
  const rows = $('curve-color-rows');
  rows.replaceChildren();
  for (const [index, key] of overlayParameters.entries()) {
    const row = document.createElement('div'); row.className = 'curve-color-row';
    const label = document.createElement('label');
    const enabled = document.createElement('input'); enabled.type = 'checkbox';
    enabled.checked = key === chartConfig.yAxisChannel || overlayColorSetup.extras.includes(key);
    enabled.disabled = key === chartConfig.yAxisChannel;
    enabled.addEventListener('change', () => {
      overlayColorSetup.extras = overlayParameters.filter(parameter => parameter !== chartConfig.yAxisChannel && rows.querySelector(`[data-parameter="${parameter}"]`)?.checked);
      saveCurveColorSetup();
    });
    enabled.dataset.parameter = key;
    label.append(enabled, document.createTextNode(`Curve No.${index + 1} · ${chartAxisLabel(key)}`));
    const color = document.createElement('input'); color.type = 'color'; color.value = overlayColorSetup.colors[key];
    color.setAttribute('aria-label', `${channelLabel(key)} curve color`);
    color.addEventListener('input', () => { overlayColorSetup.colors[key] = color.value; saveCurveColorSetup(); });
    row.append(label, color); rows.append(row);
  }
}

function saveCurveColorSetup() {
  try { localStorage.setItem('cts-overlay-colors', JSON.stringify(overlayColorSetup)); } catch (_) { /* storage optional */ }
  renderCharts(state || {history: [], config: {}});
}

function openChart() {
  const form = $('chart-form');
  for (const el of form.elements) {
    if (!el.name || !(el.name in chartConfig)) continue;
    if (el.type === 'checkbox') el.checked = !!chartConfig[el.name];
    else el.value = chartConfig[el.name];
  }
  applyIcons(form);
  $('chart-dialog').showModal();
}

function reportRowsFromConfig() {
  const rows = config?.report_template;
  return Array.isArray(rows) && rows.length
    ? rows.map(row => ({item:String(row.item || ''), parameter:String(row.parameter || '')}))
    : structuredClone(DEFAULT_REPORT_TEMPLATE);
}

function renderReportRows(rows) {
  const body = $('report-rows');
  body.replaceChildren();
  const source = rows.slice(0, 50);
  if (!source.length) source.push({item:'', parameter:''});
  source.forEach((row, index) => {
    const tr = document.createElement('tr');
    const number = document.createElement('td'); number.textContent = String(index + 1);
    const itemCell = document.createElement('td');
    const item = document.createElement('input'); item.type = 'text'; item.maxLength = 80; item.value = row.item;
    item.dataset.reportField = 'item'; item.setAttribute('aria-label', `Report item ${index + 1}`);
    const valueCell = document.createElement('td');
    const parameter = document.createElement('input'); parameter.type = 'text'; parameter.maxLength = 240; parameter.value = row.parameter;
    parameter.dataset.reportField = 'parameter'; parameter.setAttribute('aria-label', `Report parameter ${index + 1}`);
    const actions = document.createElement('td');
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'secondary report-delete-row'; remove.textContent = 'Delete';
    remove.setAttribute('aria-label', `Delete report row ${index + 1}`);
    actions.append(remove);
    itemCell.append(item); valueCell.append(parameter); tr.append(number, itemCell, valueCell, actions); body.append(tr);
  });
}

function openReport() {
  renderReportRows(reportRowsFromConfig());
  $('report-dialog').showModal();
}

function collectReportRows() {
  return [...$('report-rows').rows].map(row => ({
    item: row.querySelector('[data-report-field="item"]').value.trim(),
    parameter: row.querySelector('[data-report-field="parameter"]').value.trim(),
  })).filter(row => row.item || row.parameter);
}

function rawReportRows() {
  return [...$('report-rows').rows].map(row => ({
    item:row.querySelector('[data-report-field="item"]').value,
    parameter:row.querySelector('[data-report-field="parameter"]').value,
  }));
}

async function saveReportTemplate() {
  const result = await post('/api/config', {...config, report_template:collectReportRows()});
  if (result.ok) $('report-dialog').close();
}

function updateCommandPreview() {
  const form = $('command-form');
  const control = form.elements.namedItem('control_channel').value;
  const aim = form.elements.namedItem('aim_channel').value;
  $('command-speed-unit').textContent = `(${controlUnits[control]})`;
  $('command-aim-unit').textContent = aim === 'load' ? '(N per cable)' : `(${aimUnits[aim]})`;
  const target = Number(form.elements.namedItem('target_n').value);
  $('command-total').textContent = aim === 'load' && Number.isFinite(target) ? `Load increase from LOT start: ${target * config.cable_quantity} N total (${target} N per cable)` : '';
}

function openCommand(row) {
  editingStageRow = row;
  const stage = row ? row.stageValue : normalizeStage({type:'target_load', speed_n_s:10, target_n:100, hold_s:30});
  const form = $('command-form');
  for (const field of form.elements) {
    if (!field.name || !(field.name in stage)) continue;
    if (field.name === 'detect_break') field.value = stage.detect_break === null ? 'unknown' : stage.detect_break ? 'on' : 'off';
    else if (field.type === 'checkbox') field.checked = stage[field.name];
    else field.value = stage[field.name];
  }
  updateCommandPreview();
  $('command-dialog').showModal();
}

function collectStages() { return [...$('stages-body').rows].map(row => row.stageValue); }

document.addEventListener('DOMContentLoaded', () => {
  applyIcons(); applyIcons($('notice'));
  renderCharts(state || {history: [], config: {}});
  document.documentElement.dataset.theme = localStorage.getItem('cts-theme') || 'light';
  updateThemeIcon(); updateClock(); setInterval(updateClock, 1000);
  $('theme-btn').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('cts-theme', next);
    updateThemeIcon();
    if (state) renderCharts(state);
  });
  $('logout-btn').addEventListener('click', async () => {
    try {
      await fetch('/api/logout', {
        method: 'POST',
        headers: {'Content-Type':'application/json','X-CTS-Token':token},
        body: '{}',
      });
    } finally {
      window.location.replace('/');
    }
  });
  $('fullscreen-btn').addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  });
  const fileMenu = $('file-menu');
  $('open-data-btn').addEventListener('click', () => {
    fileMenu.open = false;
    $('open-data-input').click();
  });
  $('open-data-input').addEventListener('change', event => {
    const file = event.currentTarget.files?.[0];
    if (file) openTestData(file);
    event.currentTarget.value = '';
  });
  $('save-data-btn').addEventListener('click', () => {
    fileMenu.open = false;
    saveTestData();
  });
  $('print-chart-btn').addEventListener('click', async () => {
    fileMenu.open = false;
    const saved = await downloadExcelReport({preventDefault(){}, currentTarget:{download:'tensiopilot_overlay_chart.xlsx'}});
    if (saved) notice('Overlay chart and its data downloaded as an Excel workbook');
  });
  $('open-method-btn').addEventListener('click', () => {
    fileMenu.open = false;
    $('open-method-input').click();
  });
  $('open-method-input').addEventListener('change', event => {
    const file = event.currentTarget.files?.[0];
    if (file) openTestMethod(file);
    event.currentTarget.value = '';
  });
  $('save-method-btn').addEventListener('click', () => {
    fileMenu.open = false;
    saveTestMethod();
  });
  document.addEventListener('click', event => {
    if (fileMenu.open && !fileMenu.contains(event.target)) fileMenu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && fileMenu.open) fileMenu.open = false;
  });
  $('lot-filter').addEventListener('input', () => renderLotRows(config || {}, state && state.values));
  $('clear-lot-results-btn').addEventListener('click', clearCurrentLotResults);
  $('lot-rows-body').addEventListener('change', async event => {
    const input = event.target.closest('[data-lot-od-index]');
    if (!input) return;
    const value = Number(input.value);
    if (!input.value.trim() || !Number.isFinite(value) || value < 0 || value > 1000000) {
      notice('Enter an outer diameter between 0 and 1,000,000 mm', true);
      input.value = Number.isFinite(config?.lot_od_values?.[Number(input.dataset.lotOdIndex)])
        ? String(config.lot_od_values[Number(input.dataset.lotOdIndex)])
        : String(config?.out_diameter_mm ?? 0);
      return;
    }
    const diameters = Array.from({length:50}, (_, index) => {
      const saved = config?.lot_od_values?.[index];
      return Number.isFinite(saved) ? saved : Number(config?.out_diameter_mm) || 0;
    });
    diameters[Number(input.dataset.lotOdIndex)] = value;
    const result = await post('/api/config', {...config, lot_od_values:diameters});
    if (!result.ok) renderLotRows(config || {}, state && state.values);
  });
  $('donut-btn').addEventListener('click', () => $('donut-dialog').showModal());
  $('connect-btn').addEventListener('click', () => {
    const intent = readConnectionIntent(); intent.plc = true; saveConnectionIntent(intent);
    post('/api/connect');
  });
  $('disconnect-btn').addEventListener('click', () => {
    saveConnectionIntent({}); post('/api/disconnect');
  });
  $('online-btn').addEventListener('click', () => {
    const intent = readConnectionIntent(); intent.measurements = true; saveConnectionIntent(intent);
    post('/api/controller/online');
  });
  $('offline-btn').addEventListener('click', () => {
    const intent = readConnectionIntent(); delete intent.measurements; saveConnectionIntent(intent);
    post('/api/controller/offline');
  });
  $('halt-btn').addEventListener('click', () => {
    if (activeCalibrationRun) { finishCalibrationRun('Stopped manually'); return; }
    if (calibrationLotFlow) stopCalibrationLotFlow('LOT calibration stopped manually');
    post('/api/command', {name:'halt'});
  });
  $('servo-on-btn').addEventListener('click', () => {
    post('/api/command', {name:'servo_on'});
  });
  $('servo-off-btn').addEventListener('click', () => {
    post('/api/command', {name:'servo_off'});
  });
  $('test-toggle-btn').addEventListener('click', () => {
    if (!state || !state.connected) return;
    post('/api/command', {name: state.servo === true ? 'test_off' : 'test_on'});
  });
  $('jog-forward-btn').addEventListener('click', () => jog('jog_up'));
  $('jog-backward-btn').addEventListener('click', () => jog('jog_down'));
  $('jog-stop-btn').addEventListener('click', () => {
    post('/api/command', {name:'halt', channel:jogChannel});
  });
  $('donut-forward-btn').addEventListener('click', () => donutJog('jog_up'));
  $('donut-backward-btn').addEventListener('click', () => donutJog('jog_down'));
  $('donut-stop-btn').addEventListener('click', () => post('/api/command', {name:'halt', channel:jogChannel}));
  $('donut-servo-on-btn').addEventListener('click', () => post('/api/command', {name:'servo_on'}));
  $('donut-servo-off-btn').addEventListener('click', () => post('/api/command', {name:'servo_off'}));
  $('jog-ok-btn').addEventListener('click', applySpeed);
  $('jog-speed').addEventListener('input', () => {
    speedDirty = true;
    $('jog-speed').classList.add('pending-write');
    $('speed-status').textContent = 'Edited — press OK to apply';
  });
  $('disp-zero-btn').addEventListener('click', () => tareChannel('DISP'));
  $('bext-zero-btn').addEventListener('click', () => tareChannel('BEXT'));
  $('load-zero-btn').addEventListener('click', () => tareChannel('LOAD1'));
  $('strain-zero-btn').addEventListener('click', () => tareChannel((config && config.strain_channel) || 'DISP'));
  $('calibration-btn').addEventListener('click', () => $('calibration-dialog').showModal());
  loadCalibrationRows();
  $('calibration-rows').addEventListener('input', event => {
    const input = event.target.closest('[data-cal-field]'); if (!input) return;
    const row = calibrationRows.find(item => item.id === Number(input.dataset.calRow)); if (!row) return;
    row[input.dataset.calField] = input.value; saveCalibrationRows();
  });
  $('calibration-rows').addEventListener('change', event => {
    const input = event.target.closest('[data-cal-field]'); if (!input) return;
    const row = calibrationRows.find(item => item.id === Number(input.dataset.calRow)); if (!row) return;
    row[input.dataset.calField] = input.value; saveCalibrationRows();
  });
  $('calibration-rows').addEventListener('click', event => {
    const action = event.target.closest('[data-cal-action]');
    if (!action || activeCalibrationRun) return;
    const row = calibrationRows.find(item => item.id === Number(action.dataset.calRow));
    if (!row) return;
    if (action.dataset.calAction === 'edit') {
      row.editBackup = {target:row.target, speed:row.speed, direction:row.direction, hold:row.hold};
      row.editing = true;
      renderCalibrationRows();
    } else if (action.dataset.calAction === 'cancel') {
      Object.assign(row, row.editBackup || {});
      row.editBackup = null; row.editing = false;
      saveCalibrationRows();
      renderCalibrationRows();
    } else if (action.dataset.calAction === 'save') {
      const target = Number(row.target), speed = Number(row.speed), hold = Number(row.hold);
      if (!Number.isFinite(target) || !Number.isFinite(speed) || speed <= 0 || !Number.isFinite(hold) || hold < 0) {
        notice('Enter a valid target load, positive speed, and non-negative holding time before saving', true);
        return;
      }
      row.target = String(target); row.speed = String(speed);
      row.editBackup = null; row.editing = false;
      saveCalibrationRows(); renderCalibrationRows();
    } else if (action.dataset.calAction === 'delete') {
      calibrationRows = calibrationRows.filter(item => item.id !== row.id);
      if (!calibrationRows.length) calibrationRows.push(newCalibrationRow());
      saveCalibrationRows(); renderCalibrationRows();
    }
  });
  $('calibration-lot-start-btn').addEventListener('click', startCalibrationLotFlow);
  $('calibration-lot-stop-btn').addEventListener('click', stopCalibrationFromToolbar);
  $('calibration-add-row-btn').addEventListener('click', () => {
    if (calibrationRows.length >= 50) return;
    calibrationRows.push(newCalibrationRow()); saveCalibrationRows(); renderCalibrationRows();
  });
  $('calibration-save-btn').addEventListener('click', () => {
    const invalidIndex = calibrationRows.findIndex(row =>
      String(row.target).trim() === '' || !Number.isFinite(Number(row.target)) || !Number.isFinite(Number(row.speed)) || Number(row.speed) <= 0 ||
      !Number.isFinite(Number(row.hold)) || Number(row.hold) < 0
    );
    if (invalidIndex >= 0) {
      notice(`Program ${invalidIndex + 1} needs a target, positive speed, and valid holding time`, true);
      return;
    }
    saveCalibrationRows();
    notice('Control Setup saved');
  });
  $('calibration-disp-zero-btn').addEventListener('click', () => tareChannel('DISP'));
  $('calibration-bext-zero-btn').addEventListener('click', () => tareChannel('BEXT'));
  $('calibration-load-zero-btn').addEventListener('click', () => tareChannel('LOAD1'));
  $('tare-channel').addEventListener('change', () => { if (state) render(state); });
  $('calibration-strain-zero-btn').addEventListener('click', () => tareChannel((config && config.strain_channel) || 'DISP'));
  $('tare-btn').addEventListener('click', () => tareChannel($('tare-channel').value));
  $('specimen-btn').addEventListener('click', openSpecimen);
  $('edit-specimen-inline').addEventListener('click', openSpecimen);
  $('system-btn').addEventListener('click', () => { updateSystemDetails(); initCurveColorSetup(); $('system-dialog').showModal(); });
  $('testing-folder-form').addEventListener('submit', async event => {
    event.preventDefault();
    await post('/api/testing-folder', {path:$('testing-folder-path').value.trim()});
  });
  $('chart-btn').addEventListener('click', openChart);
  $('overlay-clear-btn').addEventListener('click', clearOverlayGraphs);
  $('overlay-select-all-btn').addEventListener('click', () => setAllOverlayCurvesVisible(true));
  $('overlay-deselect-all-btn').addEventListener('click', () => setAllOverlayCurvesVisible(false));
  $('report-btn').addEventListener('click', openReport);
  $('report-add-row').addEventListener('click', () => {
    const rows = rawReportRows();
    if (rows.length >= 50) return notice('Report templates allow up to 50 rows.', true);
    rows.push({item:'', parameter:''});
    renderReportRows(rows);
  });
  $('report-rows').addEventListener('click', event => {
    const button = event.target.closest('.report-delete-row');
    if (!button) return;
    const rows = rawReportRows();
    rows.splice([...$('report-rows').rows].indexOf(button.closest('tr')), 1);
    renderReportRows(rows);
  });
  $('main-download-excel-btn').addEventListener('click', downloadExcelReport);
  $('report-download')?.addEventListener('click', downloadExcelReport);
  $('report-derive-btn')?.addEventListener('click', () => {
    const rows = collectReportRows();
    const known = new Map([
      ['Company', 'BELDEN'],
      ['MaterialType', '2mm SX SM G657A1 LSZH Cable ylw'],
      ['Operator', 'AB'],
      ['RelativeHumidity', '20'],
      ['Standard', 'GB/T 228-2002'],
    ]);
    rows.forEach(row => { if (!row.parameter && known.has(row.item)) row.parameter = known.get(row.item); });
    renderReportRows(rows);
  });
  $('report-form').addEventListener('submit', async event => {
    event.preventDefault();
    await saveReportTemplate();
  });
  $('chart-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const nextChartConfig = {...chartConfig};
    for (const el of form.elements) {
      if (!el.name || !(el.name in chartConfig)) continue;
      nextChartConfig[el.name] = el.type === 'checkbox' ? el.checked : el.value;
    }
    for (const axis of ['x', 'y']) {
      const min = nextChartConfig[`${axis}Min`];
      const max = nextChartConfig[`${axis}Max`];
      const step = nextChartConfig[`${axis}Step`];
      if ([min, max, step].some(value => value !== '' && !Number.isFinite(Number(value)))) {
        notice(`${axis.toUpperCase()} axis: enter valid numeric bounds and scale.`, true);
        return;
      }
      if (min !== '' && max !== '' && Number(max) <= Number(min)) {
        notice(`${axis.toUpperCase()} axis: Maximum must be greater than Minimum.`, true);
        return;
      }
      if (step !== '' && Number(step) <= 0) {
        notice(`${axis.toUpperCase()} axis: Scale step must be positive, or blank for Auto.`, true);
        return;
      }
    }
    chartConfig = nextChartConfig;
    renderCharts(state || {history: [], config: {}});
    $('chart-dialog').close();
    try { localStorage.setItem('cts-chart-config', JSON.stringify(chartConfig)); } catch (_) { /* storage optional */ }
    notice('Chart setup applied');
    refresh();
  });
  $('specimen-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const next = {...config};
    for (const field of form.elements) {
      if (!field.name) continue;
      next[field.name] = field.type === 'checkbox' ? field.checked : field.type === 'number' ? Number(field.value) : field.value;
    }
    const result = await post('/api/config', next);
    if (result.ok) $('specimen-dialog').close();
  });
  $('lot-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const value = event.currentTarget.elements.namedItem('specimen_lot_id').value.trim();
    if (!value) { notice('Enter a LOT ID', true); return; }
    const result = await post('/api/config', {...config, specimen_lot_id:value});
    if (result.ok) $('lot-dialog').close();
  });
  $('od-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const value = Number(event.currentTarget.elements.namedItem('out_diameter_mm').value);
    if (!Number.isFinite(value) || value < 0) { notice('Enter a valid out diameter', true); return; }
    const result = await post('/api/config', {...config, out_diameter_mm:value});
    if (result.ok) $('od-dialog').close();
  });
  refresh(); setInterval(refresh, 400); setInterval(() => { if (activeCalibrationRun) refresh(); }, 200);
  setInterval(tickCalibration, 100);
  window.addEventListener('resize', () => { if (state) renderCharts(state); });
});

// Calibration is isolated from the live test data and all motion commands.
(() => {
  const el = key => document.getElementById('cells-' + key);
  const dialog = el('dialog');
  if (!dialog || !el('open')) return;
  let openFromLink = new URLSearchParams(window.location.search).get('view') === 'load-cells';
  const normalInfo = el('info').textContent;
  const previewRows = [];
  let manualPreview = false;
  const choices = [...el('choices').querySelectorAll('button')];
  const reads = [...dialog.querySelectorAll('[data-read]')];
  const points = ['zero', 'span', 'reference', 'check', 'expected'];
  const source = () => el('mode').value === 'manual' ? 'manual' : el('order').value;
  const sourceName = {manual:'Manual', high:'40004 · ABCD', low:'40004 · CDAB'};
  const fmtValue = n => Number(n.toPrecision(7)).toString();
  const label = kg => kg.toLocaleString('en-US') + ' kg';
  const channelRows = [...dialog.querySelectorAll('#cells-channel-table tbody tr')];
  let capacity = null, rows = [], busy = false, review = null, wasConnected = false;
  let tableEditMode = false;
  // Temporary baseline for the current reading only. Never sent to the PLC or saved.
  let tareRaw = null;

  function blocked() {
    return !state || state.recording || activeCalibrationRun || calibrationLotFlow ||
      sequence?.running || (state.connected && (state.modbus?.forward || state.modbus?.reverse));
  }

  function message(text, error = false) {
    el('status').textContent = text;
    el('status').classList.toggle('cells-error', error);
  }

  function updateControls() {
    const locked = busy || !!blocked();
    const manual = source() === 'manual';
    const enabled = !locked && el('confirm').checked;
    for (const button of choices) {
      button.disabled = locked;
      button.setAttribute('aria-pressed', Number(button.dataset.kg) === capacity);
    }
    el('confirm').disabled = locked || !capacity;
    el('work').disabled = !enabled;
    const equationReady = enabled && Number.isFinite(el('standard-value').valueAsNumber) &&
      Number.isFinite(el('software-value').valueAsNumber) && Number.isFinite(el('old-input').valueAsNumber);
    el('order-label').hidden = manual;
    el('order').disabled = !state?.connected;
    el('tare').disabled = !enabled || (manual
      ? !Number.isFinite(el('sample').valueAsNumber) : !source() || !state?.connected);
    el('tare').title = manual ? 'Zero the current manual reading' : 'Take a fresh PLC reading and use it as zero';
    for (const button of reads) {
      button.hidden = manual;
      button.disabled = !source() || !state?.connected;
      el(button.dataset.read).readOnly = !manual;
    }
    el('hint').textContent = manualPreview ? 'Enter samples manually. Export the history before closing or refreshing this tab.'
      : manual ? 'Enter raw PLC readings. Manual profiles are stored separately from PLC captures.'
      : !state?.connected ? 'Connect the PLC from the main toolbar for capture, or select Manual entry.'
      : !source() ? 'Confirm word order with your PLC programmer before reading. Each Read button takes one sample.'
      : 'Read each point once the raw signal is stable. Readings are snapshots.';
    el('review').disabled = !equationReady || !source();
    el('save').disabled = !enabled || !review || !el('reviewed').checked;
    el('reset').disabled = busy;
    el('export').disabled = rows.length === 0;
  }

  function invalidate() {
    review = null;
    el('reviewed').checked = false;
    el('approval').hidden = true;
    for (const key of ['factor','measured','error']) el(key).textContent = '—';
    const standard = el('expected').valueAsNumber;
    el('standard').textContent = Number.isFinite(standard) ? fmtValue(standard) + ' N' : '—';
    message('');
  }

  function updateChannelTable() {
    const saved = rows.find(r => r.capacity === capacity && r.source === source());
    let stored = {};
    try { stored = JSON.parse(localStorage.getItem('cts-load-cell-table-' + capacity) || '{}'); } catch (_) { stored = {}; }
    for (const row of channelRows) {
      const channel = row.dataset.channel;
      const cells = row.cells;
      const defaults = {
        range: channel.startsWith('LOAD') && capacity ? String(capacity) : '',
        factor: channel === 'LOAD1' && saved ? fmtValue(saved.factor) : '',
      };
      for (const [index, key] of [[2, 'range'], [3, 'factor']]) {
        let input = cells[index].querySelector('input');
        if (!input) {
          input = document.createElement('input');
          input.type = 'number'; input.step = 'any'; input.dataset.tableKey = key;
          cells[index].replaceChildren(input);
          input.addEventListener('input', () => {
            if (tableEditMode) el('table-save').disabled = false;
          });
        }
        input.value = stored[channel]?.[key] ?? defaults[key];
        input.disabled = !tableEditMode || !capacity;
        input.placeholder = '—';
      }
    }
    el('table-edit').disabled = !capacity || busy;
    el('table-save').disabled = !tableEditMode || !capacity;
  }

  function saveChannelTable() {
    if (!capacity) return;
    const table = {};
    for (const row of channelRows) {
      table[row.dataset.channel] = {
        range: row.cells[2].querySelector('input')?.value || '',
        factor: row.cells[3].querySelector('input')?.value || '',
      };
    }
    localStorage.setItem('cts-load-cell-table-' + capacity, JSON.stringify(table));
    tableEditMode = false;
    updateChannelTable();
    message('Sensor channel table saved for ' + label(capacity) + '.');
  }

  function syncEquationBaseline() {
    const saved = rows.find(r => r.capacity === capacity && r.source === source());
    if (!Number.isFinite(el('old-input').valueAsNumber) || el('old-input').dataset.auto === 'true') {
      el('old-input').value = saved ? fmtValue(saved.factor) : '1';
      el('old-input').dataset.auto = 'true';
    }
    updateChannelTable();
  }

  function calculateEquationPreview() {
    const standard = el('standard-value').valueAsNumber;
    const software = el('software-value').valueAsNumber;
    const oldFactor = el('old-input').valueAsNumber;
    const factor = standard > 0 && software > 0 && oldFactor > 0 ? standard / software * oldFactor : NaN;
    el('new-coefficient').textContent = Number.isFinite(factor) ? fmtValue(factor) : '—';
    el('factor').textContent = Number.isFinite(factor) ? fmtValue(factor) : '—';
    el('measured').textContent = Number.isFinite(standard) ? fmtValue(standard) + ' N' : '—';
    el('error').textContent = standard > 0 && Number.isFinite(software)
      ? fmtValue((software - standard) / standard * 100) + '%' : '—';
    updateControls();
  }

  function preview() {
    const saved = rows.find(r => r.capacity === capacity && r.source === source());
    const ready = el('confirm').checked && !!source();
    el('preview').hidden = !ready;
    el('old').textContent = saved ? fmtValue(saved.factor) : ready ? 'None saved' : '—';
    const raw = el('sample').valueAsNumber;
    const unit = saved ? ' N' : ' raw';
    const value = (raw - (tareRaw ?? saved?.zero ?? 0)) * (saved?.factor ?? 1);
    el('force').textContent = Number.isFinite(value) ? fmtValue(value) + unit : '—';
    el('force').title = saved ? 'Saved ' + new Date(saved.saved).toLocaleString() : 'Uncalibrated raw units';
    el('untare').hidden = tareRaw === null;
    el('tare-info').classList.toggle('tared', tareRaw !== null);
    const basis = saved ? 'Using the saved coefficient.' : 'No saved coefficient. Readings are in raw units.';
    const status = tareRaw === null ? 'Tare applies only to this display.'
      : 'Tare active at ' + fmtValue(tareRaw) + ' raw. Calibration points are unchanged.';
    el('tare-info').textContent = basis + ' ' + status;
  }

  function clearInputs() {
    tareRaw = null;
    for (const key of [...points,'sample']) el(key).value = '';
    el('standard-value').value = '';
    el('software-value').value = '';
    el('new-coefficient').textContent = '—';
    el('old-input').dataset.auto = 'true';
    invalidate();
    syncEquationBaseline();
    preview();
    updateControls();
  }

  function selectCell(kg, persist = false) {
    capacity = kg;
    if (persist && kg) {
      config.load_cell_capacity_kg = kg;
      post('/api/config', {...config, load_cell_capacity_kg: kg}, true).catch(() => {});
    }
    el('confirm').checked = false;
    el('confirm-text').textContent = kg ? 'I confirm the ' + label(kg) + ' cell is physically connected to the M02.'
      : 'Choose a cell above to confirm its connection.';
    clearInputs();
    syncEquationBaseline();
  }

  function showHistory(records) {
    // Derive the previous coefficient in save order, including older history files.
    const prior = new Map();
    rows = records.map(r => {
      const key = r.capacity + '/' + r.source;
      const previous = prior.get(key);
      prior.set(key, r.factor);
      return {...r, previous};
    }).reverse();
    for (const button of choices) {
      const last = rows.find(r => r.capacity === Number(button.dataset.kg));
      button.querySelector('small').textContent = last ? sourceName[last.source] + ' · ' + new Date(last.saved).toLocaleDateString() : 'No profile saved';
    }
    el('rows').replaceChildren();
    for (const r of rows) {
      const tr = el('rows').insertRow();
      for (const v of [new Date(r.saved).toLocaleString(), r.capacity, sourceName[r.source],
        r.zero ?? '—', r.previous == null ? '—' : fmtValue(r.previous), fmtValue(r.factor),
        fmtValue(r.expected ?? r.standard_value), fmtValue(r.measured), fmtValue(r.error) + '%']) tr.insertCell().textContent = v;
    }
    if (!rows.length) el('rows').insertRow().insertCell().textContent = 'No saved calibrations';
    syncEquationBaseline();
    preview();
  }

  function inputs() {
    return {capacity, confirmed:el('confirm').checked, source:source(),
      equation_mode:true,
      standard_value:el('standard-value').valueAsNumber,
      software_value:el('software-value').valueAsNumber,
      old_coefficient:el('old-input').valueAsNumber,
      ...Object.fromEntries(points.map(k => [k, el(k).valueAsNumber]))};
  }

  // A running pre-upgrade server can serve the latest app.js before its next restart.
  // Keep practice data in this tab only. Never substitute it for saved PLC profiles.
  function previewResult(action, body) {
    if (action === 'history') return {ok:true, rows:previewRows};
    const {capacity, source, confirmed, zero, span, reference, check, expected} = body;
    if (body.equation_mode === true && confirmed && ['review','save'].includes(action)) {
      const standard = Number(body.standard_value), software = Number(body.software_value), oldFactor = Number(body.old_coefficient);
      if (!(standard > 0 && software > 0 && oldFactor > 0)) throw new Error('Enter positive standard value, software value and old coefficient.');
      const factor = standard / software * oldFactor;
      const result = {...body, factor, measured:standard, error:(software - standard) / standard * 100};
      if (action === 'save') previewRows.push({...result, saved:new Date().toISOString()});
      return {ok:true, rows:previewRows, result};
    }
    if (source !== 'manual' || !confirmed || !['review','save'].includes(action))
      throw new Error('Only manual preview is available until the dashboard restarts.');
    if (![zero,span,reference,check,expected].every(Number.isFinite) ||
        !(expected > 0 && expected < reference && reference <= capacity * 9.80665))
      throw new Error('Enter all readings and a positive check value below the span within the cell rating.');
    const factor = reference / (span - zero);
    const measured = (check - zero) * factor;
    const error = (measured - expected) / expected * 100;
    if (!factor || ![factor,measured,error].every(Number.isFinite))
      throw new Error('Enter distinct zero and span readings within range.');
    const result = {...body, factor, measured, error};
    if (action === 'save') previewRows.push({...result, saved:new Date().toISOString()});
    return {ok:true, rows:previewRows, result};
  }

  async function calibrationRequest(action, body) {
    if (!manualPreview) {
      const response = await fetch('/api/load-cells', {
        method:'POST', headers:{'Content-Type':'application/json','X-CTS-Token':token},
        body:JSON.stringify({...body, action, reviewed:el('reviewed').checked})
      });
      if (response.status !== 404 || action !== 'history') return response.json();
      manualPreview = true;
      el('mode').value = 'manual';
      el('mode').disabled = true;
      el('info').textContent = 'Manual preview only. The running server needs a restart for PLC readings and permanent profiles. Changes stay in this tab.';
      el('save').textContent = 'Save in tab';
    }
    return previewResult(action, body);
  }

  async function request(action, target, tare = false) {
    if (busy || (action !== 'history' && blocked())) return;
    const body = inputs();
    if (action === 'save' && (review !== JSON.stringify(body) || !el('reviewed').checked)) return;
    if (action === 'read') {
      el(target).value = '';
      if (target === 'sample') preview();
      else invalidate();
    }
    busy = true;
    updateControls();
    message('Working…');
    try {
      const reply = await calibrationRequest(action, body);
      if (!reply.ok) throw new Error(reply.message);
      if (!dialog.open) return;
      message('');
      if (action === 'history') showHistory(reply.rows);
      if (action === 'read' && !blocked() && el('confirm').checked) {
        if (!Number.isFinite(reply.raw)) throw new Error('The PLC did not return a valid reading.');
        el(target).value = reply.raw;
        if (tare) tareRaw = reply.raw;
        preview();
        message((tare ? 'Tared' : 'Captured ' + target) + ' at ' + new Date().toLocaleTimeString() + '.');
      }
      if (action === 'review' && el('confirm').checked) {
        review = JSON.stringify(body);
        el('factor').textContent = fmtValue(reply.result.factor);
        el('measured').textContent = fmtValue(reply.result.measured) + ' N';
        el('error').textContent = fmtValue(reply.result.error) + '%';
        el('approval').hidden = false;
        message('Check the error before saving. The dashboard does not assign a pass or fail.');
      }
      if (action === 'save') {
        showHistory(reply.rows);
        clearInputs();
        message((manualPreview ? 'Saved in this tab only. ' : 'Saved ') + label(body.capacity) + ' · ' + sourceName[body.source] + '. Use a new reading to check the saved profile.');
      }
    } catch (error) {
      message(error instanceof TypeError ? 'Could not reach the dashboard. Check the server and reopen Load Cells.' : error.message, true);
    } finally {
      busy = false;
      updateControls();
    }
  }

  el('open').addEventListener('click', () => {
    if (busy) return notice('Wait for the current calibration request to finish.', true);
    if (dialog.open) return;
    openFromLink = false;
    wasConnected = !!state?.connected;
    manualPreview = false;
    el('info').textContent = normalInfo;
    el('save').textContent = 'Save profile';
    el('mode').disabled = false;
    el('mode').value = 'plc';
    el('order').value = '';
    el('log').open = false;
    tableEditMode = false;
    showHistory([]);
    selectCell(Number(config?.load_cell_capacity_kg) || null);
    dialog.showModal();
    request('history');
  });
  el('table-edit').addEventListener('click', () => {
    if (!capacity) return;
    tableEditMode = true;
    updateChannelTable();
    el('table-save').disabled = false;
  });
  el('table-save').addEventListener('click', saveChannelTable);
  for (const button of choices) button.addEventListener('click', () => selectCell(Number(button.dataset.kg), true));
  for (const key of ['mode','order','confirm']) el(key).addEventListener('change', clearInputs);
  for (const key of points) el(key).addEventListener('input', () => { invalidate(); updateControls(); });
  for (const key of ['standard-value','software-value']) el(key).addEventListener('input', calculateEquationPreview);
  el('old-input').addEventListener('input', () => { el('old-input').dataset.auto = 'false'; calculateEquationPreview(); });
  el('equation-calculate').addEventListener('click', () => {
    calculateEquationPreview();
    const standard = el('standard-value').valueAsNumber;
    const software = el('software-value').valueAsNumber;
    const oldFactor = el('old-input').valueAsNumber;
    if (!(standard > 0 && software > 0 && oldFactor > 0)) {
      message('Enter positive Standard value, Software value and Old coefficient.', true);
      return;
    }
    if (!el('review').disabled) request('review');
    else message('New coefficient calculated. Select and confirm the load cell to save it.');
  });
  for (const button of reads) button.addEventListener('click', () => request('read', button.dataset.read));
  el('sample').addEventListener('input', () => { preview(); updateControls(); });
  el('tare').addEventListener('click', () => {
    if (busy || blocked() || !el('confirm').checked || !source()) return;
    if (source() !== 'manual') return request('read', 'sample', true);
    const raw = el('sample').valueAsNumber;
    if (!Number.isFinite(raw)) return;
    tareRaw = raw;
    preview();
    message('');
  });
  el('untare').addEventListener('click', () => {
    tareRaw = null;
    preview();
    message('Tare cleared.');
  });
  el('reviewed').addEventListener('change', updateControls);
  el('review').addEventListener('click', () => request('review'));
  el('save').addEventListener('click', () => request('save'));
  el('reset').addEventListener('click', clearInputs);
  el('export').addEventListener('click', () => {
    const lines = ['Time UTC,Capacity kg,Source,Raw zero,Raw span,Span standard value (N),Old coefficient,New coefficient,Raw check,Standard value (N),Software value (N),Error %'];
    for (const r of rows) lines.push([r.saved,r.capacity,sourceName[r.source],r.zero ?? '',r.span ?? '',r.reference ?? r.standard_value ?? '',
      r.previous,r.factor,r.check ?? '',r.expected ?? r.software_value ?? '',r.measured,r.error].join(','));
    const link = document.createElement('a');
    link.download = 'load-cell-calibration.csv';
    link.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], {type:'text/csv;charset=utf-8'}));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  window.updateLoadCellDialog = () => {
    if (openFromLink && state) el('open').click();
    if (!dialog.open) return;
    if (blocked() || (wasConnected && !state?.connected && source() !== 'manual')) {
      el('order').value = '';
      selectCell(null);
      message('Calibration paused. Check the PLC connection and finish any motion or recording.', true);
    }
    wasConnected = !!state?.connected;
    updateControls();
  };
})();

// Compact calibration demo shown in the Load Cells page.
(() => {
  const $demo = id => document.getElementById(id);
  const dialog = document.getElementById('cells-dialog');
  if (!dialog || !$demo('demo-calculate')) return;
  const choices = [...dialog.querySelectorAll('[data-demo-cell]')];
  const channelByCapacity = {'2000':'LOAD1','250':'LOAD2','50':'LOAD3'};
  let capacity = '2000';
  let liveForce = 1800;
  let calculated = 1.09;
  const format = value => Number(value).toFixed(4);
  const step = index => [...dialog.querySelectorAll('.cells-demo-steps li')].forEach((item, i) => {
    item.classList.toggle('active', i === index);
    item.classList.toggle('complete', i < index);
  });
  function calculate() {
    const standard = $demo('demo-standard').valueAsNumber;
    const captured = $demo('demo-captured').valueAsNumber;
    const old = $demo('demo-old-coefficient').valueAsNumber;
    if (!(Number.isFinite(standard) && standard > 0 && Number.isFinite(captured) && captured !== 0 && Number.isFinite(old) && old > 0)) {
      $demo('demo-message').textContent = 'Enter a positive standard force, a nonzero captured force, and an old coefficient.';
      calculated = NaN;
      $demo('demo-new-coefficient').textContent = '—';
      return false;
    }
    calculated = standard / captured * old;
    $demo('demo-equation').textContent = `${standard} ÷ ${captured} × ${format(old)} = ${format(calculated)}`;
    $demo('demo-new-coefficient').textContent = format(calculated);
    $demo('demo-message').textContent = '';
    step(1);
    return true;
  }
  choices.forEach(button => button.addEventListener('click', () => {
    capacity = button.dataset.demoCell;
    choices.forEach(choice => {
      choice.classList.toggle('selected', choice === button);
      choice.setAttribute('aria-pressed', String(choice === button));
    });
    const channel = channelByCapacity[capacity];
    $demo('demo-save').textContent = `Save coefficient for ${channel.replace('LOAD','LOAD-')}`;
    const saved = localStorage.getItem(`cts-demo-coefficient-${channel}`);
    $demo(`demo-factor-${channel}`).textContent = saved || '—';
    $demo('demo-old-coefficient').value = saved || '1.0000';
    calculated = NaN;
    $demo('demo-new-coefficient').textContent = '—';
    $demo('demo-message').textContent = '';
    step(0);
  }));
  $demo('demo-capture').addEventListener('click', () => {
    $demo('demo-captured').value = String(liveForce);
    $demo('demo-message').textContent = 'Live force captured.';
    step(0);
  });
  $demo('demo-calculate').addEventListener('click', calculate);
  $demo('demo-save').addEventListener('click', () => {
    if (!Number.isFinite(calculated) && !calculate()) return;
    const channel = channelByCapacity[capacity];
    localStorage.setItem(`cts-demo-coefficient-${channel}`, format(calculated));
    localStorage.removeItem(`cts-demo-cleared-${channel}`);
    $demo(`demo-factor-${channel}`).textContent = format(calculated);
    $demo('demo-message').textContent = `Coefficient saved for ${channel.replace('LOAD','LOAD-')}.`;
    step(2);
  });
  $demo('demo-verify').addEventListener('click', () => {
    if (!Number.isFinite(calculated) && !calculate()) return;
    $demo('demo-message').textContent = 'Verification ready. Apply the reference load to verify this coefficient.';
    step(3);
  });
  for (const id of ['demo-standard','demo-captured','demo-old-coefficient']) $demo(id).addEventListener('input', () => { calculated = NaN; });
  dialog.querySelectorAll('[data-demo-clear]').forEach(button => button.addEventListener('click', () => {
    const channel = button.dataset.demoClear;
    localStorage.removeItem(`cts-demo-coefficient-${channel}`);
    localStorage.setItem(`cts-demo-cleared-${channel}`, '1');
    $demo(`demo-factor-${channel}`).textContent = '—';
    if (channelByCapacity[capacity] === channel) {
      $demo('demo-old-coefficient').value = '1.0000';
      $demo('demo-new-coefficient').textContent = '—';
      calculated = NaN;
      step(0);
    }
    $demo('demo-message').textContent = `Coefficient cleared for ${channel.replace('LOAD','LOAD-')}.`;
  }));
  window.updateCellsDemo = snapshot => {
    const connected = snapshot.connected === true && Number.isFinite(Number(snapshot.modbus?.load));
    liveForce = connected ? Number(snapshot.modbus.load) : 1800;
    $demo('demo-live-force').textContent = new Intl.NumberFormat('en-US', {maximumFractionDigits:0}).format(liveForce);
    $demo('cells-demo-connection').textContent = connected ? 'PLC connected · M02 online' : 'Demo data · PLC offline';
  };
  for (const capacityKg of Object.keys(channelByCapacity)) {
    const channel = channelByCapacity[capacityKg];
    const saved = localStorage.getItem(`cts-demo-coefficient-${channel}`);
    if (saved) $demo(`demo-factor-${channel}`).textContent = saved;
    else if (localStorage.getItem(`cts-demo-cleared-${channel}`)) $demo(`demo-factor-${channel}`).textContent = '—';
  }
  calculate();
})();

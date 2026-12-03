// Baja Cutting Tool: desktop shell
'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');

app.setAppUserModelId('com.baja.cuttingtool');

// ---- logging: %APPDATA%\Baja Cutting Tool\logs ----
const LOG_DIR = path.join(app.getPath('userData'), 'logs');
try { fs.mkdirSync(LOG_DIR, { recursive: true }); } catch (e) { /* ignore */ }
const LOG = path.join(LOG_DIR, 'main.log');
try { if (fs.statSync(LOG).size > 2e6) fs.renameSync(LOG, LOG + '.old'); } catch (e) { /* first run */ }
function log(...a) {
  const line = new Date().toISOString() + ' ' + a.map(x => x instanceof Error ? (x.stack || x.message) : typeof x === 'string' ? x : JSON.stringify(x)).join(' ') + '\n';
  try { fs.appendFileSync(LOG, line); } catch (e) { /* ignore */ }
}
// Chromium's own log (GPU, renderer, sandbox problems) goes next to it
app.commandLine.appendSwitch('enable-logging', 'file');
app.commandLine.appendSwitch('log-file', path.join(LOG_DIR, 'chromium.log'));
log('---- start', app.getVersion(), 'electron', process.versions.electron, process.platform, require('os').release(), 'argv', process.argv);
process.on('uncaughtException', (e) => {
  log('uncaughtException', e);
  try { dialog.showErrorBox('Baja Cutting Tool hit a problem', String(e && e.stack || e) + '\n\nLog: ' + LOG); } catch (_) { /* ignore */ }
});
process.on('unhandledRejection', (e) => log('unhandledRejection', e));
app.on('child-process-gone', (_e, d) => log('child-process-gone', d));
app.on('render-process-gone', (_e, _wc, d) => log('render-process-gone', d));
const OPENABLE = /\.(fcm|svg|json|baja)$/i;
const BAR = 46;
const CUSTOM_BAR = process.platform === 'win32';
let win = null;
let pending = []; // files asked for before the page was ready
let pageReady = false;

if (!app.requestSingleInstanceLock()) { log('another copy is already running; handing over and quitting'); app.quit(); }
else {
  app.on('second-instance', (_e, argv) => {
    queueFiles(argv.slice(1));
    log('second-instance', argv);
    if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
  });
  app.whenReady().then(start);
}

function queueFiles(args) {
  const files = args.filter(a => a && !a.startsWith('-') && OPENABLE.test(a) && fs.existsSync(a));
  if (!files.length) return;
  pending.push(...files);
  flush();
}
function flush() {
  if (!win || !pageReady || !pending.length) return;
  const list = [];
  for (const f of pending.splice(0)) {
    try { list.push({ name: path.basename(f), bytes: fs.readFileSync(f) }); } catch (e) { /* skip unreadable */ }
  }
  if (list.length) win.webContents.send('baja:open-files', list);
}

// ---- window position memory ----
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadState() {
  try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (e) { return { width: 1440, height: 900 }; }
}
function saveState() {
  if (!win) return;
  try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() })); } catch (e) { /* ignore */ }
}

function toHex(c) {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || '');
  if (!m) return /^#[0-9a-f]{6}$/i.test(c || '') ? c : null;
  return '#' + [m[1], m[2], m[3]].map(n => (+n).toString(16).padStart(2, '0')).join('');
}

function start() {
  log('app ready');
  Menu.setApplicationMenu(null);
  nativeTheme.themeSource = 'dark';
  const st = loadState();
  win = new BrowserWindow({
    x: st.x, y: st.y, width: st.width || 1440, height: st.height || 900,
    minWidth: 900, minHeight: 600,
    title: 'Baja Cutting Tool',
    backgroundColor: '#14171a',
    icon: path.join(__dirname, 'icon.png'),
    show: false,
    // Windows: the app's own dark top bar doubles as the title bar.
    // Linux: keep the desktop's normal title bar; window managers differ too much for a custom one.
    ...(CUSTOM_BAR ? { titleBarStyle: 'hidden', titleBarOverlay: { color: '#14171a', symbolColor: '#eceff2', height: BAR } } : { autoHideMenuBar: true }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      additionalArguments: ['--baja-version=' + app.getVersion(), '--baja-bar=' + (CUSTOM_BAR ? 'custom' : 'native')],
      contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false,
      devTools: !app.isPackaged || process.argv.includes('--devtools'),
    },
  });
  if (st.maximized) win.maximize();
  win.once('ready-to-show', () => { log('ready-to-show'); win.show(); });
  setTimeout(() => { if (win && !win.isVisible()) { log('ready-to-show never came; showing anyway'); win.show(); } }, 4000);
  win.webContents.on('did-fail-load', (_e, code, desc, url) => log('did-fail-load', code, desc, url));
  win.webContents.on('console-message', (_e, level, msg, line, src) => { if (level >= 3) log('page error:', msg, src + ':' + line); });
  win.on('close', saveState);
  win.on('closed', () => { win = null; });

  // links open in the normal browser; the app itself never navigates away
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (url !== win.webContents.getURL()) { e.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); }
  });
  // plain downloads (fallback path) go through the Windows save dialog
  win.webContents.session.on('will-download', (_e, item) => {
    item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('documents'), item.getFilename()) });
  });
  // allow the local fonts list, refuse anything else unusual
  win.webContents.session.setPermissionRequestHandler((_wc, perm, cb) => cb(['local-fonts', 'clipboard-read', 'clipboard-sanitized-write', 'fileSystem'].includes(perm)));
  win.webContents.session.setPermissionCheckHandler((_wc, perm) => ['local-fonts', 'clipboard-read', 'clipboard-sanitized-write', 'fileSystem'].includes(perm));

  // the app never needs the internet: refuse anything that isn't a local file or in-memory data
  win.webContents.session.webRequest.onBeforeRequest((d, cb) => {
    if (/^(file|data|blob|devtools|chrome-extension):/i.test(d.url)) return cb({});
    log('blocked network request', d.url.slice(0, 160)); cb({ cancel: true });
  });
  win.webContents.on('did-finish-load', () => { pageReady = true; flush(); });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F12' && process.argv.includes('--devtools')) win.webContents.toggleDevTools();
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  queueFiles(process.argv.slice(app.isPackaged ? 1 : 2));
}

// ---- bridge ----
let lastDir = null;
ipcMain.handle('baja:save-file', async (_e, name, desc, exts, bytes) => {
  const r = await dialog.showSaveDialog(win, {
    defaultPath: path.join(lastDir || app.getPath('documents'), name),
    filters: [{ name: desc || 'File', extensions: exts && exts.length ? exts : ['*'] }, { name: 'All files', extensions: ['*'] }],
  });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, Buffer.from(bytes));
  lastDir = path.dirname(r.filePath);
  return r.filePath;
});
ipcMain.handle('baja:save-folder', async (_e, files) => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose a folder (your USB stick, for example)', defaultPath: lastDir || app.getPath('documents'),
    properties: ['openDirectory', 'createDirectory'],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const dir = r.filePaths[0];
  for (const f of files) fs.writeFileSync(path.join(dir, path.basename(f.name)), Buffer.from(f.bytes));
  lastDir = dir;
  return dir;
});
ipcMain.on('baja:titlebar', (_e, bg, fg) => {
  const c = toHex(bg), s = toHex(fg);
  if (CUSTOM_BAR && win && c && s) { try { win.setTitleBarOverlay({ color: c, symbolColor: s, height: BAR }); win.setBackgroundColor(c); } catch (e) { /* not supported on this OS */ } }
});
ipcMain.handle('baja:info', () => ({ version: app.getVersion(), platform: process.platform }));
app.on('window-all-closed', () => app.quit());

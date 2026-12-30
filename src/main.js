const { app, BrowserWindow, globalShortcut, ipcMain, dialog, desktopCapturer, screen, shell } = require('electron');
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
let win;
// Même dossier de données que les versions précédentes, pour garder les lineups
app.setPath('userData', path.join(app.getPath('appData'), 'lineup-overlay'));
const dir = () => app.getPath('userData');
const db = () => path.join(dir(), 'lineups.json');

// API Windows standard sur les fenêtres : aucun accès au jeu ni à sa mémoire
const user32 = require('koffi').load('user32.dll');
const GetForegroundWindow = user32.func('void * __stdcall GetForegroundWindow()');
const SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(void *h)');
const GetWindowTextW = user32.func('int __stdcall GetWindowTextW(void *h, _Out_ uint8_t *buf, int max)');
const SetWindowPos = user32.func('bool __stdcall SetWindowPos(void *h, intptr_t after, int x, int y, int w, int h2, uint32_t flags)');
const ShowWindow = user32.func('bool __stdcall ShowWindow(void *h, int cmd)');
const GetAsyncKeyState = user32.func('int16_t __stdcall GetAsyncKeyState(int key)');
let watcher, altWatcher, recording = false; // recording : un raccourci est en cours de saisie dans les options
function isGame(h) {
  if (!h) return false;
  const buf = Buffer.alloc(512);
  return buf.toString('utf16le', 0, GetWindowTextW(h, buf, 256) * 2).trim() === 'VALORANT';
}
const inGame = () => isGame(GetForegroundWindow());
const shown = () => !win.isDestroyed() && win.isVisible() && !win.isMinimized();
const handle = (w = win) => w.getNativeWindowHandle().readBigInt64LE();
// Change l'ordre d'affichage sans déplacer la fenêtre ni prendre le focus
const TOPMOST = -1, NORMAL = -2;
const place = (after, w) => SetWindowPos(handle(w), after, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
let peeking = false, back = null; // back : fenêtre à retrouver quand on masque
// Alt+D : fenêtre classique, ramenée devant tout puis libre de passer derrière au prochain clic ailleurs
function show() {
  if (!win.isFocused()) back = GetForegroundWindow();
  peeking = panelOn = mapOn = false;
  if (win.isMinimized()) win.restore();
  place(TOPMOST); place(NORMAL);
  win.show(); win.focus();
}
// Alt+S : reste au-dessus du jeu en lui laissant le focus : pas d'alt-tab, mais la souris reste au jeu
function peek() {
  peeking = true;
  const front = back = GetForegroundWindow();
  if (!shown()) ShowWindow(handle(), 4); // SW_SHOWNOACTIVATE
  place(TOPMOST);
  if (front && win.isFocused()) SetForegroundWindow(front); // sécurité si Windows a quand même activé l'overlay
}
function hide() {
  // Rendre le focus à la fenêtre précédente, puis réduire sans rien activer (SW_SHOWMINNOACTIVE) :
  // après une réduction normale, le prochain Alt+S prendrait le focus au jeu
  if (!win.isFocused() || (back && SetForegroundWindow(back))) ShowWindow(handle(), 7);
  else win.minimize();
}
// Panneau compact : la lineup choisie en jeu, dans un coin, sans focus et traversé par la souris
let panel, panelOn = false, panelHas = false; // panelHas : une lineup est prête à être rappelée avec Alt+S
function panelBounds() {
  const { x, y, width, height } = screen.getPrimaryDisplay().bounds, w = Math.round(width * .26);
  return { x: x + width - w - Math.round(width * .01), y: y + Math.round(height * .19), width: w, height: Math.round(height * .72) };
}
// Vignette de la map : la map de l'overlay, recopiée dans un coin et filtrée au clavier
let mapWin, mapOn = false, mapReady = false; // mapReady : la copie à jour est affichable
function mapBounds() {
  const { x, y, width, height } = screen.getPrimaryDisplay().bounds, w = Math.round(Math.min(width * .34, height * .61));
  return { x: x + width - w - Math.round(width * .01), y: y + Math.round(height * .16), width: w, height: Math.round(height * .78) };
}
// Vignette sans focus, visible seulement quand le jeu est au premier plan
function float(w, on, bounds) {
  if (on && inGame()) {
    if (!w.isVisible()) { w.setBounds(bounds()); w.showInactive(); }
    place(TOPMOST, w);
  } else if (w.isVisible()) w.hide();
}
function syncPanel() {
  float(panel, panelOn && !creation, panelBounds);
  float(mapWin, mapOn && mapReady && !creation, mapBounds);
}
ipcMain.on('mapView', (_, v) => mapWin.webContents.send('mapView', v));
ipcMain.on('mapReady', () => { mapReady = true; syncPanel(); });
// Screens en attente, en bas à gauche pendant le mode création
let tray, pending = false;
function trayBounds() {
  const { x, y, width, height } = screen.getPrimaryDisplay().bounds, h = Math.round(height * .08);
  return { x: x + Math.round(width * .012), y: y + Math.round(height * .92) - h, width: Math.round(width * .3), height: h };
}
function sendQueue() {
  if (!tray || tray.isDestroyed()) return;
  const q = queue();
  pending = q.length > 0;
  tray.webContents.send('queue', q, keys);
  syncTray();
}
function syncTray() { float(tray, creation && pending, trayBounds); }
ipcMain.handle('panel', (_, l) => {
  if (creation || !isGame(back)) return false;
  panel.webContents.send('panel', l);
  hide();
  return true;
});
ipcMain.on('panelReady', () => { panelOn = panelHas = true; syncPanel(); syncKeys(); });
const actions = {
  overlay: () => { if (shown() && win.isFocused()) hide(); else if (shown() || inGame()) show(); },
  panel: () => {
    const map = mapOn; mapOn = false; // la vignette de la lineup prend la place de celle de la map
    if (shown() && (peeking || win.isFocused())) hide();
    else if (inGame()) { if (panelHas && !creation) panelOn = map || !panelOn; else peek(); }
    syncPanel(); setImmediate(syncKeys);
  },
  map: () => {
    if (creation || !inGame()) return;
    // Ferme la vignette affichée, quelle qu'elle soit ; sinon affiche la map
    mapOn = !mapOn && !panelOn; panelOn = mapReady = false;
    if (mapOn) {
      if (shown() && peeking) hide();
      win.webContents.send('map');
    }
    syncPanel(); setImmediate(syncKeys);
  },
  page: () => panel.webContents.send('page'),
  pos: () => capture('pos'), aim: () => capture('aim'), result: () => capture('result'), next: () => nextCapture(), undo: () => undoCapture()
};
// Raccourcis réservés dans Windows seulement quand ils servent
const { mergeKeys, keyProblem, gameProblem, gameKeys, withMoves, FILTERS, SHORTCUTS } = require('./keys');
const settingsFile = () => path.join(dir(), 'settings.json');
function readKeys() { try { return mergeKeys(JSON.parse(fs.readFileSync(settingsFile(), 'utf8')).keys); } catch { return mergeKeys(); } }
let keys = readKeys();
const bound = new Map(); // touche → action réservée
function syncKeys() {
  const game = inGame(), ids = recording ? [] : [
    (game || shown()) && 'overlay', // même quand l'overlay est derrière, pour le ramener
    (game || (shown() && (peeking || win.isFocused()))) && 'panel',
    game && panelOn && !creation && 'page',
    game && !creation && keys.map !== 'Alt' && 'map',
    ...(game && creation ? ['pos', 'aim', 'result', 'next', 'undo'] : [])
  ].filter(id => id && keys[id]);
  // Les touches des vignettes d'abord : en cas de touche commune, le raccourci principal l'emporte
  const filters = !recording && game && mapOn && !creation ? FILTERS : [];
  const pages = ids.includes('page') ? withMoves(keys.page) : [];
  const wanted = new Map([...pages.map(k => [k, 'page']), ...filters.flatMap(id => gameKeys(id, keys).map(k => [k, id])), ...ids.map(id => [keys[id], id])]);
  for (const [k, id] of bound) if (wanted.get(k) !== id) { globalShortcut.unregister(k); bound.delete(k); }
  for (const [k, id] of wanted) {
    const run = actions[id] || (() => win.webContents.send('map', id));
    if (!bound.has(k) && globalShortcut.register(k, () => { if (k.includes('Alt')) lastAlt = Date.now(); run(); })) bound.set(k, id);
  }
}
// Vignette de la map quand Alt (gauche) est relâché sans avoir servi à un raccourci de l'app ni à un alt-tab.
// Les autres touches tenues ne comptent pas. Alt n'est regardé que si le jeu est au premier plan
const ALT = 0xA4, TAB = 0x09, held = key => (GetAsyncKeyState(key) & 0x8000) !== 0;
let gameFront = false, altSince = 0, lastAlt = 0; // altSince : début de l'appui, 0 si relâché, -1 si à ignorer
function watchAlt() {
  if (keys.map !== 'Alt' || !gameFront || creation || recording) { altSince = -1; return; }
  if (held(ALT)) {
    if (!altSince) altSince = Date.now();
    if (held(TAB)) altSince = -1;
    return;
  }
  const since = altSince; altSince = 0;
  // Court délai : le raccourci tapé juste avant peut arriver après le relâchement
  if (since > 0) setTimeout(() => { if (lastAlt < since - 50 && !win.isDestroyed() && inGame()) actions.map(); }, 30);
}
function saveKeys(k) {
  keys = k;
  // Seuls les changements sont enregistrés
  const own = Object.fromEntries(SHORTCUTS.filter(s => k[s.id] !== s.key).map(s => [s.id, k[s.id]]));
  fs.writeFileSync(settingsFile(), JSON.stringify({ keys: own }, null, 1));
  sendQueue();
  return keys;
}
ipcMain.handle('keys', () => keys);
ipcMain.handle('resetKeys', () => saveKeys(mergeKeys()));
ipcMain.on('recording', (_, on) => { recording = on; syncKeys(); });
ipcMain.handle('setKey', (_, id, key) => {
  let error = keyProblem(id, key, keys) || gameProblem(id, { ...keys, [id]: key });
  if (!error && key && key !== 'Alt' && SHORTCUTS.find(s => s.id === id).global && !globalShortcut.isRegistered(key)) {
    if (globalShortcut.register(key, () => {})) globalShortcut.unregister(key); else error = 'Ce raccourci est déjà pris par une autre application.';
  }
  return { keys: error ? keys : saveKeys({ ...keys, [id]: key }), error };
});
function watch() {
  // Un clic dans le jeu peut le faire repasser devant : avec Alt+S, l'overlay reste au premier plan
  if (peeking && shown() && !win.isFocused()) place(TOPMOST);
  syncPanel(); syncTray();
  gameFront = inGame();
  const playing = creation && gameFront;
  // Le flux reste ouvert 2 minutes après avoir quitté le jeu, pour être prêt au retour
  if (playing) { lastPlayed = Date.now(); if (!streaming) startStream(); }
  else if (streaming && (!creation || Date.now() - lastPlayed > 120000)) { streaming = false; grabber.webContents.send('stop'); }
  syncKeys();
}
if (!app.requestSingleInstanceLock()) app.exit();
app.on('second-instance', () => show());

app.whenReady().then(() => {
  win = new BrowserWindow({ width: 1400, height: 860, frame: false, backgroundColor: '#15121d',
    webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.on('did-start-loading', () => recording = false);
  grabber = new BrowserWindow({ show: false, skipTaskbar: true,
    webPreferences: { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false } });
  grabber.loadFile(path.join(__dirname, 'capture.html'));
  // Vignettes par-dessus le jeu : sans focus et traversées par la souris
  const floating = (file, bounds) => {
    const w = new BrowserWindow({ ...bounds(), show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, hasShadow: false,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false } });
    w.setIgnoreMouseEvents(true);
    w.loadFile(path.join(__dirname, file));
    return w;
  };
  panel = floating('panel.html', panelBounds);
  mapWin = floating('map.html', mapBounds);
  tray = floating('queue.html', trayBounds);
  tray.setContentProtection(true); // absente des captures d'écran, sinon elle serait sur les screens suivants
  tray.webContents.on('did-finish-load', sendQueue);
  win.on('closed', () => { clearInterval(watcher); clearInterval(altWatcher); app.quit(); });
  // Différé : ces événements arrivent pendant un appel à user32, en relancer un aussitôt fait planter l'application
  const later = fn => setTimeout(() => { if (!win.isDestroyed()) fn(); }, 0);
  win.on('blur', () => later(() => { back = GetForegroundWindow(); if (peeking && shown()) place(TOPMOST); }));
  win.on('minimize', () => { peeking = false; later(() => { if (!peeking) place(NORMAL); }); win.webContents.send('hidden'); });
  watcher = setInterval(watch, 250);
  altWatcher = setInterval(watchAlt, 20);
  win.webContents.once('did-finish-load', checkUpdates);
});
// Mises à jour : téléchargées depuis les Releases GitHub, installées sur demande ou à la fermeture
function checkUpdates() {
  if (!app.isPackaged) return;
  const { autoUpdater } = require('electron-updater');
  autoUpdater.on('update-downloaded', info => { if (!win.isDestroyed()) win.webContents.send('update', info.version); });
  autoUpdater.on('error', e => console.error('Mise à jour :', e.message));
  ipcMain.on('installUpdate', () => autoUpdater.quitAndInstall(true, true));
  const check = () => autoUpdater.checkForUpdates().catch(() => {}); // hors ligne : on réessaiera
  check();
  setInterval(check, 4 * 3600 * 1000);
}
app.on('window-all-closed', () => app.quit());
// Arrêtée avant que les fenêtres disparaissent, sinon elle échoue sur une fenêtre détruite et bloque la fermeture
app.on('before-quit', () => { clearInterval(watcher); clearInterval(altWatcher); });
app.on('will-quit', () => globalShortcut.unregisterAll());

// Captures prises en jeu (position, visées, résultat), en file d'attente : { pos, aim: [], result, log } ; log garde l'ordre des prises
const queueFile = () => path.join(dir(), 'captures.json');
const queue = () => fs.existsSync(queueFile()) ? JSON.parse(fs.readFileSync(queueFile(), 'utf8')) : [];
function setQueue(q) {
  fs.writeFileSync(queueFile(), JSON.stringify(q));
  if (!win.isDestroyed()) win.webContents.send('captures', q.length);
  sendQueue();
}
let grabber, streaming = false, lastPlayed = 0;
async function startStream() {
  streaming = true;
  const d = screen.getPrimaryDisplay(), f = d.scaleFactor;
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
  const source = sources.find(s => s.display_id === String(d.id)) || sources[0];
  grabber.webContents.send('start', source.id, Math.round(d.size.width * f), Math.round(d.size.height * f));
}
function capture(kind) { if (inGame()) grabber.webContents.send('grab', kind); }
ipcMain.on('frame', (_, kind, bytes) => {
  const media = path.join(dir(), 'media');
  fs.mkdirSync(media, { recursive: true });
  const dest = path.join(media, require('crypto').randomUUID() + '.png');
  fs.writeFileSync(dest, Buffer.from(bytes));
  const q = queue();
  let c = q[q.length - 1];
  if (!c || c.done || (kind === 'pos' && (c.aim.length || c.result))) q.push(c = { pos: '', aim: [] });
  if (kind === 'aim') c.aim.push(pathToFileURL(dest).href); else c[kind] = pathToFileURL(dest).href;
  c.log = [...(c.log || []).filter(k => k === 'aim' || k !== kind), kind];
  setQueue(q);
  shell.beep();
});
function nextCapture() {
  const q = queue();
  if (q.length) { q[q.length - 1].done = true; setQueue(q); shell.beep(); }
}
// Retire uniquement le dernier screen capturé
function undoCapture() {
  const q = queue(), c = q[q.length - 1];
  if (!c) return;
  // Sans `log` (file d'une version précédente) : la dernière visée, sinon la position
  const kind = c.log?.pop() || (c.aim.length ? 'aim' : 'pos');
  let url;
  if (kind === 'aim') url = c.aim.pop(); else { url = c[kind]; c[kind] = ''; }
  delete c.done;
  if (!c.pos && !c.aim.length && !c.result) q.pop();
  if (url) fs.rmSync(require('url').fileURLToPath(url), { force: true });
  setQueue(q);
  shell.beep();
}
let creation = false;
ipcMain.on('creation', (_, on) => creation = on);
ipcMain.handle('captures', () => queue());
ipcMain.handle('consume', () => setQueue(queue().slice(1)));
ipcMain.handle('clearCaptures', () => setQueue([]));
ipcMain.handle('load', () => readDb());
const readDb = () => fs.existsSync(db()) ? JSON.parse(fs.readFileSync(db(), 'utf8')) : [];
function writeDb(data) {
  fs.writeFileSync(db() + '.tmp', JSON.stringify(data, null, 1));
  fs.renameSync(db() + '.tmp', db());
}
ipcMain.handle('save', (_, data) => writeDb(data));
ipcMain.handle('pick', async (_, type) => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [
    { name: type, extensions: type === 'image' ? ['png','jpg','jpeg','webp'] : ['mp4','webm'] }] });
  if (r.canceled) return '';
  const media = path.join(dir(), 'media');
  fs.mkdirSync(media, { recursive: true });
  const dest = path.join(media, Date.now() + path.extname(r.filePaths[0]));
  fs.copyFileSync(r.filePaths[0], dest);
  return pathToFileURL(dest).href;
});
ipcMain.handle('paste', (_, bytes) => {
  const media = path.join(dir(), 'media');
  fs.mkdirSync(media, { recursive: true });
  const dest = path.join(media, Date.now() + '.png');
  fs.writeFileSync(dest, Buffer.from(bytes));
  return pathToFileURL(dest).href;
});
// Export et import : un seul fichier, images et vidéos incluses (voir share.js)
const share = require('./share');
const filters = [{ name: 'Lineups', extensions: ['lineups'] }];
ipcMain.handle('export', async (_, data) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: 'mes-lineups.lineups', filters });
  return r.canceled ? null : share.exportTo(r.filePath, data);
});
ipcMain.handle('import', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters });
  if (r.canceled) return null;
  const { added, skipped, undo } = await share.importFrom(r.filePaths[0], path.join(dir(), 'media'), readDb().map(l => l.id));
  try {
    // Relu après l'extraction : une lineup enregistrée entre-temps est gardée. Les lineups existantes ne changent jamais
    const all = [...readDb(), ...added];
    if (added.length) {
      if (fs.existsSync(db())) fs.copyFileSync(db(), path.join(dir(), 'lineups.avant-import.json'));
      writeDb(all);
    }
    return { all, added: added.length, skipped };
  } catch (e) { undo(); throw e; }
});
ipcMain.on('hide', () => hide());
ipcMain.on('quit', () => app.quit());

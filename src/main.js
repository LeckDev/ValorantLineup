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
let watcher;
function inGame() {
  const h = GetForegroundWindow();
  if (!h) return false;
  const buf = Buffer.alloc(512);
  return buf.toString('utf16le', 0, GetWindowTextW(h, buf, 256) * 2).trim() === 'VALORANT';
}
const shown = () => !win.isDestroyed() && win.isVisible() && !win.isMinimized();
const handle = () => win.getNativeWindowHandle().readBigInt64LE();
// Change l'ordre d'affichage sans déplacer la fenêtre ni prendre le focus
const TOPMOST = -1, NORMAL = -2;
const place = after => SetWindowPos(handle(), after, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
let peeking = false, back = null; // back : fenêtre à retrouver quand on masque
// Alt+D : fenêtre classique, ramenée devant tout puis libre de passer derrière au prochain clic ailleurs
function show() {
  if (!win.isFocused()) back = GetForegroundWindow();
  peeking = false;
  if (win.isMinimized()) win.restore();
  place(TOPMOST); place(NORMAL);
  win.show(); win.focus();
}
// Alt+S : reste au-dessus du jeu en lui laissant le focus : pas d'alt-tab, mais la souris reste au jeu
function peek() {
  peeking = true;
  const front = GetForegroundWindow();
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
const overlayKeys = {
  'Alt+D': () => { if (shown() && win.isFocused()) hide(); else if (shown() || inGame()) show(); },
  'Alt+S': () => { if (shown() && (peeking || win.isFocused())) hide(); else if (inGame()) peek(); }
};
// Raccourcis réservés seulement quand ils servent : Alt+D en jeu ou overlay ouvert (même derrière), Alt+S en jeu ou overlay devant
function watch() {
  // Un clic dans le jeu peut le faire repasser devant : avec Alt+S, l'overlay reste au premier plan
  if (peeking && shown() && !win.isFocused()) place(TOPMOST);
  const playing = creation && inGame();
  // Le flux reste ouvert 2 minutes après avoir quitté le jeu, pour être prêt au retour
  if (playing) { lastPlayed = Date.now(); if (!streaming) startStream(); }
  else if (streaming && (!creation || Date.now() - lastPlayed > 120000)) { streaming = false; grabber.webContents.send('stop'); }
  if (playing !== capturing) {
    capturing = playing;
    for (const [k, fn] of Object.entries(captureKeys)) playing ? globalShortcut.register(k, fn) : globalShortcut.unregister(k);
  }
  const wanted = { 'Alt+D': inGame() || shown(), 'Alt+S': inGame() || (shown() && (peeking || win.isFocused())) };
  for (const [k, want] of Object.entries(wanted)) if (want !== globalShortcut.isRegistered(k)) want ? globalShortcut.register(k, overlayKeys[k]) : globalShortcut.unregister(k);
}
if (!app.requestSingleInstanceLock()) app.exit();
app.on('second-instance', () => show());

app.whenReady().then(() => {
  win = new BrowserWindow({ width: 1400, height: 860, frame: false, backgroundColor: '#15121d',
    webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  win.loadFile(path.join(__dirname, 'index.html'));
  grabber = new BrowserWindow({ show: false, skipTaskbar: true,
    webPreferences: { nodeIntegration: true, contextIsolation: false, backgroundThrottling: false } });
  grabber.loadFile(path.join(__dirname, 'capture.html'));
  win.on('closed', () => { clearInterval(watcher); app.quit(); });
  // Différé : ces événements arrivent pendant un appel à user32, en relancer un aussitôt fait planter l'application
  const later = fn => setTimeout(() => { if (!win.isDestroyed()) fn(); }, 0);
  win.on('blur', () => later(() => { back = GetForegroundWindow(); if (peeking && shown()) place(TOPMOST); }));
  win.on('minimize', () => { peeking = false; later(() => { if (!peeking) place(NORMAL); }); win.webContents.send('hidden'); });
  watcher = setInterval(watch, 250);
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
app.on('before-quit', () => clearInterval(watcher));
app.on('will-quit', () => globalShortcut.unregisterAll());

// Captures prises en jeu (F7 position, F8 visée, F9 lineup suivante), en file d'attente
const queueFile = () => path.join(dir(), 'captures.json');
const queue = () => fs.existsSync(queueFile()) ? JSON.parse(fs.readFileSync(queueFile(), 'utf8')) : [];
function setQueue(q) {
  fs.writeFileSync(queueFile(), JSON.stringify(q));
  if (!win.isDestroyed()) win.webContents.send('captures', q.length);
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
  if (!c || c.done || (kind === 'pos' && c.aim.length)) q.push(c = { pos: '', aim: [] });
  if (kind === 'pos') c.pos = pathToFileURL(dest).href; else c.aim.push(pathToFileURL(dest).href);
  setQueue(q);
  shell.beep();
});
function nextCapture() {
  const q = queue();
  if (q.length) { q[q.length - 1].done = true; setQueue(q); shell.beep(); }
}
// F6 : retire uniquement le dernier screen capturé
function undoCapture() {
  const q = queue(), c = q[q.length - 1];
  if (!c) return;
  let url;
  if (c.aim.length) url = c.aim.pop(); else { url = c.pos; c.pos = ''; }
  delete c.done;
  if (!c.pos && !c.aim.length) q.pop();
  if (url) fs.rmSync(require('url').fileURLToPath(url), { force: true });
  setQueue(q);
  shell.beep();
}
const captureKeys = { F6: undoCapture, F7: () => capture('pos'), F8: () => capture('aim'), F9: nextCapture };
let capturing = false, creation = false;
ipcMain.on('creation', (_, on) => creation = on);
ipcMain.handle('captures', () => queue());
ipcMain.handle('consume', () => setQueue(queue().slice(1)));
ipcMain.handle('clearCaptures', () => setQueue([]));
ipcMain.handle('load', () => fs.existsSync(db()) ? JSON.parse(fs.readFileSync(db(), 'utf8')) : []);
ipcMain.handle('save', (_, data) => {
  fs.writeFileSync(db() + '.tmp', JSON.stringify(data, null, 1));
  fs.renameSync(db() + '.tmp', db());
});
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
// Export : un seul fichier, images et vidéos incluses
const mapMedia = (list, fn) => list.map(l => ({ ...l, pos: l.pos && fn(l.pos), video: l.video && fn(l.video),
  images: (l.images || (l.image ? [{ url: l.image, dots: [] }] : [])).map(i => ({ ...i, url: fn(i.url) })) }));
const filters = [{ name: 'Lineups', extensions: ['lineups'] }];
ipcMain.handle('export', async (_, data) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: 'mes-lineups.lineups', filters });
  if (r.canceled) return;
  const pack = url => ({ ext: path.extname(url), b64: fs.readFileSync(require('url').fileURLToPath(url)).toString('base64') });
  fs.writeFileSync(r.filePath, JSON.stringify(mapMedia(data, pack)));
});
ipcMain.handle('import', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters });
  if (r.canceled) return null;
  const media = path.join(dir(), 'media');
  fs.mkdirSync(media, { recursive: true });
  const unpack = f => {
    if (!/^\.(png|jpe?g|webp|mp4|webm)$/i.test(f.ext)) throw new Error('type refusé');
    const dest = path.join(media, require('crypto').randomUUID() + f.ext);
    fs.writeFileSync(dest, Buffer.from(f.b64, 'base64'));
    return pathToFileURL(dest).href;
  };
  const incoming = mapMedia(JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8')), unpack);
  const current = fs.existsSync(db()) ? JSON.parse(fs.readFileSync(db(), 'utf8')) : [];
  const all = [...current, ...incoming.filter(l => !current.some(c => c.id === l.id))];
  fs.writeFileSync(db(), JSON.stringify(all, null, 1));
  return all;
});
ipcMain.on('hide', () => hide());
ipcMain.on('quit', () => app.quit());

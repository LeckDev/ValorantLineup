// Processus principal : fenêtres, raccourcis globaux, captures, fichiers et mises à jour.
import {
  app,
  BrowserWindow,
  desktopCapturer,
  dialog,
  globalShortcut,
  ipcMain,
  screen,
  shell,
  type Rectangle,
} from 'electron';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setLang, tr } from '../shared/i18n';
import {
  dropKeys,
  FILTERS,
  gameKeys,
  gameProblem,
  keyProblem,
  mergeKeys,
  SHORTCUTS,
  withMoves,
  type Keys,
} from '../shared/keys';
import type {
  Ask,
  BackupInfo,
  BackupPlace,
  Capture,
  CaptureKind,
  ImportResult,
  Lang,
  Lineup,
  MapView,
  OnProgress,
  PanelContent,
  ProgressKind,
  Settings,
} from '../shared/types';
import * as backup from './backup';
import { addShot, aimsFull, shotUrls, withoutShots, type Drop } from './captures';
import * as share from './share';
import {
  ALT,
  GetForegroundWindow,
  handle,
  held,
  inGame,
  isGame,
  MINIMIZE_NO_ACTIVATE,
  NORMAL,
  place,
  SetForegroundWindow,
  SHOW_NO_ACTIVATE,
  ShowWindow,
  TAB,
  TOPMOST,
  type Handle,
} from './win32';

let win: BrowserWindow;
// Même dossier de données que les versions précédentes, pour garder les lineups
app.setPath('userData', path.join(app.getPath('appData'), 'lineup-overlay'));
const dir = () => app.getPath('userData');
const db = () => path.join(dir(), 'lineups.json');

let watcher: NodeJS.Timeout, altWatcher: NodeJS.Timeout;
let recording = false; // recording : un raccourci est en cours de saisie dans les options
const shown = () => !win.isDestroyed() && win.isVisible() && !win.isMinimized();
let peeking = false;
let back: Handle = null; // back : fenêtre à retrouver quand on masque
// Alt+D : fenêtre classique, ramenée devant tout puis libre de passer derrière au prochain clic ailleurs
function show() {
  if (!win.isFocused()) back = GetForegroundWindow();
  peeking = panelOn = mapOn = false;
  syncPanel(); // tout de suite : sinon la vignette reste devant l'overlay jusqu'au prochain watch()
  if (win.isMinimized()) win.restore();
  place(TOPMOST, win);
  place(NORMAL, win);
  win.show();
  win.focus();
}
// Alt+S : reste au-dessus du jeu en lui laissant le focus : pas d'alt-tab, mais la souris reste au jeu
function peek() {
  peeking = true;
  const front = (back = GetForegroundWindow());
  if (!shown()) ShowWindow(handle(win), SHOW_NO_ACTIVATE);
  place(TOPMOST, win);
  if (front && win.isFocused()) SetForegroundWindow(front); // sécurité si Windows a quand même activé l'overlay
}
function hide() {
  // Rendre le focus à la fenêtre précédente, puis réduire sans rien activer :
  // après une réduction normale, le prochain Alt+S prendrait le focus au jeu
  if (!win.isFocused() || (back && SetForegroundWindow(back))) ShowWindow(handle(win), MINIMIZE_NO_ACTIVATE);
  else win.minimize();
}
// Panneau compact : la lineup choisie en jeu, dans un coin, sans focus et traversé par la souris
let panel: BrowserWindow;
let panelOn = false,
  panelHas = false; // panelHas : une lineup est prête à être rappelée avec Alt+S
function panelBounds(): Rectangle {
  const { x, y, width, height } = screen.getPrimaryDisplay().bounds,
    w = Math.round(width * 0.26);
  return {
    x: x + width - w - Math.round(width * 0.01),
    y: y + Math.round(height * 0.19),
    width: w,
    height: Math.round(height * 0.72),
  };
}
// Vignette de la map : la map de l'overlay, recopiée dans un coin et filtrée au clavier
let mapWin: BrowserWindow;
let mapOn = false,
  mapReady = false; // mapReady : la copie à jour est affichable
function mapBounds(): Rectangle {
  const { x, y, width, height } = screen.getPrimaryDisplay().bounds,
    w = Math.round(Math.min(width * 0.34, height * 0.61));
  return {
    x: x + width - w - Math.round(width * 0.01),
    y: y + Math.round(height * 0.16),
    width: w,
    height: Math.round(height * 0.78),
  };
}
// Vignette sans focus, visible seulement quand le jeu est au premier plan
function float(w: BrowserWindow, on: boolean, bounds: () => Rectangle): void {
  if (on && inGame()) {
    if (!w.isVisible()) {
      w.setBounds(bounds());
      w.showInactive();
    }
    place(TOPMOST, w);
  } else if (w.isVisible()) w.hide();
}
function syncPanel() {
  float(panel, panelOn && !creation, panelBounds);
  float(mapWin, mapOn && mapReady && !creation, mapBounds);
}
ipcMain.on('mapView', (_, v: MapView) => {
  goalCount = v.goals.length;
  mapWin.webContents.send('mapView', v);
});
ipcMain.on('mapReady', () => {
  mapReady = true;
  syncPanel();
});
// Screens de la lineup en cours, en bas à gauche pendant le mode création
let tray: BrowserWindow | undefined;
let pending = false;
function trayBounds(): Rectangle {
  const { x, y, width, height } = screen.getPrimaryDisplay().bounds,
    h = Math.round(height * 0.25); // place pour deux lignes de miniatures ; le contenu est calé en bas
  return {
    x: x + Math.round(width * 0.012),
    y: y + Math.round(height * 0.92) - h,
    width: Math.round(width * 0.3),
    height: h,
  };
}
function sendQueue() {
  if (!tray || tray.isDestroyed()) return;
  const c = current();
  pending = !!c;
  tray.webContents.send('queue', c, keys, asking);
  syncTray();
}
function syncTray() {
  if (tray) float(tray, creation && pending, trayBounds);
}
ipcMain.handle('panel', (_, l: PanelContent) => {
  if (creation || !isGame(back)) return false;
  panel.webContents.send('panel', l);
  hide();
  return true;
});
ipcMain.on('panelReady', () => {
  panelOn = panelHas = true;
  syncPanel();
  syncKeys();
});
const actions: Record<string, () => void> = {
  overlay: () => {
    if (shown() && win.isFocused()) hide();
    else if (shown() || inGame()) show();
  },
  panel: () => {
    const map = mapOn;
    mapOn = false; // la vignette de la lineup prend la place de celle de la map
    if (shown() && (peeking || win.isFocused())) hide();
    else if (inGame()) {
      if (panelHas && !creation) panelOn = map || !panelOn;
      else peek();
    }
    syncPanel();
    setImmediate(syncKeys);
  },
  map: () => {
    if (creation || !inGame()) return;
    // Ferme la vignette affichée, quelle qu'elle soit ; sinon affiche la map
    mapOn = !mapOn && !panelOn;
    panelOn = mapReady = false;
    if (mapOn) {
      if (shown() && peeking) hide();
      win.webContents.send('map');
    }
    syncPanel();
    setImmediate(syncKeys);
  },
  page: () => panel.webContents.send('page'),
  pos: () => shotKey('pos'),
  aim: () => shotKey('aim'),
  result: () => shotKey('result'),
  undo: () => undoKey(),
};
// Raccourcis réservés dans Windows seulement quand ils servent
const settingsFile = () => path.join(dir(), 'settings.json');
function readSettings(): Settings {
  try {
    const s = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
    return s && typeof s === 'object' ? s : {};
  } catch {
    return {};
  }
}
let settings = readSettings(); // { keys, lang, colors, goals, backupDir }, tous facultatifs
function writeSettings(change: Settings): void {
  settings = { ...settings, ...change };
  fs.writeFileSync(settingsFile() + '.tmp', JSON.stringify(settings, null, 1));
  fs.renameSync(settingsFile() + '.tmp', settingsFile());
}
let keys = mergeKeys(settings.keys);
let goalCount = 9; // filtres affichés pour l'agent : seules leurs touches sont prises au jeu
const bound = new Map<string, string>(); // touche → action réservée
function syncKeys() {
  const game = inGame(),
    ids = recording
      ? []
      : [
          (game || shown()) && 'overlay', // même quand l'overlay est derrière, pour le ramener
          (game || (shown() && (peeking || win.isFocused()))) && 'panel',
          game && panelOn && !creation && 'page',
          game && !creation && keys.map !== 'Alt' && 'map',
          ...(game && creation ? (asking === 'aim' ? ['undo'] : ['pos', 'aim', 'result', 'undo']) : []),
        ].filter((id): id is string => !!id && !!keys[id]);
  // Les touches des vignettes d'abord : en cas de touche commune, le raccourci principal l'emporte
  const filters =
    !recording && game && mapOn && !creation
      ? FILTERS.filter((id) => !id.startsWith('goal:') || +id.slice(5) <= goalCount)
      : [];
  const pages = ids.includes('page') ? withMoves(keys.page) : [];
  const pair = (key: string, id: string): [string, string] => [key, id];
  const aims = !recording && game && creation && asking === 'aim' ? dropKeys(keys, current()?.aim.length || 0) : [];
  const wanted = new Map([
    ...aims.map((k, i) => pair(k, `drop:${i}`)),
    ...pages.map((k) => pair(k, 'page')),
    ...filters.flatMap((id) => gameKeys(id, keys).map((k) => pair(k, id))),
    ...ids.map((id) => pair(keys[id], id)),
  ]);
  for (const [k, id] of bound)
    if (wanted.get(k) !== id) {
      globalShortcut.unregister(k);
      bound.delete(k);
    }
  for (const [k, id] of wanted) {
    const run =
      actions[id] || (() => (id.startsWith('drop:') ? dropShots(+id.slice(5)) : win.webContents.send('map', id)));
    if (
      !bound.has(k) &&
      globalShortcut.register(k, () => {
        if (k.includes('Alt')) lastAlt = Date.now();
        run();
      })
    )
      bound.set(k, id);
  }
}
// Vignette de la map quand Alt (gauche) est relâché sans avoir servi à un raccourci de l'app ni à un alt-tab.
// Les autres touches tenues ne comptent pas. Alt n'est regardé que si le jeu est au premier plan
let gameFront = false,
  altSince = 0,
  lastAlt = 0; // altSince : début de l'appui, 0 si relâché, -1 si à ignorer
function watchAlt() {
  if (keys.map !== 'Alt' || !gameFront || creation || recording) {
    altSince = -1;
    return;
  }
  if (held(ALT)) {
    if (!altSince) altSince = Date.now();
    if (held(TAB)) altSince = -1;
    return;
  }
  const since = altSince;
  altSince = 0;
  // Court délai : le raccourci tapé juste avant peut arriver après le relâchement
  if (since > 0)
    setTimeout(() => {
      if (lastAlt < since - 50 && !win.isDestroyed() && inGame()) actions.map();
    }, 30);
}
function saveKeys(k: Keys): Keys {
  keys = k;
  // Seuls les changements sont enregistrés
  const own = Object.fromEntries(SHORTCUTS.filter((s) => k[s.id] !== s.key).map((s) => [s.id, k[s.id]]));
  writeSettings({ keys: own });
  sendQueue();
  return keys;
}
ipcMain.handle('keys', () => keys);
ipcMain.handle('settings', () => ({ lang, colors: settings.colors, goals: settings.goals }));
ipcMain.handle('setSettings', (_, { lang: to, colors, goals }: Settings) => {
  if (colors) {
    writeSettings({ colors });
    [panel, mapWin, tray].forEach((w) => w && sendColors(w));
  }
  if (goals) writeSettings({ goals });
  if (isLang(to) && to !== lang) {
    writeSettings({ lang: to });
    setLang((lang = to));
    setImmediate(loadPages);
  }
});
// Langue : celle choisie dans les options, sinon le français pour qui a déjà des lineups, sinon celle de Windows
let lang: Lang = 'fr';
const isLang = (v: unknown): v is Lang => v === 'fr' || v === 'en';
function firstLang(): Lang {
  if (isLang(settings.lang)) return settings.lang;
  return fs.existsSync(db()) || /^fr/i.test(app.getLocale()) ? 'fr' : 'en';
}
const sendColors = (w: BrowserWindow) => w.webContents.send('colors', settings.colors);
function loadPages() {
  panelOn = panelHas = mapOn = mapReady = false;
  const load = (w: BrowserWindow, file: string) => w.loadFile(path.join(__dirname, file), { query: { lang } });
  load(win, 'index.html');
  load(panel, 'panel.html');
  load(mapWin, 'map.html');
  load(tray!, 'queue.html');
}
ipcMain.handle('resetKeys', () => saveKeys(mergeKeys()));
ipcMain.on('recording', (_, on: boolean) => {
  recording = on;
  syncKeys();
});
ipcMain.handle('setKey', (_, id: string, key: string) => {
  let error = keyProblem(id, key, keys) || gameProblem(id, { ...keys, [id]: key });
  if (
    !error &&
    key &&
    key !== 'Alt' &&
    SHORTCUTS.find((s) => s.id === id)!.global &&
    !globalShortcut.isRegistered(key)
  ) {
    if (globalShortcut.register(key, () => {})) globalShortcut.unregister(key);
    else error = tr('Ce raccourci est déjà pris par une autre application.');
  }
  return { keys: error ? keys : saveKeys({ ...keys, [id]: key }), error };
});
function watch() {
  // Un clic dans le jeu peut le faire repasser devant : avec Alt+S, l'overlay reste au premier plan
  if (peeking && shown() && !win.isFocused()) place(TOPMOST, win);
  syncPanel();
  syncTray();
  gameFront = inGame();
  const playing = creation && gameFront;
  // Le flux reste ouvert 2 minutes après avoir quitté le jeu, pour être prêt au retour
  if (playing) {
    lastPlayed = Date.now();
    if (!streaming) startStream();
  } else if (streaming && (!creation || Date.now() - lastPlayed > 120000)) {
    streaming = false;
    grabber.webContents.send('stop');
  }
  syncKeys();
}
if (!app.requestSingleInstanceLock()) app.exit();
app.on('second-instance', () => show());

app.whenReady().then(() => {
  setLang((lang = firstLang()));
  runBackup();
  win = new BrowserWindow({
    width: 1400,
    height: 860,
    frame: false,
    backgroundColor: '#15121d',
    icon: path.join(__dirname, 'logo.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  win.webContents.on('did-start-loading', () => (recording = false));
  grabber = new BrowserWindow({
    show: false,
    skipTaskbar: true,
    webPreferences: { preload: path.join(__dirname, 'capture-preload.js'), backgroundThrottling: false },
  });
  grabber.loadFile(path.join(__dirname, 'capture.html'));
  // Vignettes par-dessus le jeu : sans focus et traversées par la souris
  const floating = (bounds: () => Rectangle) => {
    const w = new BrowserWindow({
      ...bounds(),
      show: false,
      frame: false,
      transparent: true,
      resizable: false,
      focusable: false,
      skipTaskbar: true,
      hasShadow: false,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false },
    });
    w.setIgnoreMouseEvents(true);
    return w;
  };
  panel = floating(panelBounds);
  mapWin = floating(mapBounds);
  tray = floating(trayBounds);
  tray.setContentProtection(true); // absente des captures d'écran, sinon elle serait sur les screens suivants
  tray.webContents.on('did-finish-load', sendQueue);
  for (const w of [panel, mapWin, tray]) w.webContents.on('did-finish-load', () => sendColors(w));
  loadPages();
  win.on('closed', () => {
    clearInterval(watcher);
    clearInterval(altWatcher);
    app.quit();
  });
  // Différé : ces événements arrivent pendant un appel à user32, en relancer un aussitôt fait planter l'application
  const later = (fn: () => void) =>
    setTimeout(() => {
      if (!win.isDestroyed()) fn();
    }, 0);
  win.on('blur', () =>
    later(() => {
      back = GetForegroundWindow();
      if (peeking && shown()) place(TOPMOST, win);
    }),
  );
  win.on('minimize', () => {
    peeking = false;
    later(() => {
      if (!peeking) place(NORMAL, win);
    });
    win.webContents.send('hidden');
  });
  watcher = setInterval(watch, 250);
  altWatcher = setInterval(watchAlt, 20);
  win.webContents.once('did-finish-load', checkUpdates);
});
// Avancement d'un travail long ('update', 'export' ou 'import'), envoyé à l'interface dix fois par seconde au plus
function progress(kind: ProgressKind): OnProgress {
  let last = 0;
  return (done, total) => {
    if (win.isDestroyed() || (done < total && Date.now() - last < 100)) return;
    last = Date.now();
    win.webContents.send('progress', kind, done, total);
  };
}
// Mises à jour : annoncées par une popup, puis téléchargées depuis les Releases GitHub et installées seulement avec son bouton
function checkUpdates(): void {
  if (!app.isPackaged) return;
  // Chargé seulement dans l'application installée
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { autoUpdater } = require('electron-updater') as typeof import('electron-updater');
  autoUpdater.autoDownload = autoUpdater.autoInstallOnAppQuit = false; // rien sans accord, pas même à la fermeture
  let ready = ''; // renvoyée quand la page se recharge, par exemple au changement de langue
  const tell = () => {
    if (ready && !win.isDestroyed()) win.webContents.send('update', ready);
  };
  autoUpdater.on('update-available', (info) => {
    ready = info.version;
    tell();
  });
  win.webContents.on('did-finish-load', tell);
  autoUpdater.on('error', (e) => console.error('Mise à jour :', e.message));
  const report = progress('update');
  autoUpdater.on('download-progress', (p) => report(p.transferred, p.total));
  ipcMain.handle('downloadUpdate', async () => {
    await autoUpdater.downloadUpdate();
  });
  ipcMain.on('installUpdate', () => autoUpdater.quitAndInstall(true, true));
  const check = () => autoUpdater.checkForUpdates().catch(() => {}); // hors ligne : on réessaiera
  check();
  setInterval(check, 4 * 3600 * 1000);
}
app.on('window-all-closed', () => app.quit());
// Arrêtée avant que les fenêtres disparaissent, sinon elle échoue sur une fenêtre détruite et bloque la fermeture
app.on('before-quit', () => {
  clearInterval(watcher);
  clearInterval(altWatcher);
});
app.on('will-quit', () => globalShortcut.unregisterAll());

// Screens pris en jeu pour la lineup en cours : { pos, aim: [], result }
const mediaDir = () => path.join(dir(), 'media');
function mediaPath(name: string): string {
  fs.mkdirSync(mediaDir(), { recursive: true });
  return path.join(mediaDir(), name);
}
function writeMedia(name: string, bytes: Uint8Array): string {
  const dest = mediaPath(name);
  fs.writeFileSync(dest, bytes);
  return pathToFileURL(dest).href;
}
// Le fichier contient une liste : jusqu'à la 1.4.6, plusieurs lineups pouvaient attendre. Les suivantes reviennent une à une
const queueFile = () => path.join(dir(), 'captures.json');
const queue = (): Capture[] => (fs.existsSync(queueFile()) ? JSON.parse(fs.readFileSync(queueFile(), 'utf8')) : []);
const current = (): Capture | undefined => queue()[0];
function setCurrent(c: Capture | null): void {
  const q = [...(c ? [c] : []), ...queue().slice(1)];
  fs.writeFileSync(queueFile(), JSON.stringify(q));
  if (!win.isDestroyed()) win.webContents.send('captures', q[0] ? shotUrls(q[0]).length : 0);
  sendQueue();
}
let grabber: BrowserWindow;
let streaming = false,
  lastPlayed = 0;
async function startStream() {
  streaming = true;
  const d = screen.getPrimaryDisplay(),
    f = d.scaleFactor;
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
  const source = sources.find((s) => s.display_id === String(d.id)) || sources[0];
  grabber.webContents.send('start', source.id, Math.round(d.size.width * f), Math.round(d.size.height * f));
}
function capture(kind: CaptureKind): void {
  if (inGame()) grabber.webContents.send('grab', kind);
}
ipcMain.on('frame', (_, kind: CaptureKind, bytes: Uint8Array) => {
  if (kind === 'aim' && aimsFull(current())) return tellFull(); // deux appuis très rapprochés
  const url = writeMedia(randomUUID() + '.png', bytes);
  setCurrent(addShot(current(), kind, url));
  shell.beep();
});
// Suppression d'un screen : la touche demande lequel, les touches de capture répondent, la même touche supprime tout
const ASK_TIME = 6000; // sans réponse, les touches de capture reprennent leur rôle
let asking: Ask = '';
let askTimer: NodeJS.Timeout | undefined;
function ask(step: Ask): void {
  asking = step;
  clearTimeout(askTimer);
  if (step) askTimer = setTimeout(() => !win.isDestroyed() && ask(''), ASK_TIME);
  sendQueue();
  setImmediate(syncKeys);
}
/** Deux visées sont déjà prises : rien n'est capturé, la vignette l'explique un instant. */
function tellFull(): void {
  tray?.webContents.send('queue', current(), keys, 'full');
  setTimeout(() => !win.isDestroyed() && sendQueue(), 2500);
}
function shotKey(kind: CaptureKind): void {
  const c = current();
  if (!asking) return kind === 'aim' && aimsFull(c) ? tellFull() : capture(kind);
  const what = kind === 'aim' ? 'aims' : kind;
  const n = c ? shotUrls(c, what).length : 0;
  if (n > 1) ask('aim');
  else if (n) dropShots(what);
}
function undoKey(): void {
  if (asking) dropShots(asking === 'aim' ? 'aims' : 'all');
  else if (current()) ask('kind');
}
function dropShots(what: Drop): void {
  const c = current();
  const urls = c ? shotUrls(c, what) : [];
  if (c && urls.length) {
    setCurrent(withoutShots(c, urls));
    // Par sécurité, l'image d'une lineup enregistrée n'est jamais supprimée
    const saved = fs.existsSync(db()) ? fs.readFileSync(db(), 'utf8') : '';
    for (const file of urls.map((u) => fileURLToPath(u)))
      if (!saved.includes(path.basename(file))) fs.rmSync(file, { force: true });
    shell.beep();
  }
  ask('');
}
let creation = false;
ipcMain.on('creation', (_, on: boolean) => {
  creation = on;
  if (!on && asking) ask('');
});
ipcMain.handle('captures', () => current());
ipcMain.handle('consume', (_, urls: string[]) => {
  const c = current();
  if (c) setCurrent(withoutShots(c, urls));
});
ipcMain.handle('clearCaptures', () => dropShots('all'));
ipcMain.handle('load', () => readDb());
const readDb = (): Lineup[] => (fs.existsSync(db()) ? JSON.parse(fs.readFileSync(db(), 'utf8')) : []);
function writeDb(data: Lineup[]): void {
  fs.writeFileSync(db() + '.tmp', JSON.stringify(data, null, 1));
  fs.renameSync(db() + '.tmp', db());
  clearTimeout(backupTimer);
  backupTimer = setTimeout(runBackup, 20000);
}
// Sauvegarde automatique (backup.ts) : la liste dans le dossier de l'application, la liste et les images dans le dossier choisi
const HERE = () => path.join(dir(), 'sauvegardes'),
  FOLDER = 'Sauvegarde Lineup Overlay';
let backupTimer: NodeJS.Timeout | undefined;
let backupError = '',
  backupJob = Promise.resolve();
let backupNames: Record<string, string | undefined> = {}; // backupNames : version de la session, par dossier
const backupDest = () =>
  !settings.backupDir
    ? ''
    : path.basename(settings.backupDir) === FOLDER
      ? settings.backupDir
      : path.join(settings.backupDir, FOLDER);
let launched = false;
function runBackup() {
  return (backupJob = backupJob.then(async () => {
    backupError = '';
    for (const { dest, media } of [
      { dest: HERE(), media: false },
      { dest: backupDest(), media: true },
    ])
      if (dest)
        try {
          if (media && !fs.existsSync(settings.backupDir!)) throw new Error('dossier introuvable');
          backupNames[dest] = await backup.saveTo(dest, db(), { name: backupNames[dest], media });
        } catch (e) {
          backupError = (e as Error).message;
          console.error('Sauvegarde :', backupError);
        }
    // L'état au lancement garde sa propre version : les changements de la session vont dans une autre
    if (!launched) {
      launched = true;
      backupNames = {};
    }
  }));
}
function backupInfo(): BackupInfo {
  const from = (place: BackupPlace, dest: string) => (dest ? backup.describe(dest).map((v) => ({ ...v, place })) : []);
  const list = [...from('pc', HERE()), ...from('dir', backupDest())];
  return { dir: backupDest(), error: backupError, list: list.sort((a, b) => b.at - a.at) };
}
ipcMain.handle('backup', () => backupInfo());
ipcMain.handle('backupDir', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled) return backupInfo();
  const fromHere = path.relative(dir(), r.filePaths[0]);
  if (!fromHere.startsWith('..') && !path.isAbsolute(fromHere))
    throw new Error('choisis un dossier en dehors de celui de l’application');
  writeSettings({ backupDir: r.filePaths[0] });
  await runBackup();
  return backupInfo();
});
ipcMain.handle('backupStop', () => {
  writeSettings({ backupDir: '' });
  backupError = '';
  return backupInfo();
});
ipcMain.handle('restore', async (_, place: BackupPlace, name: string) => {
  const dest = place === 'dir' ? backupDest() : HERE();
  const wanted = backup.open(dest, name); // lue avant la sauvegarde ci-dessous, qui peut retirer la plus ancienne
  // L'état actuel reste récupérable, même si la liste est illisible
  let current: Lineup[] | undefined;
  try {
    current = readDb();
  } catch {
    fs.copyFileSync(db(), path.join(dir(), 'lineups.illisible.json'));
  }
  backupNames = {};
  await runBackup();
  if (current) await backup.saveTo(HERE(), db());
  const { list, missing } = await backup.bringMedia(backupDest() || dest, wanted, mediaDir());
  backupNames = {};
  writeDb(list);
  return { all: list, missing };
});
ipcMain.handle('save', (_, data: Lineup[]) => writeDb(data));
ipcMain.handle('pick', async (_, type: string) => {
  const r = await dialog.showOpenDialog(win, {
    properties: ['openFile'],
    filters: [{ name: type, extensions: type === 'image' ? ['png', 'jpg', 'jpeg', 'webp'] : ['mp4', 'webm'] }],
  });
  if (r.canceled) return '';
  const dest = mediaPath(Date.now() + path.extname(r.filePaths[0]));
  fs.copyFileSync(r.filePaths[0], dest);
  return pathToFileURL(dest).href;
});
ipcMain.handle('paste', (_, bytes: ArrayBuffer) => writeMedia(Date.now() + '.png', new Uint8Array(bytes)));
// Export et import : un seul fichier, images et vidéos incluses (voir share.ts)
const filters = [{ name: 'Lineups', extensions: ['lineups'] }];
ipcMain.handle('export', async (_, data: Lineup[]) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: 'mes-lineups.lineups', filters });
  return r.canceled ? null : share.exportTo(r.filePath, data, progress('export'));
});
ipcMain.handle('import', async (): Promise<ImportResult | null> => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters });
  if (r.canceled) return null;
  const { added, skipped, undo } = await share.importFrom(
    r.filePaths[0],
    mediaDir(),
    readDb().map((l) => l.id),
    progress('import'),
  );
  try {
    // Relu après l'extraction : une lineup enregistrée entre-temps est gardée. Les lineups existantes ne changent jamais
    const all = [...readDb(), ...added];
    if (added.length) {
      if (fs.existsSync(db())) fs.copyFileSync(db(), path.join(dir(), 'lineups.avant-import.json'));
      writeDb(all);
    }
    return { all, added: added.length, skipped };
  } catch (e) {
    undo();
    throw e;
  }
});
ipcMain.on('hide', () => hide());
ipcMain.on('quit', () => app.quit());

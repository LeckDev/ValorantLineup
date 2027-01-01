// Pont entre l'interface et le processus principal : seules ces fonctions sont accessibles aux pages.
import { contextBridge, ipcRenderer as ipc } from 'electron';
import type { Keys } from '../shared/keys';
import type {
  Ask,
  BackupInfo,
  BackupPlace,
  Capture,
  Colors,
  ExportResult,
  ImportResult,
  Lineup,
  MapView,
  PanelContent,
  ProgressKind,
  RestoreResult,
  SetKeyResult,
  Settings,
} from '../shared/types';

const listen =
  <A extends unknown[]>(channel: string) =>
  (fn: (...args: A) => void): void => {
    ipc.on(channel, (_, ...args) => fn(...(args as A)));
  };

const api = {
  // Lineups et images
  load: (): Promise<Lineup[]> => ipc.invoke('load'),
  save: (data: Lineup[]): Promise<void> => ipc.invoke('save', data),
  pick: (type: string): Promise<string> => ipc.invoke('pick', type),
  paste: (bytes: ArrayBuffer): Promise<string> => ipc.invoke('paste', bytes),
  exportAll: (data: Lineup[]): Promise<ExportResult | null> => ipc.invoke('export', data),
  importAll: (): Promise<ImportResult | null> => ipc.invoke('import'),

  // Screens de la lineup en cours
  captures: (): Promise<Capture | undefined> => ipc.invoke('captures'),
  consume: (urls: string[]): Promise<void> => ipc.invoke('consume', urls),
  clearCaptures: (): Promise<void> => ipc.invoke('clearCaptures'),
  onCaptures: listen<[count: number]>('captures'),
  onQueue: listen<[capture: Capture | undefined, keys: Keys, ask: Ask | 'full']>('queue'),
  setCreation: (on: boolean): void => ipc.send('creation', on),

  // Vignettes en jeu
  panel: (content: PanelContent): Promise<boolean> => ipc.invoke('panel', content),
  onPanel: listen<[content: PanelContent]>('panel'),
  panelReady: (): void => ipc.send('panelReady'),
  onPage: listen<[]>('page'),
  onMap: listen<[filter?: string]>('map'),
  mapView: (view: MapView): void => ipc.send('mapView', view),
  onMapView: listen<[view: MapView]>('mapView'),
  mapReady: (): void => ipc.send('mapReady'),
  onColors: listen<[colors?: Colors]>('colors'),

  // Réglages et raccourcis
  settings: (): Promise<Settings> => ipc.invoke('settings'),
  setSettings: (change: Settings): Promise<void> => ipc.invoke('setSettings', change),
  keys: (): Promise<Keys> => ipc.invoke('keys'),
  setKey: (id: string, key: string): Promise<SetKeyResult> => ipc.invoke('setKey', id, key),
  resetKeys: (): Promise<Keys> => ipc.invoke('resetKeys'),
  recording: (on: boolean): void => ipc.send('recording', on),

  // Sauvegarde
  backup: (): Promise<BackupInfo> => ipc.invoke('backup'),
  backupDir: (): Promise<BackupInfo> => ipc.invoke('backupDir'),
  backupStop: (): Promise<BackupInfo> => ipc.invoke('backupStop'),
  restore: (place: BackupPlace, name: string): Promise<RestoreResult> => ipc.invoke('restore', place, name),

  // Fenêtre et mises à jour
  onUpdate: listen<[version: string]>('update'),
  downloadUpdate: (): Promise<void> => ipc.invoke('downloadUpdate'),
  installUpdate: (): void => ipc.send('installUpdate'),
  onProgress: listen<[kind: ProgressKind, done: number, total: number]>('progress'),
  onHide: listen<[]>('hidden'),
  hide: (): void => ipc.send('hide'),
  quit: (): void => ipc.send('quit'),
};

export type Api = typeof api;

contextBridge.exposeInMainWorld('api', api);

// Pont de la fenêtre cachée de capture : elle ne peut que recevoir ces trois ordres et renvoyer une image.
import { contextBridge, ipcRenderer as ipc } from 'electron';
import type { CaptureKind } from '../shared/types';

const captureApi = {
  onStart: (fn: (sourceId: string, width: number, height: number) => void): void => {
    ipc.on('start', (_, id: string, width: number, height: number) => fn(id, width, height));
  },
  onStop: (fn: () => void): void => {
    ipc.on('stop', () => fn());
  },
  onGrab: (fn: (kind: CaptureKind) => void): void => {
    ipc.on('grab', (_, kind: CaptureKind) => fn(kind));
  },
  sendFrame: (kind: CaptureKind, bytes: Uint8Array): void => ipc.send('frame', kind, bytes),
};

export type CaptureApi = typeof captureApi;

contextBridge.exposeInMainWorld('captureApi', captureApi);

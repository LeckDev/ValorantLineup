// API Windows standard sur les fenêtres : aucun accès au jeu ni à sa mémoire.
import type { BrowserWindow } from 'electron';
import koffi from 'koffi';

/** Identifiant d'une fenêtre Windows, opaque. */
export type Handle = unknown;

const user32 = koffi.load('user32.dll');
export const GetForegroundWindow: () => Handle = user32.func('void * __stdcall GetForegroundWindow()');
export const SetForegroundWindow: (h: Handle) => boolean = user32.func('bool __stdcall SetForegroundWindow(void *h)');
export const ShowWindow: (h: Handle, cmd: number) => boolean = user32.func(
  'bool __stdcall ShowWindow(void *h, int cmd)',
);
const GetWindowTextW: (h: Handle, buf: Buffer, max: number) => number = user32.func(
  'int __stdcall GetWindowTextW(void *h, _Out_ uint8_t *buf, int max)',
);
const SetWindowPos: (h: Handle, after: number, x: number, y: number, w: number, h2: number, flags: number) => boolean =
  user32.func('bool __stdcall SetWindowPos(void *h, intptr_t after, int x, int y, int w, int h2, uint32_t flags)');
const GetAsyncKeyState: (key: number) => number = user32.func('int16_t __stdcall GetAsyncKeyState(int key)');

// Valeurs de ShowWindow
export const SHOW_NO_ACTIVATE = 4;
export const MINIMIZE_NO_ACTIVATE = 7;
// Places dans l'ordre d'affichage, pour place()
export const TOPMOST = -1;
export const NORMAL = -2;
// Touches, pour held()
export const ALT = 0xa4;
export const TAB = 0x09;

export const handle = (w: BrowserWindow): Handle => w.getNativeWindowHandle().readBigInt64LE();

/** Change l'ordre d'affichage sans déplacer la fenêtre ni prendre le focus. */
export const place = (after: number, w: BrowserWindow): boolean =>
  SetWindowPos(handle(w), after, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);

export const held = (key: number): boolean => (GetAsyncKeyState(key) & 0x8000) !== 0;

/** Le jeu est reconnu au titre de sa fenêtre. */
export function isGame(h: Handle): boolean {
  if (!h) return false;
  const buf = Buffer.alloc(512);
  return buf.toString('utf16le', 0, GetWindowTextW(h, buf, 256) * 2).trim() === 'VALORANT';
}
export const inGame = (): boolean => isGame(GetForegroundWindow());

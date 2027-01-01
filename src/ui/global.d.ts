import type { Api } from '../preload/preload';

declare global {
  /** Exposée par preload.ts. */
  const api: Api;
  interface Window {
    api: Api;
  }
}

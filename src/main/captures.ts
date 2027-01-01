// Screens pris en jeu pour la lineup en cours : ajout et retrait. Ne dépend pas d'Electron.
import { MAX_AIMS, type Capture, type CaptureKind } from '../shared/types';

/** Ce qu'on retire : tout, toutes les visées, un type de screen, ou une visée par son rang. */
export type Drop = 'all' | 'aims' | 'pos' | 'result' | number;

export const aimsFull = (c: Capture | undefined): boolean => !!c && c.aim.filter(Boolean).length >= MAX_AIMS;

/** Une nouvelle visée prend la première place libre ; une position ou un résultat remplace le précédent. */
export function addShot(c: Capture | undefined, kind: CaptureKind, url: string): Capture {
  const next: Capture = { pos: c?.pos || '', aim: [...(c?.aim || [])], result: c?.result || '' };
  if (kind !== 'aim') next[kind] = url;
  else if (!aimsFull(c)) {
    const free = next.aim.indexOf('');
    next.aim[free < 0 ? next.aim.length : free] = url;
  }
  return next;
}

export function shotUrls(c: Capture, what: Drop = 'all'): string[] {
  const urls = {
    all: [c.pos, ...c.aim, c.result],
    aims: c.aim,
    pos: [c.pos],
    result: [c.result],
  };
  return (typeof what === 'number' ? [c.aim[what]] : urls[what]).filter((u): u is string => !!u);
}

/** Les screens restants, ou null s'il n'y en a plus. Une visée restante garde sa place. */
export function withoutShots(c: Capture, urls: string[]): Capture | null {
  const keep = (u?: string) => (u && !urls.includes(u) ? u : '');
  const left: Capture = { pos: keep(c.pos), aim: c.aim.map(keep), result: keep(c.result) };
  while (left.aim.at(-1) === '') left.aim.pop();
  return shotUrls(left).length ? left : null;
}

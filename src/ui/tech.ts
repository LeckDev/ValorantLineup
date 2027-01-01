// Description d'un tir à partir des boutons du formulaire : « JumpThrow - 2 charges 1 rebond ».
import { lang, tr } from '../shared/i18n';
import type { Lang, Lineup, Tech } from '../shared/types';

export const MOVES = ['JumpThrow', 'Crouch', 'Run', 'Clic droit'];
export const blankTech = (): Tech => ({ charges: null, bounces: null, moves: [] });

export function techText(t: Tech | undefined, to: Lang = lang): string {
  if (!t) return '';
  const count = (v: number | null, word: string) => (v == null ? '' : `${v} ${tr(word, {}, to)}${v > 1 ? 's' : ''}`);
  const numbers = [count(t.charges, 'charge'), count(t.bounces, 'rebond')].filter(Boolean).join(' ');
  return [t.moves.map((m) => tr(m, {}, to)).join(' + '), numbers].filter(Boolean).join(' - ');
}

/** Ligne écrite pour le tir `i` d'une lineup qui en a `shots` ; numérotée à partir de deux tirs. */
export function autoLine(t: Tech, i: number, shots: number, to?: Lang): string {
  const text = i < shots ? techText(t, to) : '';
  return text && shots > 1 ? `${i + 1} : ${text}` : text;
}

/** Relit une description déjà au format habituel, pour que les boutons la reprennent sans la réécrire. */
export function parseTech(desc: string): Tech | null {
  const found =
    /^\s*(?:(jump\s*throw|crouch)\s*-\s*)?([0-3])\s*charges?(?:\s+([0-2])\s*(?:rebond|bounce)s?)?\s*$/i.exec(desc);
  if (!found) return null;
  const [, move, charges, bounces] = found as (string | undefined)[];
  return {
    charges: +charges!,
    bounces: bounces === undefined ? null : +bounces,
    moves: move ? [/crouch/i.test(move) ? 'Crouch' : 'JumpThrow'] : [],
  };
}

/** Remet une lineup au format actuel, dont celles créées avec la première version. */
export function upgrade(l: Lineup): void {
  if (l.side !== 'défense') l.side = 'attaque';
  if (l.tech) {
    l.desc = [techText(l.tech, 'fr'), l.desc].filter(Boolean).join('\n');
    l.techs = [l.tech];
    delete l.tech;
  }
  l.images ||= l.image ? [{ url: l.image, dots: [] }] : [];
}

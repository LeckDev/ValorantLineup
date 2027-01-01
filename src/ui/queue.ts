// Screens en attente (mode création) : une pastille par type de screen de la lineup en cours.
import { tr } from '../shared/i18n';
import { keyLabel } from '../shared/keys';
import type { Capture, CaptureKind } from '../shared/types';
import { $, make } from './dom';
import { applyColors } from './theme';
import { translatePage } from './translate';

const KINDS: [CaptureKind, string][] = [
  ['pos', 'Position'],
  ['aim', 'Visée'],
  ['result', 'Résultat'],
];
function count(c: Capture, kind: CaptureKind): number {
  if (kind === 'aim') return c.aim.length;
  return c[kind] ? 1 : 0;
}

translatePage();
api.onColors(applyColors);
api.onQueue((queue, keys) => {
  const last = queue[queue.length - 1];
  const current = last && !last.done ? last : null; // après « Lineup suivante », la lineup en cours est vide
  const items: HTMLElement[] = KINDS.flatMap(([kind, label]) => {
    const n = current ? count(current, kind) : 0;
    if (!n) return [];
    const key = keys[kind] ? [make('kbd', { textContent: keyLabel(keys[kind]) })] : [];
    return [make('span', {}, ...key, tr(label), ...(n > 1 ? [make('b', { textContent: `×${n}` })] : []))];
  });
  const ready = queue.length - (current ? 1 : 0);
  if (ready) {
    const text = tr('{n} lineup{s} en attente', { n: ready, s: ready > 1 ? 's' : '' });
    items.push(make('small', { textContent: (current ? '+ ' : '') + text }));
  }
  $('#queue').replaceChildren(...items);
});

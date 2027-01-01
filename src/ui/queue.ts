// Screens de la lineup en cours (mode création) : une pastille par type, puis le choix du screen à supprimer.
import { tr } from '../shared/i18n';
import { dropKeys, keyLabel, type Keys } from '../shared/keys';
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
  if (kind === 'aim') return c.aim.filter(Boolean).length;
  return c[kind] ? 1 : 0;
}
const badge = (key: string) => (key ? [make('kbd', { textContent: keyLabel(key) })] : []);
const title = (text: string) => make('em', { textContent: text });

/** En cours de suppression, un screen dont la touche est désactivée ne peut pas être choisi. */
function kinds(c: Capture, keys: Keys, asking: boolean): HTMLElement[] {
  return KINDS.flatMap(([kind, label]) => {
    const n = count(c, kind);
    if (!n || (asking && !keys[kind])) return [];
    // Une visée seule à la place 2 : le prochain screen prendra la place 1
    const second = kind === 'aim' && n === 1 && !c.aim[0];
    const times = n > 1 || second ? [make('b', { textContent: second ? tr('n° {n}', { n: 2 }) : `×${n}` })] : [];
    return [make('span', {}, ...badge(keys[kind]), tr(label), ...times)];
  });
}
/** Les visées se ressemblent : une miniature montre laquelle est laquelle. */
function aims(c: Capture, keys: Keys): HTMLElement[] {
  return dropKeys(keys, c.aim.length).map((key, i) =>
    make('figure', {}, make('img', { src: c.aim[i] }), ...badge(key)),
  );
}

translatePage();
api.onColors(applyColors);
api.onQueue((c, keys, ask) => {
  const box = $('#queue');
  box.classList.toggle('ask', !!c && !!ask);
  box.classList.toggle('aim', ask === 'aim');
  if (!c) return box.replaceChildren();
  if (!ask) return box.replaceChildren(...kinds(c, keys, false));
  const all = (text: string) => make('span', { className: 'all' }, ...badge(keys.undo), text);
  if (ask === 'full')
    return box.replaceChildren(title(tr('2 visées maximum')), ...(keys.undo ? [all(tr('Supprimer un screen'))] : []));
  if (ask === 'aim') box.replaceChildren(title(tr('Supprimer quelle visée ?')), ...aims(c, keys), all(tr('Toutes')));
  else box.replaceChildren(title(tr('Supprimer :')), ...kinds(c, keys, true), all(tr('Tout')));
});

// Raccourcis modifiables, partagés entre l'interface et le processus principal.
import { tr } from './i18n';

export interface Shortcut {
  id: string;
  key: string;
  group: string;
  label: string;
  /** Actif pendant le jeu, donc réservé dans tout Windows ; les autres n'agissent que sur la map de l'overlay. */
  global?: boolean;
  n?: number;
}
/** Touche choisie pour chaque raccourci, au format d'Electron (« Alt+D ») ; '' : désactivé. */
export type Keys = Record<string, string>;

const IN_GAME = 'En jeu';
const CAPTURES = 'Captures (mode création)';
const ON_MAP = 'Filtres (sur la map)';

export const SHORTCUTS: Shortcut[] = [
  { id: 'overlay', key: 'Alt+D', group: IN_GAME, label: 'Ouvrir ou masquer la map', global: true },
  { id: 'panel', key: 'Alt+S', group: IN_GAME, label: 'Afficher ou masquer la vignette', global: true },
  // Réservé seulement tant que la vignette d'une lineup est affichée : une touche seule convient, même celle d'un filtre
  { id: 'page', key: 'F', group: IN_GAME, label: 'Vignette : position ↔ visée', global: true },
  // « Alt » seul : au relâchement, voir watchAlt() dans main.ts
  { id: 'map', key: 'Alt', group: IN_GAME, label: 'Vignette de la map, à filtrer', global: true },
  { id: 'pos', key: 'F7', group: CAPTURES, label: 'Screen de position', global: true },
  { id: 'aim', key: 'F8', group: CAPTURES, label: 'Screen de visée', global: true },
  { id: 'result', key: 'F9', group: CAPTURES, label: 'Screen du résultat', global: true },
  { id: 'undo', key: 'F6', group: CAPTURES, label: 'Supprimer un screen (2 fois : tous)', global: true },
  // Ajoutée aux touches de filtres quand la vignette de la map est affichée en jeu ; vide : les touches seules, que le jeu ne reçoit plus
  { id: 'mod', key: '', group: ON_MAP, label: 'En jeu, touche à ajouter' },
  { id: 'view', key: 'A', group: ON_MAP, label: 'Arrivées ↔ Départs' },
  { id: 'side', key: 'E', group: ON_MAP, label: 'Attaque ↔ Défense' },
  { id: 'fav', key: 'F', group: ON_MAP, label: 'Favoris' },
  // Filtres de l'agent affiché, dans l'ordre où ils apparaissent
  ...Array.from({ length: 9 }, (_, i) => ({
    id: `goal:${i + 1}`,
    key: String(i + 1),
    group: ON_MAP,
    label: 'Filtre {n}',
    n: i + 1,
  })),
];
// Jusqu'à la 1.3.1, ces touches étaient enregistrées par nom de filtre
const OLD_GOALS = ['Anti-trap', 'Anti-rush', 'Post-plant', 'Info', 'Retake'];
export const MODS = ['', 'Alt', 'Ctrl', 'Ctrl+Alt', 'Alt+Shift'];
const NAMED: Record<string, string> = {
  Space: 'Espace',
  Tab: 'Tab',
  Up: '↑',
  Down: '↓',
  Left: '←',
  Right: '→',
  Insert: 'Inser',
  Delete: 'Suppr',
  Home: 'Début',
  End: 'Fin',
  PageUp: 'Page ↑',
  PageDown: 'Page ↓',
};
const VALID = new RegExp(
  `^(Ctrl\\+)?(Alt\\+)?(Shift\\+)?([A-Z]|\\d|num\\d|F([1-9]|1\\d|2[0-4])|${Object.keys(NAMED).join('|')})$`,
);
const DIRECT = /^(F\d+|num\d|Insert|Home|End|PageUp|PageDown)$/; // utilisables seules en jeu sans gêner les commandes

const find = (id: string) => SHORTCUTS.find((s) => s.id === id);
export const shortcutLabel = (s: Shortcut): string => tr(s.label, { n: s.n });

type KeyPress = Pick<KeyboardEvent, 'key' | 'code'> & Partial<Pick<KeyboardEvent, 'ctrlKey' | 'altKey' | 'shiftKey'>>;
const ARROWS: Record<string, string> = {
  ' ': 'Space',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
};

/** Touche d'un événement clavier, au format d'Electron (« Alt+D ») ; '' si elle n'est pas utilisable. */
export function keyOf(e: KeyPress): string {
  const named = ARROWS[e.key] || e.key;
  // Les chiffres viennent de la touche physique : sur un clavier AZERTY, « 1 » donne « & »
  const digit = /^(Digit|Numpad)(\d)$/.exec(e.code);
  const letter = /^[a-z]$/i.test(named) ? named.toUpperCase() : named;
  const k = digit ? (digit[1] === 'Numpad' ? 'num' : '') + digit[2] : letter;
  const full = (e.ctrlKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + k;
  return VALID.test(full) ? full : '';
}

export function keyLabel(key: string): string {
  if (!key) return tr('Aucun');
  const name = (k: string) => (k === 'Shift' ? tr('Maj') : NAMED[k] ? tr(NAMED[k]) : k.replace('num', 'Num '));
  return key.split('+').map(name).join(' + ');
}

/** Raison de refuser un raccourci, ou '' s'il convient. Un raccourci vide désactive l'action. */
export function keyProblem(id: string, key: unknown, keys: Keys): string {
  const s = find(id);
  if (!s || typeof key !== 'string') return tr('Raccourci inconnu.');
  if (id === 'mod') return MODS.includes(key) ? '' : tr('Cette touche n’est pas utilisable.');
  if (id === 'map' && key === 'Alt') return '';
  if (!key) return id === 'overlay' ? tr('Ce raccourci est indispensable pour ouvrir la map.') : '';
  if (!VALID.test(key)) return tr('Cette touche n’est pas utilisable.');
  if (s.global && id !== 'page' && !/Ctrl|Alt/.test(key) && !DIRECT.test(key.replace('Shift+', '')))
    return tr('« {key} » serait bloquée en jeu : ajoute Alt ou Ctrl, ou choisis une touche F1 à F24.', {
      key: keyLabel(key),
    });
  const separate = (o: Shortcut) => (id === 'page' && !o.global) || (o.id === 'page' && !s.global);
  const other = SHORTCUTS.find((o) => o.id !== id && keys[o.id] === key && !separate(o));
  return other ? tr('« {key} » sert déjà à : {what}.', { key: keyLabel(key), what: shortcutLabel(other) }) : '';
}

/** Touche d'un filtre en jeu : avec Alt comme touche ajoutée, « A » devient « Alt+A ». */
export function gameKey(id: string, keys: Keys): string {
  if (!keys[id]) return '';
  const parts = [...keys.mod.split('+'), ...keys[id].split('+')];
  const mods = ['Ctrl', 'Alt', 'Shift'].filter((m) => parts.includes(m));
  return [...mods, parts[parts.length - 1]].join('+');
}
/** Une touche seule doit aussi répondre en marchant (Maj) ou accroupi (Ctrl). */
export function withMoves(key: string): string[] {
  if (!key) return [];
  return key.includes('+') ? [key] : [key, 'Shift+' + key, 'Ctrl+' + key];
}
/** Touches à réserver pour un filtre. */
export const gameKeys = (id: string, keys: Keys): string[] => withMoves(gameKey(id, keys));
export const FILTERS = SHORTCUTS.filter((s) => !s.global && s.id !== 'mod').map((s) => s.id);

/**
 * Raison de refuser un changement parce qu'un filtre, en jeu, tomberait sur un autre raccourci.
 * `page` n'est pas concerné : il ne sert que sur l'autre vignette.
 */
export function gameProblem(id: string, keys: Keys): string {
  for (const f of FILTERS)
    for (const g of SHORTCUTS) {
      if (!g.global || g.id === 'page' || !keys[f] || keys[g.id] !== gameKey(f, keys)) continue;
      if (![f, g.id, 'mod'].includes(id)) continue;
      return tr('En jeu, « {key} » servirait à la fois à : {a} et {b}.', {
        key: keyLabel(keys[g.id]),
        a: shortcutLabel(g),
        b: shortcutLabel(find(f)!),
      });
    }
  return '';
}

/** Touches pour choisir une visée à supprimer : F1, F2… sans celles qui gardent leur action pendant ce choix. */
export function dropKeys(keys: Keys, n: number): string[] {
  const used = [keys.overlay, keys.panel, keys.undo];
  return Array.from({ length: 12 }, (_, i) => `F${i + 1}`)
    .filter((k) => !used.includes(k))
    .slice(0, n);
}

/** Raccourcis enregistrés, complétés par ceux d'origine ; une valeur invalide ou en double est ignorée. */
export function mergeKeys(saved?: unknown): Keys {
  const keys: Keys = {};
  const own: Record<string, unknown> = saved && typeof saved === 'object' ? { ...saved } : {};
  OLD_GOALS.forEach((name, i) => {
    if (`goal:${name}` in own) own[`goal:${i + 1}`] ??= own[`goal:${name}`];
  });
  for (const s of SHORTCUTS) if (s.id in own && !keyProblem(s.id, own[s.id], keys)) keys[s.id] = own[s.id] as string;
  for (const s of SHORTCUTS) if (!(s.id in keys)) keys[s.id] = keyProblem(s.id, s.key, keys) ? '' : s.key;
  return keys;
}

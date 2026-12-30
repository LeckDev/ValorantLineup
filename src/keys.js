// Raccourcis modifiables, partagés entre l'interface et main.js.
// global : actif pendant le jeu, donc réservé dans tout Windows ; les autres n'agissent que sur la map de l'overlay.
const say = typeof module !== 'undefined' ? require('./i18n').tr : tr;
const SHORTCUTS = [
  { id: 'overlay', key: 'Alt+D', group: 'En jeu', label: 'Ouvrir ou masquer la map', global: true },
  { id: 'panel', key: 'Alt+S', group: 'En jeu', label: 'Afficher ou masquer la vignette', global: true },
  // Réservé seulement tant que la vignette d'une lineup est affichée : une touche seule convient, même celle d'un filtre
  { id: 'page', key: 'F', group: 'En jeu', label: 'Vignette : position ↔ visée', global: true },
  // « Alt » seul : au relâchement, voir watchAlt() dans main.js
  { id: 'map', key: 'Alt', group: 'En jeu', label: 'Vignette de la map, à filtrer', global: true },
  { id: 'pos', key: 'F7', group: 'Captures (mode création)', label: 'Screen de position', global: true },
  { id: 'aim', key: 'F8', group: 'Captures (mode création)', label: 'Screen de visée', global: true },
  { id: 'result', key: 'F9', group: 'Captures (mode création)', label: 'Screen du résultat', global: true },
  { id: 'next', key: 'F10', group: 'Captures (mode création)', label: 'Lineup suivante', global: true },
  { id: 'undo', key: 'F6', group: 'Captures (mode création)', label: 'Supprimer le dernier screen', global: true },
  // Ajoutée aux touches de filtres quand la vignette de la map est affichée en jeu ; vide : les touches seules, que le jeu ne reçoit plus
  { id: 'mod', key: '', group: 'Filtres (sur la map)', label: 'En jeu, touche à ajouter' },
  { id: 'view', key: 'A', group: 'Filtres (sur la map)', label: 'Arrivées ↔ Départs' },
  { id: 'side', key: 'E', group: 'Filtres (sur la map)', label: 'Attaque ↔ Défense' },
  { id: 'fav', key: 'F', group: 'Filtres (sur la map)', label: 'Favoris' },
  // Filtres de l'agent affiché, dans l'ordre où ils apparaissent
  ...Array.from({ length: 9 }, (_, i) => ({ id: `goal:${i + 1}`, key: String(i + 1), group: 'Filtres (sur la map)', label: 'Filtre {n}', n: i + 1 }))
];
// Jusqu'à la 1.3.1, ces touches étaient enregistrées par nom de filtre
const OLD_GOALS = ['Anti-trap', 'Anti-rush', 'Post-plant', 'Info', 'Retake'];
const shortcutLabel = s => say(s.label, s);
const MODS = ['', 'Alt', 'Ctrl', 'Ctrl+Alt', 'Alt+Shift'];
const NAMED = { Space: 'Espace', Tab: 'Tab', Up: '↑', Down: '↓', Left: '←', Right: '→', Insert: 'Inser', Delete: 'Suppr', Home: 'Début', End: 'Fin', PageUp: 'Page ↑', PageDown: 'Page ↓' };
const VALID = new RegExp(`^(Ctrl\\+)?(Alt\\+)?(Shift\\+)?([A-Z]|\\d|num\\d|F([1-9]|1\\d|2[0-4])|${Object.keys(NAMED).join('|')})$`);
const DIRECT = /^(F\d+|num\d|Insert|Home|End|PageUp|PageDown)$/; // utilisables seules en jeu sans gêner les commandes

// Touche d'un événement clavier, au format d'Electron (« Alt+D ») ; '' si elle n'est pas utilisable
function keyOf(e) {
  const named = { ' ': 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right' }[e.key] || e.key;
  // Les chiffres viennent de la touche physique : sur un clavier AZERTY, « 1 » donne « & »
  const digit = /^(Digit|Numpad)(\d)$/.exec(e.code);
  const k = digit ? (digit[1] === 'Numpad' ? 'num' : '') + digit[2] : /^[a-z]$/i.test(named) ? named.toUpperCase() : named;
  const full = (e.ctrlKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + k;
  return VALID.test(full) ? full : '';
}
const keyLabel = key => key ? key.split('+').map(k => k === 'Shift' ? say('Maj') : NAMED[k] ? say(NAMED[k]) : k.replace('num', 'Num ')).join(' + ') : say('Aucun');

// Raison de refuser un raccourci, ou '' s'il convient. Un raccourci vide désactive l'action
function keyProblem(id, key, keys) {
  const s = SHORTCUTS.find(s => s.id === id);
  if (!s || typeof key !== 'string') return say('Raccourci inconnu.');
  if (id === 'mod') return MODS.includes(key) ? '' : say('Cette touche n’est pas utilisable.');
  if (id === 'map' && key === 'Alt') return '';
  if (!key) return id === 'overlay' ? say('Ce raccourci est indispensable pour ouvrir la map.') : '';
  if (!VALID.test(key)) return say('Cette touche n’est pas utilisable.');
  if (s.global && id !== 'page' && !/Ctrl|Alt/.test(key) && !DIRECT.test(key.replace('Shift+', ''))) return say('« {key} » serait bloquée en jeu : ajoute Alt ou Ctrl, ou choisis une touche F1 à F24.', { key: keyLabel(key) });
  const other = SHORTCUTS.find(o => o.id !== id && keys[o.id] === key && !(id === 'page' && !o.global) && !(o.id === 'page' && !s.global));
  return other ? say('« {key} » sert déjà à : {what}.', { key: keyLabel(key), what: shortcutLabel(other) }) : '';
}
// Touche d'un filtre en jeu : avec Alt comme touche ajoutée, « A » devient « Alt+A »
function gameKey(id, keys) {
  if (!keys[id]) return '';
  const parts = [...keys.mod.split('+'), ...keys[id].split('+')], mods = ['Ctrl', 'Alt', 'Shift'];
  return [...mods.filter(m => parts.includes(m)), parts[parts.length - 1]].join('+');
}
// Une touche seule doit aussi répondre en marchant (Maj) ou accroupi (Ctrl)
const withMoves = key => !key ? [] : key.includes('+') ? [key] : [key, 'Shift+' + key, 'Ctrl+' + key];
// Touches à réserver pour un filtre
const gameKeys = (id, keys) => withMoves(gameKey(id, keys));
const FILTERS = SHORTCUTS.filter(s => !s.global && s.id !== 'mod').map(s => s.id);
// Raison de refuser un changement parce qu'un filtre, en jeu, tomberait sur un autre raccourci.
// `page` n'est pas concerné : il ne sert que sur l'autre vignette
function gameProblem(id, keys) {
  for (const f of FILTERS) for (const g of SHORTCUTS) {
    if (!g.global || g.id === 'page' || !keys[f] || keys[g.id] !== gameKey(f, keys) || ![f, g.id, 'mod'].includes(id)) continue;
    return say('En jeu, « {key} » servirait à la fois à : {a} et {b}.', { key: keyLabel(keys[g.id]), a: shortcutLabel(g), b: shortcutLabel(SHORTCUTS.find(s => s.id === f)) });
  }
  return '';
}
// Raccourcis enregistrés, complétés par ceux d'origine ; une valeur invalide ou en double est ignorée
function mergeKeys(saved) {
  const keys = {}, own = saved && typeof saved === 'object' ? { ...saved } : {};
  OLD_GOALS.forEach((name, i) => { if (`goal:${name}` in own) own[`goal:${i + 1}`] ??= own[`goal:${name}`]; });
  for (const s of SHORTCUTS) if (s.id in own && !keyProblem(s.id, own[s.id], keys)) keys[s.id] = own[s.id];
  for (const s of SHORTCUTS) if (!(s.id in keys)) keys[s.id] = keyProblem(s.id, s.key, keys) ? '' : s.key;
  return keys;
}
if (typeof module !== 'undefined') module.exports = { shortcutLabel, SHORTCUTS, FILTERS, MODS, gameKey, gameKeys, withMoves, gameProblem, keyOf, keyLabel, keyProblem, mergeKeys };

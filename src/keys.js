// Raccourcis modifiables, partagés entre l'interface et main.js.
// global : actif pendant le jeu, donc réservé dans tout Windows ; les autres n'agissent que sur la map de l'overlay.
const SHORTCUTS = [
  { id: 'overlay', key: 'Alt+D', group: 'En jeu', label: 'Ouvrir ou masquer la map', global: true },
  { id: 'panel', key: 'Alt+S', group: 'En jeu', label: 'Afficher ou masquer la vignette', global: true },
  { id: 'page', key: 'Alt+F', group: 'En jeu', label: 'Vignette : position ↔ visée', global: true },
  { id: 'pos', key: 'F7', group: 'Captures (mode création)', label: 'Screen de position', global: true },
  { id: 'aim', key: 'F8', group: 'Captures (mode création)', label: 'Screen de visée', global: true },
  { id: 'result', key: 'F9', group: 'Captures (mode création)', label: 'Screen du résultat', global: true },
  { id: 'next', key: 'F10', group: 'Captures (mode création)', label: 'Lineup suivante', global: true },
  { id: 'undo', key: 'F6', group: 'Captures (mode création)', label: 'Supprimer le dernier screen', global: true },
  { id: 'view', key: 'A', group: 'Filtres (sur la map)', label: 'Arrivées ↔ Départs' },
  { id: 'side', key: 'E', group: 'Filtres (sur la map)', label: 'Attaque ↔ Défense' },
  { id: 'fav', key: 'F', group: 'Filtres (sur la map)', label: 'Favoris' },
  // Une par intention de GOALS (app.js)
  { id: 'goal:Anti-trap', key: '1', group: 'Filtres (sur la map)', label: 'Anti-trap' },
  { id: 'goal:Anti-rush', key: '2', group: 'Filtres (sur la map)', label: 'Damage' },
  { id: 'goal:Post-plant', key: '3', group: 'Filtres (sur la map)', label: 'Post-plant' },
  { id: 'goal:Info', key: '4', group: 'Filtres (sur la map)', label: 'Info' },
  { id: 'goal:Retake', key: '5', group: 'Filtres (sur la map)', label: 'Retake' }
];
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
const keyLabel = key => key ? key.split('+').map(k => k === 'Shift' ? 'Maj' : NAMED[k] || k.replace('num', 'Num ')).join(' + ') : 'Aucun';

// Raison de refuser un raccourci, ou '' s'il convient. Un raccourci vide désactive l'action
function keyProblem(id, key, keys) {
  const s = SHORTCUTS.find(s => s.id === id);
  if (!s || typeof key !== 'string') return 'Raccourci inconnu.';
  if (!key) return id === 'overlay' ? 'Ce raccourci est indispensable pour ouvrir la map.' : '';
  if (!VALID.test(key)) return 'Cette touche n’est pas utilisable.';
  if (s.global && !/Ctrl|Alt/.test(key) && !DIRECT.test(key.replace('Shift+', ''))) return `« ${keyLabel(key)} » serait bloquée en jeu : ajoute Alt ou Ctrl, ou choisis une touche F1 à F24.`;
  const other = SHORTCUTS.find(o => o.id !== id && keys[o.id] === key);
  return other ? `« ${keyLabel(key)} » sert déjà à : ${other.label}.` : '';
}
// Raccourcis enregistrés, complétés par ceux d'origine ; une valeur invalide ou en double est ignorée
function mergeKeys(saved) {
  const keys = {}, own = saved && typeof saved === 'object' ? saved : {};
  for (const s of SHORTCUTS) if (s.id in own && !keyProblem(s.id, own[s.id], keys)) keys[s.id] = own[s.id];
  for (const s of SHORTCUTS) if (!(s.id in keys)) keys[s.id] = keyProblem(s.id, s.key, keys) ? '' : s.key;
  return keys;
}
if (typeof module !== 'undefined') module.exports = { SHORTCUTS, keyOf, keyLabel, keyProblem, mergeKeys };

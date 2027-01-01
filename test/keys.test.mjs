// Teste les règles des raccourcis, sans clavier ni Electron.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { dropKeys, SHORTCUTS, gameKey, gameKeys, withMoves, gameProblem, keyOf, keyLabel, keyProblem, mergeKeys } =
  createRequire(import.meta.url)('../out-test/keys.js');
const press = (key, code, mods = {}) => keyOf({ key, code, ...mods });

test('les raccourcis d’origine sont tous valides et différents, sauf F, propre à chaque vignette', () => {
  const keys = mergeKeys();
  assert.equal(new Set(Object.values(keys)).size, SHORTCUTS.length - 1);
  assert.deepEqual([keys.page, keys.fav], ['F', 'F']);
  for (const s of SHORTCUTS) assert.equal(keyProblem(s.id, keys[s.id], keys), '');
});
test('les touches sont reconnues sur un clavier AZERTY', () => {
  assert.equal(press('&', 'Digit1'), '1');
  assert.equal(press('a', 'KeyQ'), 'A');
  assert.equal(press('1', 'Numpad1'), 'num1');
  assert.equal(press('d', 'KeyD', { altKey: true }), 'Alt+D');
  assert.equal(press('F10', 'F10', { shiftKey: true }), 'Shift+F10');
  assert.equal(press('é', 'KeyX'), '');
  assert.equal(press('Dead', 'BracketLeft'), '');
  assert.equal(keyLabel('Shift+num1'), 'Maj + Num 1');
});
test('une touche seule est refusée en jeu, un doublon partout', () => {
  const keys = mergeKeys();
  assert.match(keyProblem('panel', 'E', keys), /bloquée/);
  assert.match(keyProblem('panel', 'Shift+5', keys), /bloquée/);
  assert.equal(keyProblem('panel', 'F5', keys), '');
  assert.equal(keyProblem('view', 'V', keys), '');
  assert.match(keyProblem('panel', 'Alt+D', keys), /sert déjà/);
  assert.ok(keyProblem('overlay', '', keys));
  assert.equal(keyProblem('page', '', keys), '');
  assert.equal(keyProblem('page', 'A', keys), '');
  assert.match(keyProblem('page', 'Alt+D', keys), /sert déjà/);
  assert.equal(mergeKeys({ page: 'Alt+F' }).page, 'Alt+F');
  assert.deepEqual(withMoves('F'), ['F', 'Shift+F', 'Ctrl+F']);
  assert.deepEqual(withMoves('Alt+F'), ['Alt+F']);
  assert.deepEqual(withMoves(''), []);
});
test('des réglages abîmés ou en double ne bloquent pas l’application', () => {
  for (const bad of [null, 3, 'x', { overlay: 5 }, { overlay: '' }, { overlay: 'Alt+É' }])
    assert.equal(mergeKeys(bad).overlay, 'Alt+D');
  const keys = mergeKeys({ view: 'F', panel: '' });
  assert.deepEqual([keys.view, keys.fav, keys.panel], ['F', '', '']);
});
test('en jeu, les filtres prennent une touche en plus, sans gêner les autres raccourcis', () => {
  const plain = mergeKeys(),
    keys = { ...plain, mod: 'Alt' };
  assert.deepEqual(gameKeys('goal:4', plain), ['4', 'Shift+4', 'Ctrl+4']);
  assert.deepEqual(gameKeys('goal:4', keys), ['Alt+4']);
  assert.deepEqual(gameKeys('view', { ...plain, view: 'Alt+A' }), ['Alt+A']);
  assert.deepEqual(gameKeys('view', { ...plain, view: '' }), []);
  for (const s of SHORTCUTS) assert.equal(gameProblem(s.id, plain), '');
  assert.equal(gameKey('view', keys), 'Alt+A');
  assert.equal(gameKey('goal:4', { ...keys, mod: 'Ctrl+Alt' }), 'Ctrl+Alt+4');
  assert.equal(gameKey('view', { ...keys, view: 'Ctrl+A' }), 'Ctrl+Alt+A');
  assert.equal(gameKey('view', { ...keys, view: '' }), '');
  for (const s of SHORTCUTS) assert.equal(gameProblem(s.id, keys), '');
  assert.match(gameProblem('view', { ...keys, view: 'D' }), /à la fois/);
  assert.match(gameProblem('map', { ...keys, map: 'Alt+4' }), /Filtre 4/);
  assert.match(gameProblem('mod', { ...keys, panel: 'Ctrl+A', mod: 'Ctrl' }), /à la fois/);
  assert.equal(gameProblem('fav', { ...keys, view: 'D' }), '');
  assert.equal(mergeKeys({ mod: 'Ctrl' }).mod, 'Ctrl');
  assert.equal(mergeKeys({ mod: 'X' }).mod, '');
  assert.ok(keyProblem('mod', 'X', keys));
  assert.equal(keyProblem('mod', '', keys), '');
  assert.equal(plain.map, 'Alt');
  assert.equal(mergeKeys({ map: 'Alt+C' }).map, 'Alt+C');
  assert.ok(keyProblem('panel', 'Alt', keys)); // Alt seul : pour la vignette de la map uniquement
});
test('les touches de filtres enregistrées par nom avant la 1.4 sont reprises', () => {
  const keys = mergeKeys({ 'goal:Info': 'I', 'goal:Anti-trap': '' });
  assert.deepEqual([keys['goal:4'], keys['goal:1'], keys['goal:2']], ['I', '', '2']);
});
test('les touches de choix d’une visée évitent celles qui gardent leur action', () => {
  assert.deepEqual(dropKeys(mergeKeys(), 3), ['F1', 'F2', 'F3']);
  assert.deepEqual(dropKeys(mergeKeys(), 6), ['F1', 'F2', 'F3', 'F4', 'F5', 'F7']);
  assert.deepEqual(dropKeys(mergeKeys({ overlay: 'F1', undo: 'F2' }), 2), ['F3', 'F4']);
});
test('F10 est libre, même si l’ancienne action « Lineup suivante » avait été réglée', () => {
  const keys = mergeKeys({ next: 'F11' });
  assert.ok(!('next' in keys));
  assert.equal(keyProblem('aim', 'F10', keys), '');
});

// Teste les règles des raccourcis, sans clavier ni Electron.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { SHORTCUTS, keyOf, keyLabel, keyProblem, mergeKeys } = createRequire(import.meta.url)('../src/keys.js');
const press = (key, code, mods = {}) => keyOf({ key, code, ...mods });

test('les raccourcis d’origine sont tous valides et différents', () => {
  const keys = mergeKeys();
  assert.equal(new Set(Object.values(keys)).size, SHORTCUTS.length);
  for (const s of SHORTCUTS) assert.equal(keyProblem(s.id, keys[s.id], keys), '');
});
test('les touches sont reconnues sur un clavier AZERTY', () => {
  assert.equal(press('&', 'Digit1'), '1'); assert.equal(press('a', 'KeyQ'), 'A'); assert.equal(press('1', 'Numpad1'), 'num1');
  assert.equal(press('d', 'KeyD', { altKey: true }), 'Alt+D'); assert.equal(press('F10', 'F10', { shiftKey: true }), 'Shift+F10');
  assert.equal(press('é', 'KeyX'), ''); assert.equal(press('Dead', 'BracketLeft'), ''); assert.equal(keyLabel('Shift+num1'), 'Maj + Num 1');
});
test('une touche seule est refusée en jeu, un doublon partout', () => {
  const keys = mergeKeys();
  assert.match(keyProblem('panel', 'E', keys), /bloquée/); assert.match(keyProblem('panel', 'Shift+5', keys), /bloquée/);
  assert.equal(keyProblem('panel', 'F5', keys), ''); assert.equal(keyProblem('view', 'V', keys), '');
  assert.match(keyProblem('panel', 'Alt+D', keys), /sert déjà/); assert.ok(keyProblem('overlay', '', keys)); assert.equal(keyProblem('page', '', keys), '');
});
test('des réglages abîmés ou en double ne bloquent pas l’application', () => {
  for (const bad of [null, 3, 'x', { overlay: 5 }, { overlay: '' }, { overlay: 'Alt+É' }]) assert.equal(mergeKeys(bad).overlay, 'Alt+D');
  const keys = mergeKeys({ view: 'F', panel: '' });
  assert.deepEqual([keys.view, keys.fav, keys.panel], ['F', '', '']);
});

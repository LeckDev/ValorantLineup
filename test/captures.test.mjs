// Teste les screens de la lineup en cours, sans Electron.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { addShot, aimsFull, shotUrls, withoutShots } = createRequire(import.meta.url)('../out-test/captures.js');

test('les screens se prennent dans n’importe quel ordre', () => {
  let c = addShot(undefined, 'aim', 'a1');
  c = addShot(c, 'result', 'r');
  c = addShot(c, 'pos', 'p');
  c = addShot(c, 'aim', 'a2');
  assert.deepEqual(c, { pos: 'p', aim: ['a1', 'a2'], result: 'r' });
  assert.deepEqual(addShot(c, 'pos', 'p2'), { pos: 'p2', aim: ['a1', 'a2'], result: 'r' });
});
test('on retire un type, une visée précise, toutes les visées ou tout', () => {
  const c = { pos: 'p', aim: ['a1', 'a2', 'a3'], result: 'r' };
  const drop = (what) => withoutShots(c, shotUrls(c, what));
  assert.deepEqual(drop('pos'), { pos: '', aim: ['a1', 'a2', 'a3'], result: 'r' });
  assert.deepEqual(drop('result'), { pos: 'p', aim: ['a1', 'a2', 'a3'], result: '' });
  assert.deepEqual(drop(1), { pos: 'p', aim: ['a1', '', 'a3'], result: 'r' });
  assert.deepEqual(drop('aims'), { pos: 'p', aim: [], result: 'r' });
  assert.equal(drop('all'), null);
  assert.deepEqual(shotUrls(c, 7), []);
});
test('une lineup enregistrée ne retire que ses propres screens', () => {
  const c = { pos: 'p', aim: ['a1', 'a2'], result: '' };
  assert.deepEqual(withoutShots(c, ['p', 'a1', '']), { pos: '', aim: ['', 'a2'], result: '' });
  assert.equal(withoutShots(c, ['p', 'a1', 'a2']), null);
});
test('deux visées au plus, chacune garde sa place', () => {
  let c = addShot(addShot(undefined, 'aim', 'a1'), 'aim', 'a2');
  assert.ok(aimsFull(c));
  assert.deepEqual(addShot(c, 'aim', 'a3').aim, ['a1', 'a2']);
  c = withoutShots(c, ['a1']);
  assert.deepEqual(c.aim, ['', 'a2']);
  assert.ok(!aimsFull(c));
  assert.deepEqual(addShot(c, 'aim', 'a3').aim, ['a3', 'a2']);
  assert.equal(withoutShots(c, ['a2']), null);
});

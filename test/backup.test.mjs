// Teste la sauvegarde et la restauration sur de petits dossiers temporaires, jamais sur les vraies lineups.
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const { saveTo, describe, open, bringMedia, KEEP } = createRequire(import.meta.url)('../out-test/backup.js');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sauvegardes-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
let dir,
  db,
  media,
  dest,
  n = 0;
beforeEach(() => {
  dir = path.join(root, String(n++));
  media = path.join(dir, 'media');
  dest = path.join(dir, 'copie');
  db = path.join(dir, 'lineups.json');
  fs.mkdirSync(media, { recursive: true });
});
const image = (name, bytes) => {
  const p = path.join(media, name);
  fs.writeFileSync(p, Buffer.from(bytes));
  return pathToFileURL(p).href;
};
const lineup = (id, more) => ({
  id,
  map: 'm',
  agent: 'a',
  side: 'attaque',
  ab: 'Ability1',
  start: [1, 2],
  end: [3, 4],
  images: [],
  ...more,
});
const write = (list) => fs.writeFileSync(db, JSON.stringify(list));

test('la liste et ses images reviennent sur un PC vide', async () => {
  write([
    lineup(1, {
      pos: image('é 1.png', [1, 2]),
      images: [{ url: image('b.png', [3]), dots: [{ x: 1 }] }],
      result: image('c.png', [4]),
      video: image('d.mp4', [5]),
    }),
  ]);
  await saveTo(dest, db, { media: true });
  assert.equal(fs.readdirSync(path.join(dest, 'media')).length, 4);
  fs.rmSync(media, { recursive: true });
  const elsewhere = path.join(dir, 'autre'),
    [v] = describe(dest);
  const {
    list: [l],
    missing,
  } = await bringMedia(dest, open(dest, v.name), elsewhere);
  assert.deepEqual(
    [l.pos, l.images[0].url, l.result, l.video].map((u) => {
      assert.ok(fileURLToPath(u).startsWith(elsewhere));
      return [...fs.readFileSync(fileURLToPath(u))];
    }),
    [[1, 2], [3], [4], [5]],
  );
  assert.equal(missing, 0);
  assert.deepEqual(l.images[0].dots, [{ x: 1 }]);
});
test('une liste inchangée, vide ou abîmée ne prend la place d’aucune version', async () => {
  write([lineup(1)]);
  await saveTo(dest, db);
  await saveTo(dest, db);
  assert.equal(describe(dest).length, 1);
  write([]);
  await saveTo(dest, db);
  fs.writeFileSync(db, '[{"id":');
  await assert.rejects(saveTo(dest, db));
  fs.writeFileSync(db, '{}');
  await assert.rejects(saveTo(dest, db));
  assert.deepEqual(
    describe(dest).map((v) => v.count),
    [1],
  );
});
test('une session complète sa version et seules les dernières sont gardées', async () => {
  write([lineup(1)]);
  await saveTo(dest, db);
  write([lineup(1), lineup(2)]);
  const name = await saveTo(dest, db);
  write([lineup(1), lineup(2), lineup(3)]);
  assert.equal(await saveTo(dest, db, { name }), name);
  assert.deepEqual(
    describe(dest).map((v) => v.count),
    [3, 1],
  );
  fs.writeFileSync(path.join(dest, 'listes', 'a-moi.json'), 'x');
  for (let i = 4; i < 18; i++) {
    write(Array.from({ length: i }, (_, j) => lineup(j + 1)));
    await saveTo(dest, db);
  }
  assert.deepEqual([describe(dest).length, describe(dest)[0].count], [KEEP, 17]);
  assert.ok(fs.existsSync(path.join(dest, 'listes', 'a-moi.json')));
});
test('une image perdue ou un nom de fichier étranger ne bloque rien d’autre', async () => {
  const lost = pathToFileURL(path.join(media, 'perdue.png')).href;
  write([lineup(1, { pos: lost })]);
  await saveTo(dest, db, { media: true });
  const { list, missing } = await bringMedia(dest, open(dest, describe(dest)[0].name), media);
  assert.deepEqual([list[0].pos, missing], [lost, 1]);
  assert.throws(() => open(dest, '../../lineups.json'), /introuvable/);
});

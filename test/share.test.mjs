// Teste l'export et l'import sur de petits fichiers temporaires, jamais sur les vraies lineups.
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const { exportTo, importFrom } = createRequire(import.meta.url)('../out-test/share.js');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lineups-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
let dir,
  file,
  media,
  n = 0;
beforeEach(() => {
  dir = path.join(root, String(n++));
  fs.mkdirSync(dir);
  file = path.join(dir, 'e.lineups');
  media = path.join(dir, 'media');
});
const image = (name, bytes) => {
  const p = path.join(dir, name);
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
  desc: 'é ' + id,
  ...more,
});
const bytes = (url) => [...fs.readFileSync(fileURLToPath(url))];
const files = () => (fs.existsSync(media) ? fs.readdirSync(media).length : 0);

test('un export réimporté rend les mêmes lineups et les mêmes images', async () => {
  const shared = image('a b é.png', [1, 2, 3]);
  const list = [
    lineup(1, {
      pos: shared,
      result: image('r.png', [9]),
      images: [{ url: image('v.png', [4, 5]), dots: [{ x: 1 }] }],
      fav: true,
    }),
    lineup(2, { pos: shared, video: image('f.mp4', [6]) }),
    lineup(3),
  ];
  assert.equal((await exportTo(file, list)).count, 3);
  const { added, skipped } = await importFrom(file, media, []);
  assert.equal(skipped, 0);
  assert.equal(files(), 4);
  assert.deepEqual(bytes(added[0].result), [9]);
  assert.ok(!('result' in added[1]));
  assert.deepEqual(
    [bytes(added[0].pos), bytes(added[0].images[0].url), bytes(added[1].video)],
    [[1, 2, 3], [4, 5], [6]],
  );
  const strip = (l) => ({
    ...l,
    pos: !!l.pos,
    result: !!l.result,
    video: !!l.video,
    images: l.images.map((i) => i.dots),
  });
  assert.deepEqual(added.map(strip), list.map(strip));
});
test('les lineups déjà présentes sont ignorées et leurs images non recopiées', async () => {
  await exportTo(file, [lineup(1, { pos: image('a.png', [1]) }), lineup(2, { pos: image('b.png', [2]) })]);
  const r = await importFrom(file, media, [1]);
  assert.deepEqual([r.added.map((l) => l.id), r.skipped, files()], [[2], 1, 1]);
});
test('les exports de la première version restent lisibles', async () => {
  fs.writeFileSync(
    file,
    JSON.stringify([lineup(1, { pos: { ext: '.png', b64: Buffer.from([7, 8]).toString('base64') } })]),
  );
  assert.deepEqual(bytes((await importFrom(file, media, [])).added[0].pos), [7, 8]);
});
test('un fichier incomplet, étranger ou dangereux est refusé sans rien laisser', async () => {
  await exportTo(file, [lineup(1, { pos: image('a.png', [1, 2, 3]) })]);
  fs.truncateSync(file, fs.statSync(file).size - 1);
  await assert.rejects(importFrom(file, media, []), /incomplet/);
  for (const content of [
    'bonjour',
    '{}',
    '[{"id":1}]',
    JSON.stringify([lineup(1, { pos: { ext: '.exe', b64: '' } })]),
  ]) {
    fs.writeFileSync(file, content);
    await assert.rejects(importFrom(file, media, []));
  }
  assert.equal(files(), 0);
});
test('une image absente du disque n’empêche pas l’export', async () => {
  const gone = pathToFileURL(path.join(dir, 'absente.png')).href;
  assert.equal((await exportTo(file, [lineup(1, { pos: gone, images: [{ url: gone, dots: [] }] })])).missing, 2);
  const { added } = await importFrom(file, media, []);
  assert.deepEqual([added[0].pos, added[0].images], ['', []]);
});
test('un export raté garde l’ancienne sauvegarde', async () => {
  fs.writeFileSync(file, 'ancienne');
  fs.mkdirSync(path.join(dir, 'dossier.png'));
  await assert.rejects(exportTo(file, [lineup(1, { pos: pathToFileURL(path.join(dir, 'dossier.png')).href })]));
  assert.equal(fs.readFileSync(file, 'utf8'), 'ancienne');
  assert.ok(!fs.existsSync(file + '.partiel'));
});
test('l’export et l’import annoncent leur avancement jusqu’au bout', async () => {
  const list = [lineup(1, { pos: image('a.png', Array(300000).fill(1)) }), lineup(2, { pos: image('b.png', [1, 2]) })];
  const watch = () => {
    const seen = [];
    return [seen, (done, total) => seen.push([done, total])];
  };
  for (const run of [(cb) => exportTo(file, list, cb), (cb) => importFrom(file, media, [], cb)]) {
    const [seen, cb] = watch();
    await run(cb);
    assert.ok(seen.length > 1);
    assert.deepEqual(seen.at(-1), [300002, 300002]);
    assert.ok(seen.every(([d, t], i) => t === 300002 && (!i || d > seen[i - 1][0])));
  }
});

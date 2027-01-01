// Vérifie que chaque texte de l'interface a sa traduction.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url),
  { EN, tr } = require('../out-test/i18n.js'),
  { SHORTCUTS } = require('../out-test/keys.js');
const src = (f) => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const same = new Set(['✕', '—', '⚙', '♥', '⇄', 'Lineups', 'Français', 'English', 'Image', 'Options']);

test('chaque texte français a une traduction anglaise', () => {
  const texts = SHORTCUTS.flatMap((s) => [s.label, s.group]);
  const code = fs
    .readdirSync(new URL('../src/', import.meta.url), { recursive: true })
    .filter((f) => f.endsWith('.ts') && !/i18n|callouts/.test(f))
    .map((f) => f.replaceAll('\\', '/'));
  for (const f of code)
    for (const m of src(f).matchAll(/\btr\(([^;]*?)\)/g))
      for (const s of m[1].matchAll(/'([^'\n]*[a-zà-ÿ][^'\n]*)'/gi))
        if (s[1] !== 'défense' && /^\p{Lu}|[ à-ÿ’]/u.test(s[1])) texts.push(s[1]);
  for (const f of code.filter((f) => f.startsWith('main/')))
    for (const m of src(f).matchAll(/new Error\('([^']+)'\)/g)) texts.push(m[1]);
  const html = src('ui/index.html').replace(/<script[^]*?<\/script>|<title>[^<]*/g, '');
  for (const m of html.matchAll(/>([^<>]+)</g)) if (m[1].trim()) texts.push(m[1].trim());
  for (const m of html.matchAll(/(?:title|placeholder|aria-label)="([^"]+)"/g)) texts.push(m[1]);
  assert.ok(texts.length > 120, String(texts.length));
  assert.deepEqual(
    [...new Set(texts)].filter((s) => !(s in EN) && !same.has(s)),
    [],
  );
});
test('chaque traduction garde les mêmes emplacements', () => {
  const slots = (s) => [...new Set(s.match(/\{\w+\}/g))].filter((x) => !/^\{s2?\}$/.test(x)).sort();
  for (const [fr, en] of Object.entries(EN)) assert.deepEqual(slots(en), slots(fr), fr);
  assert.equal(tr('Confirmer : supprimer {n} screen(s)', { n: 2 }), 'Confirmer : supprimer 2 screen(s)');
  assert.equal(tr('Attaque', {}, 'en'), 'Attack');
});

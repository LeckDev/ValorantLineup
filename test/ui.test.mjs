// Teste l'interface dans un navigateur, avec une fausse API et de fausses lineups.
// Utilise Edge sous Windows et Chrome ailleurs : aucun navigateur à télécharger.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';

const page0 = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/index.html')).href;
const svg = body => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='1024'>${body}</svg>`);
const pic = svg(`<path d='M200 200H500V100H700V300H850V800H600V950H400V750H150V450H200Z' fill='#777'/>`);
const dot = svg(`<circle cx='512' cy='512' r='400' fill='white'/>`);
const ab = (slot, displayName) => ({ slot, displayName, displayIcon: dot });
const maps = [{ uuid: 'm', displayName: 'Bind', displayIcon: pic, listViewIcon: pic, splash: pic, tacticalDescription: 'x', callouts: [], xMultiplier: 1, yMultiplier: 1, xScalarToAdd: 0, yScalarToAdd: 0 }];
const agents = [
  { uuid: 'b', displayName: 'Brimstone', displayIcon: dot, abilities: [ab('Ability1', 'Incendiaire')] },
  { uuid: 'a', displayName: 'Sova', displayIcon: dot, abilities: [ab('Ability1', 'Électroflèche'), ab('Ability2', 'Flèche de reconnaissance')] }];
const lineup = (id, slot, start, end, more) => ({ id, map: 'm', agent: 'a', side: 'attaque', ab: slot, start, end, images: [], desc: 'lineup ' + id, ...more });
const lineups = [
  lineup(1, 'Ability2', [300, 700], [650, 300], { via: [[500, 600]] }), lineup(2, 'Ability2', [450, 850], [650, 300]),
  lineup(3, 'Ability2', [780, 700], [650, 300]), lineup(4, 'Ability1', [303, 704], [420, 400], { shots: 2 }),
  lineup(5, 'Ability1', [550, 780], [300, 500]), lineup(6, 'Ability2', [250, 300], [750, 450])];

let browser, page, errors;
before(async () => { browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : 'chrome' }); });
after(() => browser?.close());
beforeEach(async () => {
  await page?.context().close();
  page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage();
  errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://**', r => r.abort());
  await page.addInitScript(({ maps, agents, lineups }) => {
    window.api = { load: async () => lineups, save: async d => { window.saved = structuredClone(d); }, captures: async () => [], consume: async () => {},
      onCaptures() {}, setCreation() {}, onHide: f => { window.hideOverlay = f; }, onUpdate: f => { window.updateReady = f; }, installUpdate: () => { window.installed = true; } };
    window.fetch = async u => ({ json: async () => ({ data: u.includes('maps') ? maps : agents }) });
    if (!localStorage.getItem('prefs')) localStorage.setItem('prefs', JSON.stringify({ map: 'm', agent: { m: 'a' }, abs: {} }));
  }, { maps, agents, lineups });
  await page.goto(page0);
  await page.waitForSelector('#map .mk');
});
const at = (x, y) => page.evaluate(([x, y]) => { const p = new DOMPoint(x, y).matrixTransform(document.querySelector('#map .world').getScreenCTM()); return [p.x, p.y]; }, [x, y]);
const hover = async (x, y) => page.mouse.move(...await at(x, y));
const click = async (x, y) => page.mouse.click(...await at(x, y));
const count = sel => page.locator(sel).count();
const visible = sel => page.locator(sel).isVisible();

test('survoler une arrivée montre ses départs, en sortir les cache', async () => {
  await hover(650, 300); assert.equal(await count('#map polyline'), 3);
  await hover(100, 100); assert.equal(await count('#map polyline'), 0);
});
test('une arrivée cliquée reste verrouillée au survol des autres', async () => {
  await click(650, 300); await hover(420, 400); await hover(300, 500);
  assert.equal(await count('#map polyline'), 3);
  assert.equal(await count('#map .mk.dim'), 3);
  await click(450, 850); assert.equal(await page.innerText('#desc'), 'lineup 2');
  await page.click('#back'); assert.equal(await count('#map polyline'), 3);
  await page.keyboard.press('Escape'); assert.equal(await count('#map polyline'), 0);
});
test('Échap ramène d’une lineup à l’accueil, puis libère l’arrivée verrouillée', async () => {
  await click(650, 300); await click(450, 850); assert.ok(await visible('#detail'));
  await page.keyboard.press('Escape'); assert.ok(await visible('#home')); assert.ok(!await visible('#detail'));
  assert.equal(await count('#map polyline'), 3);
  await page.keyboard.press('Escape'); assert.equal(await count('#map polyline'), 0);
});
test('Échap dans le formulaire revient à la lineup sans enregistrer', async () => {
  await click(420, 400); await page.click('#edit'); await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#dlg').open && !draft);
  assert.ok(await visible('#detail')); assert.equal(await page.evaluate(() => window.saved), undefined);
  await page.keyboard.press('Escape'); assert.ok(await visible('#home')); assert.deepEqual(errors, []);
});
test('une arrivée avec une seule lineup ouvre le tuto', async () => {
  await click(420, 400); assert.ok(await visible('#detail'));
});
test('la vue Départs regroupe les départs proches et est mémorisée', async () => {
  await page.click('[data-view=start]'); await page.mouse.move(700, 20);
  assert.equal(await count('#map .mk'), 5);
  await click(300, 700); assert.equal(await count('#map polyline'), 2);
  await click(420, 400); assert.equal(await page.innerText('#desc'), 'lineup 4');
  await page.reload(); await page.waitForSelector('#map .mk');
  assert.match(await page.getAttribute('[data-view=start]', 'class'), /on/);
});
test('le tri rapide passe toutes les lineups puis alimente les filtres', async () => {
  await page.click('#sort');
  for (let i = 0; i < 6; i++) { const t = await page.innerText('#desc'); await page.click('#goalPick button >> nth=0'); if (i < 5) await page.waitForFunction(t => document.querySelector('#desc').innerText !== t, t); }
  await page.waitForSelector('#home:not([hidden])');
  assert.ok(!await visible('#sort'));
  assert.ok((await page.evaluate(() => saved)).every(l => ['Info', 'Anti-trap'].includes(l.goal)));
  await page.click('#goalBar button:has-text("Info")'); assert.equal(await page.evaluate(() => list().length), 4);
  await page.evaluate(() => hideOverlay()); assert.equal(await page.evaluate(() => list().length), 6);
});
test('créer une lineup enregistre sort, intention et description', async () => {
  await page.click('#add'); await click(350, 500); await click(600, 600);
  await page.click('#abPick button:has-text("Électroflèche")');
  await page.click('#goalForm button:has-text("Damage")');
  await page.locator('#tech .tabs').first().getByText('2', { exact: true }).click();
  await page.click('[value=ok]');
  await page.waitForFunction(() => window.saved);
  const l = (await page.evaluate(() => saved)).at(-1);
  assert.deepEqual([l.ab, l.goal, l.desc, l.side], ['Ability1', 'Anti-rush', '2 charges', 'attaque']);
});
test('les agents sans intention n’affichent aucun filtre', async () => {
  await page.click('#agCard button'); await page.click('#grid button:has-text("Brimstone")');
  assert.equal(await count('#goalBar button'), 0); assert.ok(!await visible('#sort'));
});
test('le bouton de mise à jour apparaît quand une version est prête', async () => {
  assert.ok(!await visible('#update'));
  await page.evaluate(() => updateReady('9.9.9')); await page.click('#update');
  assert.ok(await page.evaluate(() => installed)); assert.deepEqual(errors, []);
});
test('exporter et importer affichent leur résultat ou leur erreur', async () => {
  const says = async (sel, fn) => { await page.evaluate(fn); const d = page.waitForEvent('dialog'); page.click(sel); const m = await d; const t = m.message(); await m.accept(); await page.waitForFunction(() => !document.querySelector('#exp').disabled); return t; };
  assert.equal(await says('#exp', () => { api.exportAll = async d => ({ count: d.length, size: 5e6, missing: 0 }); }), 'Export terminé : 6 lineups (5 Mo).');
  assert.equal(await says('#exp', () => { api.exportAll = async () => { throw new Error("Error invoking remote method 'export': Error: disque plein"); }; }), 'Export impossible : disque plein');
  assert.equal(await says('#imp', () => { api.importAll = async () => { throw new Error('fichier incomplet'); }; }), 'Import impossible : fichier incomplet');
  assert.equal(await page.evaluate(() => data.length), 6);
  assert.equal(await says('#imp', () => { api.importAll = async () => ({ all: [...data, { ...data[0], id: 99 }], added: 1, skipped: 6 }); }), 'Import terminé : 1 lineup ajoutée, 6 déjà présentes.');
  assert.equal(await page.evaluate(() => data.length), 7);
  assert.equal(await page.innerText('#exp'), 'Exporter'); assert.deepEqual(errors, []);
});

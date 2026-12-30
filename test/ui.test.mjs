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
    window.api = { panel: async l => { window.sent = l; return !!window.inGame; }, keys: async () => mergeKeys(), recording: on => { window.rec = on; },
      setKey: async (id, key) => { const error = keyProblem(id, key, keys) || gameProblem(id, { ...keys, [id]: key }); return { keys: error ? keys : { ...keys, [id]: key }, error }; }, resetKeys: async () => mergeKeys(), load: async () => lineups, save: async d => { window.saved = structuredClone(d); }, captures: async () => [], consume: async () => {},
      onCaptures() {}, setCreation() {}, onMap: f => { window.askMap = f; }, mapView: v => { window.view = v; }, onHide: f => { window.hideOverlay = f; }, onUpdate: f => { window.updateReady = f; }, installUpdate: () => { window.installed = true; } };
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
  await page.click('#opts');
  const says = async (sel, fn) => { await page.evaluate(fn); const d = page.waitForEvent('dialog'); page.click(sel); const m = await d; const t = m.message(); await m.accept(); await page.waitForFunction(() => !document.querySelector('#exp').disabled); return t; };
  assert.equal(await says('#exp', () => { api.exportAll = async d => ({ count: d.length, size: 5e6, missing: 0 }); }), 'Export terminé : 6 lineups (5 Mo).');
  assert.equal(await says('#exp', () => { api.exportAll = async () => { throw new Error("Error invoking remote method 'export': Error: disque plein"); }; }), 'Export impossible : disque plein');
  assert.equal(await says('#imp', () => { api.importAll = async () => { throw new Error('fichier incomplet'); }; }), 'Import impossible : fichier incomplet');
  assert.equal(await page.evaluate(() => data.length), 6);
  assert.equal(await says('#imp', () => { api.importAll = async () => ({ all: [...data, { ...data[0], id: 99 }], added: 1, skipped: 6 }); }), 'Import terminé : 1 lineup ajoutée, 6 déjà présentes.');
  assert.equal(await page.evaluate(() => data.length), 7); assert.ok(!await visible('#options'));
  assert.equal(await page.innerText('#exp'), 'Exporter'); assert.deepEqual(errors, []);
});
test('en jeu, la lineup part dans le panneau compact et la map reste prête', async () => {
  await page.evaluate(() => { window.inGame = true; });
  await click(650, 300); await click(450, 850); await page.waitForFunction(() => window.sent);
  assert.deepEqual(await page.evaluate(() => JSON.parse(JSON.stringify(sent))), { images: [], desc: 'lineup 2', title: 'Flèche de reconnaissance', pageKey: 'F' });
  assert.ok(await visible('#home')); assert.equal(await count('#map polyline'), 0);
  await page.evaluate(() => { sent = null; }); await page.click('#add');
  await click(420, 400); assert.ok(await visible('#detail')); assert.equal(await page.evaluate(() => sent), null);
});
const openPanel = async l => {
  await page.setViewportSize({ width: 499, height: 778 });
  await page.addInitScript(() => { window.api = { onPanel: f => { window.show = f; }, onPage: f => { window.flip = f; }, panelReady: () => { window.ready = true; } }; });
  await page.goto(page0.replace('index.html', 'panel.html'));
  await page.evaluate(l => show(l), l); assert.ok(await page.evaluate(() => ready));
};
// Chaque repère doit être visible en entier dans son zoom
const marksInside = () => page.evaluate(() => [...document.querySelectorAll('.zoom')].every(z => { const o = z.getBoundingClientRect();
  return [...z.querySelectorAll('i')].every(i => { const r = i.getBoundingClientRect(); return r.left >= o.left - 2 && r.right <= o.right + 2 && r.top >= o.top - 2 && r.bottom <= o.bottom + 2; }); }));
test('le panneau montre les deux tirs ensemble, chacun avec sa consigne', async () => {
  const url = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='1920' height='1080'><path d='M0 0H1920V1080H0Z' fill='#456'/></svg>");
  await openPanel({ title: 'Électroflèche', desc: '1 : 2 charges\n2 : 1 charge\nVite', images: [{ url, dots: [{ x: 39, y: 95, r: 3 }] }, { url, dots: [{ x: 50, y: 50, r: 2 }, { t: 'v', x: 50, y: 34, len: 9 }] }] });
  assert.deepEqual(await page.locator('#panel p').allInnerTexts(), ['1 · 2 charges', '2 · 1 charge']);
  assert.match(await page.innerText('footer'), /Vite/); assert.equal(await count('.full'), 2); assert.ok(await marksInside());
  assert.ok(await page.evaluate(() => document.querySelector('#panel').getBoundingClientRect().bottom <= innerHeight)); assert.deepEqual(errors, []);
});
test('deux tirs sur le même repère : les deux consignes restent ensemble sous le seul screen', async () => {
  const url = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='1920' height='1080'><path d='M0 0H1920V1080H0Z' fill='#456'/></svg>"), img = { url, dots: [{ x: 50, y: 50, r: 2 }] };
  await openPanel({ title: 'Électroflèche', desc: '1 : 1 charge\n2 : 1 charge\nVite', images: [img] });
  assert.deepEqual(await page.locator('#panel p').allInnerTexts(), ['1 · 1 charge', '2 · 1 charge']); assert.match(await page.innerText('footer'), /^Vite/);
  assert.ok(await page.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(); return b('p + p').bottom <= b('.fulls').top + 1 && b('#panel').bottom <= innerHeight; }));
  await page.evaluate(img => show({ title: 'x', desc: '1 : a\n2 : b\n3 : c', images: [img, img] }), img);
  assert.deepEqual(await page.locator('#panel p').allInnerTexts(), ['1 · a', '2 · b', '3 · c']);
  await page.evaluate(img => show({ title: 'x', desc: '1 : a\n2 : b', images: [] }), img); assert.match(await page.innerText('footer'), /1 · a\s+2 · b/); assert.deepEqual(errors, []);
});
test('le panneau reste lisible sans image ou avec une image introuvable', async () => {
  await openPanel({ title: 'x', desc: '3 charges', images: [] }); assert.match(await page.innerText('#panel'), /3 charges/);
  await page.evaluate(() => show({ title: 'x', desc: '1 charge', images: [{ url: 'file:///absente.png', dots: [] }] }));
  assert.match(await page.innerText('#panel'), /1 charge/); assert.deepEqual(errors, []);
});
test('la vignette de la map suit les filtres, que l’overlay garde ensuite', async () => {
  const ask = id => page.evaluate(id => { askMap(id); return view; }, id), marks = v => v.svg.match(/class="m mk"/g).length;
  await click(420, 400); await page.waitForSelector('#detail:not([hidden])');
  let v = await ask(); assert.ok(await visible('#home')); // une lineup restée ouverte laisse place à la map
  assert.equal(v.name, 'Bind'); assert.deepEqual(v.modes.map(m => m.key + ' ' + m.label), ['A Arrivées', 'E Attaque', 'F Favoris']); assert.match(v.help, /^Alt \+ D : choisir/);
  const all = marks(v); await page.evaluate(() => { data.forEach(l => { if (l.id < 3) l.goal = 'Info'; }); });
  await ask(); v = await ask('goal:Info'); assert.ok(marks(v) < all); assert.ok(v.goals.find(g => g.label === 'Info 2').on);
  v = await ask('view'); assert.equal(v.modes[0].label, 'Départs'); assert.equal(marks(v), 2);
  assert.ok(await page.evaluate(() => document.querySelector('[data-goal=Info]').classList.contains('on') && document.querySelector('[data-view=start]').classList.contains('on')));
  v = await ask('side'); assert.ok(v.empty);
  await page.setViewportSize({ width: 653, height: 842 });
  await page.addInitScript(() => { window.api = { onMapView: f => { window.show = f; }, mapReady: () => { window.ready = true; } }; });
  await page.goto(page0.replace('index.html', 'map.html')); await page.evaluate(v => show(v), v);
  assert.ok(await page.evaluate(() => ready && document.querySelector('#box').getBoundingClientRect().bottom <= innerHeight)); assert.match(await page.innerText('#box'), /Aucune lineup/); assert.deepEqual(errors, []);
});
test('dans les options, Alt seul est accepté pour la vignette de la map seulement', async () => {
  const label = id => page.innerText(`button[data-key=${id}]`), wait = v => page.waitForFunction(v => keys.map === v && !recording, v);
  await page.click('#opts'); assert.equal(await label('map'), 'Alt');
  await page.click('button[data-key=map]'); await page.keyboard.press('Alt+C'); await wait('Alt+C'); assert.equal(await label('map'), 'Alt + C');
  await page.click('button[data-key=map]'); await page.keyboard.press('Alt'); await wait('Alt'); assert.equal(await label('map'), 'Alt');
  await page.click('button[data-key=panel]'); await page.keyboard.press('Alt'); assert.equal(await label('panel'), 'Appuie…'); await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => keys.panel), 'Alt+S'); assert.deepEqual(errors, []);
});
test('un filtre en jeu ne fait pas perdre une lineup en cours d’édition', async () => {
  await click(420, 400); await page.click('#edit'); await page.fill('#fDesc', 'en cours');
  await page.evaluate(() => { askMap(); askMap('view'); });
  assert.ok(await visible('#dlg')); assert.equal(await page.inputValue('#fDesc'), 'en cours'); assert.deepEqual(errors, []);
});
test('la vignette des screens en attente suit les captures et les annulations', async () => {
  await page.setViewportSize({ width: 576, height: 86 });
  await page.addInitScript(() => { window.api = { onQueue: f => { window.queue = f; } }; });
  await page.goto(page0.replace('index.html', 'queue.html'));
  const see = (q, keys = {}) => page.evaluate(([q, own]) => { queue(q, { ...mergeKeys(), ...own }); return [...document.querySelector('#queue').children].map(e => [...e.childNodes].map(n => n.textContent).join(' ')); }, [q, keys]);
  assert.deepEqual(await see([]), []); assert.ok(!await visible('#queue'));
  assert.deepEqual(await see([{ pos: 'a', aim: [] }]), ['F7 Position']);
  assert.deepEqual(await see([{ pos: 'a', aim: ['b'] }]), ['F7 Position', 'F8 Visée']);
  const full = { pos: 'a', aim: ['b', 'c'], result: 'd' };
  assert.deepEqual(await see([{ ...full, done: true }, { ...full, done: true }, full]), ['F7 Position', 'F8 Visée ×2', 'F9 Résultat', '+ 2 lineups en attente']);
  assert.ok(await page.evaluate(() => { const r = document.querySelector('#queue').getBoundingClientRect(); return r.right <= innerWidth && r.top >= 0; }));
  assert.deepEqual(await see([{ ...full, done: true }]), ['1 lineup en attente']);
  assert.deepEqual(await see([{ pos: '', aim: ['b'] }], { aim: 'Alt+V' }), ['Alt + V Visée']);
  assert.deepEqual(await see([{ pos: 'a', aim: [] }], { pos: '' }), ['Position']); assert.deepEqual(errors, []);
});
test('la vignette montre d’abord la position et le résultat, puis la visée', async () => {
  const url = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='1920' height='1080'><path d='M0 0H1920V1080H0Z' fill='#456'/></svg>");
  const l = { title: 'x', desc: '3 charges', images: [{ url, dots: [] }], pos: url, result: url, pageKey: 'Alt + F' };
  await openPanel(l);
  assert.match(await page.innerText('#panel'), /Position[^]*Résultat[^]*Alt \+ F : visée/); assert.ok(!await visible('.zoom'));
  assert.ok(await page.evaluate(() => document.querySelector('#panel').getBoundingClientRect().bottom <= innerHeight));
  await page.evaluate(() => flip()); assert.ok(await visible('.zoom')); assert.match(await page.innerText('#panel'), /3 charges[^]*Alt \+ F : position/);
  await page.evaluate(() => flip()); assert.ok(!await visible('.zoom'));
  await page.evaluate(l => show({ ...l, result: undefined }), l); assert.doesNotMatch(await page.innerText('#panel'), /Résultat/);
  await page.evaluate(l => show({ ...l, pos: '', result: undefined }), l); assert.ok(await visible('.zoom'));
  await page.evaluate(() => flip()); assert.ok(await visible('.zoom'));
});
test('les raccourcis de la map changent vue, côté, favoris et intention', async () => {
  const on = sel => page.locator(sel).evaluate(b => b.classList.contains('on'));
  await page.keyboard.press('a'); assert.ok(await on('[data-view=start]')); await page.keyboard.press('a'); assert.ok(await on('[data-view=end]'));
  await page.keyboard.press('e'); assert.ok(await on('[data-side=défense]')); await page.keyboard.press('e');
  await page.keyboard.press('f'); assert.ok(await on('#fav')); await page.keyboard.press('f');
  await page.evaluate(() => { data[0].goal = 'Info'; render(); });
  await page.keyboard.press('Digit4'); assert.equal(await page.evaluate(() => list().length), 1);
  await page.keyboard.press('Digit4'); assert.equal(await page.evaluate(() => list().length), 6);
  await page.keyboard.press('Digit5'); assert.equal(await page.evaluate(() => list().length), 6);
  assert.match(await page.innerText('#goalBar [data-goal=Info]'), /4$/);
  // Aucun effet dans une lineup ni pendant une saisie
  await click(420, 400); await page.keyboard.press('a'); await page.click('#edit'); await page.fill('#fDesc', ''); await page.type('#fDesc', 'aef4');
  assert.equal(await page.inputValue('#fDesc'), 'aef4'); assert.equal(await page.evaluate(() => S.view + S.side + S.fav), 'endattaquefalse'); assert.deepEqual(errors, []);
});
test('les options changent un raccourci, refusent les conflits et se réinitialisent', async () => {
  const key = id => page.innerText(`[data-key="${id}"]`);
  await page.click('#opts'); await page.click('[data-key=view]'); assert.equal(await page.evaluate(() => rec), true);
  await page.keyboard.press('e'); await page.waitForFunction(() => document.querySelector('#keyError').textContent);
  assert.match(await page.innerText('#keyError'), /Attaque/);
  await page.keyboard.press('v'); await page.waitForFunction(() => !recording); assert.equal(await key('view'), 'V'); assert.equal(await page.evaluate(() => rec), false);
  await page.click('[data-key=page]'); await page.keyboard.press('Alt+g'); await page.waitForFunction(() => !recording); assert.equal(await key('page'), 'Alt + G');
  await page.click('[data-key=fav]'); await page.keyboard.press('Backspace'); await page.waitForFunction(() => !recording); assert.equal(await key('fav'), 'Aucun');
  await page.click('[data-key=side]'); await page.keyboard.press('Escape'); assert.ok(await visible('#options')); assert.equal(await key('side'), 'E');
  await page.keyboard.press('Escape'); assert.ok(!await visible('#options'));
  await page.keyboard.press('v'); assert.equal(await page.evaluate(() => S.view), 'start');
  await page.click('#opts'); await page.click('#keyReset'); await page.waitForFunction(() => keys.view === 'A'); assert.deepEqual(errors, []);
});
test('le screen du résultat s’ajoute dans l’éditeur et s’affiche dans la lineup', async () => {
  await click(420, 400); await page.click('#edit'); await page.click('[data-dest=result]'); assert.match(await page.innerText('#editor'), /résultat/);
  await page.evaluate(() => addImage('data:image/svg+xml,r')); await page.click('[value=ok]'); await page.waitForFunction(() => window.saved);
  const l = await page.evaluate(() => saved.find(l => l.id === 4)); assert.equal(l.result, 'data:image/svg+xml,r'); assert.deepEqual(l.images, []);
  assert.ok(await page.evaluate(() => saved.filter(l => l.id !== 4).every(l => !('result' in l)))); assert.equal(await count('#posBox img'), 1);
});
test('les noms de zones de la communauté remplacent ceux de l’API, et Summit garde les attaquants en bas', async () => {
  const seen = await page.evaluate(() => {
    const c = (superRegionName, regionName, x, y) => ({ regionName, superRegionName, location: { x: y / 1024, y: x / 1024 } }), m = map();
    m.callouts = [c('Attacker Side', 'Spawn', 41, 918), c('Defender Side', 'Spawn', 523, 75), c('B', 'Lobby', 296, 609), c('B', 'Nouvelle', 300, 300)];
    CALLOUTS.m = CALLOUTS['756da597-416b-c0f2-f47b-afbdf28670bc'];
    return ['attaque', 'défense'].map(side => { S.side = side; base($('#map')); const t = [...document.querySelectorAll('#map text')], [a, d] = t.map(t => t.getBoundingClientRect()); return [a.y > d.y, ...t.map(t => t.textContent)]; });
  });
  const names = ['T Spawn', 'CT Spawn', 'B Lobby', 'B Nouvelle']; // une zone inconnue garde le nom de l'API
  assert.deepEqual(seen, [[true, ...names], [false, ...names]]); assert.deepEqual(errors, []);
});
test('chaque map a des zones placées dans la map, avec deux spawns et sans nom en double', async () => {
  const all = await page.evaluate(() => Object.values(CALLOUTS).map(z => Object.entries(z)));
  assert.equal(all.length, 13);
  for (const zones of all) {
    const shown = zones.filter(([, v]) => v).map(([, v]) => v);
    assert.equal(new Set(shown.map(v => v[0])).size, shown.length); assert.ok(shown.every(([n, x, y]) => n && x > 0 && x < 1024 && y > 0 && y < 1024));
    assert.deepEqual(zones.filter(([k]) => k.endsWith('/Spawn')).map(([, v]) => v[0]).sort(), ['CT Spawn', 'T Spawn']);
  }
});

// Teste l'interface dans un navigateur, avec une fausse API et de fausses lineups.
// Utilise Edge sous Windows et Chrome ailleurs : aucun navigateur à télécharger.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { chromium } from 'playwright';

const page0 = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '../out-test/index.html')).href;
const svg = (body) =>
  'data:image/svg+xml,' +
  encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='1024'>${body}</svg>`);
const pic = svg(`<path d='M200 200H500V100H700V300H850V800H600V950H400V750H150V450H200Z' fill='#777'/>`);
const dot = svg(`<circle cx='512' cy='512' r='400' fill='white'/>`);
const ab = (slot, displayName) => ({ slot, displayName, displayIcon: dot });
const maps = [
  {
    uuid: 'm',
    displayName: 'Bind',
    displayIcon: pic,
    listViewIcon: pic,
    splash: pic,
    tacticalDescription: 'x',
    callouts: [],
    xMultiplier: 1,
    yMultiplier: 1,
    xScalarToAdd: 0,
    yScalarToAdd: 0,
  },
];
const SOVA = '320b2a48-4d9b-a075-30f1-1f93a9b638fa';
const agents = [
  { uuid: 'b', displayName: 'Brimstone', displayIcon: dot, abilities: [ab('Ability1', 'Incendiaire')] },
  {
    uuid: SOVA,
    displayName: 'Sova',
    displayIcon: dot,
    abilities: [ab('Ability1', 'Électroflèche'), ab('Ability2', 'Flèche de reconnaissance')],
  },
];
const lineup = (id, slot, start, end, more) => ({
  id,
  map: 'm',
  agent: SOVA,
  side: 'attaque',
  ab: slot,
  start,
  end,
  images: [],
  desc: 'lineup ' + id,
  ...more,
});
const lineups = [
  lineup(1, 'Ability2', [300, 700], [650, 300], { via: [[500, 600]] }),
  lineup(2, 'Ability2', [450, 850], [650, 300]),
  lineup(3, 'Ability2', [780, 700], [650, 300]),
  lineup(4, 'Ability1', [303, 704], [420, 400], { shots: 2 }),
  lineup(5, 'Ability1', [550, 780], [300, 500]),
  lineup(6, 'Ability2', [250, 300], [750, 450]),
];

let browser, page, errors;
before(async () => {
  browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : 'chrome' });
});
after(() => browser?.close());
beforeEach(async () => {
  await page?.context().close();
  page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage();
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => {
    errors.push('fenêtre Windows : ' + d.message());
    d.accept();
  }); // l'app a sa propre popup
  await page.route('https://**', (r) => r.abort());
  await page.addInitScript(
    ({ maps, agents, lineups, SOVA }) => {
      window.api = {
        panel: async (l) => {
          window.sent = l;
          return !!window.inGame;
        },
        keys: async () => mergeKeys(),
        recording: (on) => {
          window.rec = on;
        },
        setKey: async (id, key) => {
          const error = keyProblem(id, key, keys) || gameProblem(id, { ...keys, [id]: key });
          return { keys: error ? keys : { ...keys, [id]: key }, error };
        },
        resetKeys: async () => mergeKeys(),
        settings: async () => JSON.parse(localStorage.getItem('settings') || '{}'),
        setSettings: async (s) => {
          window.settings = { ...window.settings, ...s };
          localStorage.setItem('settings', JSON.stringify(window.settings));
        },
        backup: async () => ({ dir: '', error: '', list: [] }),
        load: async () => lineups,
        save: async (d) => {
          window.saved = structuredClone(d);
        },
        captures: async () => undefined,
        consume: async () => {},
        onCaptures() {},
        setCreation() {},
        onMap: (f) => {
          window.askMap = f;
        },
        mapView: (v) => {
          window.view = v;
        },
        onHide: (f) => {
          window.hideOverlay = f;
        },
        onUpdate: (f) => {
          window.updateReady = f;
        },
        onProgress: (f) => {
          const before = window.progress; // plusieurs modules l'écoutent
          window.progress = (...a) => {
            before?.(...a);
            f(...a);
          };
        },
        downloadUpdate: () =>
          new Promise((ok, ko) => {
            window.downloaded = ok;
            window.failed = ko;
          }),
        installUpdate: () => {
          window.installed = true;
        },
      };
      window.fetch = async (u) => ({ json: async () => ({ data: u.includes('maps') ? maps : agents }) });
      if (!localStorage.getItem('prefs'))
        localStorage.setItem('prefs', JSON.stringify({ map: 'm', agent: { m: SOVA }, abs: {} }));
    },
    { maps, agents, lineups, SOVA },
  );
  await page.goto(page0);
  await page.waitForSelector('#map .mk');
});
const at = (x, y) =>
  page.evaluate(
    ([x, y]) => {
      const p = new DOMPoint(x, y).matrixTransform(document.querySelector('#map .world').getScreenCTM());
      return [p.x, p.y];
    },
    [x, y],
  );
const hover = async (x, y) => page.mouse.move(...(await at(x, y)));
const click = async (x, y) => page.mouse.click(...(await at(x, y)));
const count = (sel) => page.locator(sel).count();
const visible = (sel) => page.locator(sel).isVisible();

test('survoler une arrivée montre ses départs, en sortir les cache', async () => {
  await hover(650, 300);
  assert.equal(await count('#map polyline'), 3);
  await hover(100, 100);
  assert.equal(await count('#map polyline'), 0);
});
test('une arrivée cliquée reste verrouillée au survol des autres', async () => {
  await click(650, 300);
  await hover(420, 400);
  await hover(300, 500);
  assert.equal(await count('#map polyline'), 3);
  assert.equal(await count('#map .mk.dim'), 3);
  await click(450, 850);
  assert.equal(await page.innerText('#desc'), 'lineup 2');
  await page.click('#back');
  assert.equal(await count('#map polyline'), 3);
  await page.keyboard.press('Escape');
  assert.equal(await count('#map polyline'), 0);
});
test('Échap ramène d’une lineup à l’accueil, puis libère l’arrivée verrouillée', async () => {
  await click(650, 300);
  await click(450, 850);
  assert.ok(await visible('#detail'));
  await page.keyboard.press('Escape');
  assert.ok(await visible('#home'));
  assert.ok(!(await visible('#detail')));
  assert.equal(await count('#map polyline'), 3);
  await page.keyboard.press('Escape');
  assert.equal(await count('#map polyline'), 0);
});
test('Échap dans le formulaire revient à la lineup sans enregistrer', async () => {
  await click(420, 400);
  await page.click('#edit');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#dlg').open && !draft);
  assert.ok(await visible('#detail'));
  assert.equal(await page.evaluate(() => window.saved), undefined);
  await page.keyboard.press('Escape');
  assert.ok(await visible('#home'));
  assert.deepEqual(errors, []);
});
test('une arrivée avec une seule lineup ouvre le tuto', async () => {
  await click(420, 400);
  assert.ok(await visible('#detail'));
});
test('la vue Départs regroupe les départs proches et est mémorisée', async () => {
  await page.click('[data-view=start]');
  await page.mouse.move(700, 20);
  assert.equal(await count('#map .mk'), 5);
  await click(300, 700);
  assert.equal(await count('#map polyline'), 2);
  await click(420, 400);
  assert.equal(await page.innerText('#desc'), 'lineup 4');
  await page.reload();
  await page.waitForSelector('#map .mk');
  assert.match(await page.getAttribute('[data-view=start]', 'class'), /on/);
});
test('le tri rapide passe toutes les lineups puis alimente les filtres', async () => {
  await page.click('#sort');
  for (let i = 0; i < 6; i++) {
    const t = await page.innerText('#desc');
    await page.click('#goalPick button >> nth=0');
    if (i < 5) await page.waitForFunction((t) => document.querySelector('#desc').innerText !== t, t);
  }
  await page.waitForSelector('#home:not([hidden])');
  assert.ok(!(await visible('#sort')));
  assert.ok((await page.evaluate(() => saved)).every((l) => ['Info', 'Anti-trap'].includes(l.goal)));
  await page.click('#goalBar button:has-text("Info")');
  assert.equal(await page.evaluate(() => list().length), 4);
  await page.evaluate(() => hideOverlay());
  assert.equal(await page.evaluate(() => list().length), 6);
});
test('créer une lineup enregistre sort, intention et description', async () => {
  await page.click('#add');
  await click(350, 500);
  await click(600, 600);
  await page.click('#abPick button:has-text("Électroflèche")');
  await page.click('#goalForm button:has-text("Damage")');
  await page.locator('#tech .tabs').first().getByText('2', { exact: true }).click();
  await page.click('[value=ok]');
  await page.waitForFunction(() => window.saved);
  const l = (await page.evaluate(() => saved)).at(-1);
  assert.deepEqual([l.ab, l.goal, l.desc, l.side], ['Ability1', 'Anti-rush', '2 charges', 'attaque']);
});
test('les agents sans intention n’affichent aucun filtre', async () => {
  await page.click('#agCard button');
  await page.click('#grid button:has-text("Brimstone")');
  assert.equal(await count('#goalBar button'), 0);
  assert.ok(!(await visible('#sort')));
});
test('la popup de mise à jour se ferme sans bloquer la map ni revenir', async () => {
  assert.ok(!(await visible('#news')));
  const ready = (v) => page.evaluate((v) => updateReady(v), v);
  await ready('9.9.9');
  assert.match(await page.innerText('#newsText'), /9\.9\.9/);
  await hover(650, 300);
  assert.equal(await count('#map polyline'), 3);
  await page.click('#newsClose');
  assert.ok(!(await visible('#news')));
  assert.equal(await page.evaluate(() => window.downloaded), undefined); // rien n'est téléchargé sans accord
  await ready('9.9.9');
  assert.ok(!(await visible('#news')));
  await page.reload();
  await page.waitForSelector('#map .mk');
  await ready('9.9.9');
  assert.ok(!(await visible('#news')));
  await ready('9.9.10');
  assert.ok(await visible('#news'));
  assert.deepEqual(errors, []);
});
test('« Mettre à jour » montre le téléchargement puis redémarre, sans perdre une lineup en cours', async () => {
  const text = () => page.innerText('#newsText'),
    width = () => page.evaluate(() => document.querySelector('#newsBar span').style.width);
  await page.evaluate(() => updateReady('9.9.9'));
  assert.ok(!(await visible('#newsBar')));
  await page.click('#newsGo');
  assert.ok(await visible('#newsBar'));
  assert.ok(!(await visible('#newsGo')));
  assert.ok(!(await visible('#newsClose')));
  await page.evaluate(() => progress('update', 54e6, 120e6));
  assert.equal(await text(), 'Téléchargement… 45 % · 54 / 120 Mo');
  assert.equal(await width(), '45%');
  await page.evaluate(() => updateReady('9.9.9'));
  assert.match(await text(), /45 %/); // une nouvelle vérification ne remet pas la popup à zéro
  await page.evaluate(() => failed(new Error('réseau')));
  await page.waitForSelector('#newsGo');
  assert.match(await text(), /impossible/);
  assert.ok(!(await visible('#newsBar')));
  await page.click('#newsGo');
  await page.click('#add');
  await click(350, 500);
  assert.ok(await page.evaluate(() => !!draft));
  await page.evaluate(() => downloaded());
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => window.installed), undefined);
  assert.match(await text(), /quand tu auras fini/);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.installed);
  assert.match(await text(), /redémarre/);
  assert.deepEqual(errors, []);
});
test('l’export et l’import montrent leur avancement', async () => {
  await page.click('#opts');
  await page.click('[data-opt=backup]');
  assert.ok(!(await visible('#shareBar')));
  for (const [sel, kind, fn, word] of [
    ['#exp', 'export', 'exportAll', 'Export'],
    ['#imp', 'import', 'importAll', 'Import'],
  ]) {
    await page.evaluate((fn) => {
      api[fn] = () =>
        new Promise((ok) => {
          window.finish = ok;
        });
    }, fn);
    await page.click(sel);
    assert.ok(!(await visible('#shareBar'))); // rien pendant le choix du fichier
    await page.evaluate((kind) => progress(kind, 1e9, 4e9), kind);
    assert.ok(await visible('#shareBar'));
    assert.equal(await page.innerText('#shareText'), `${word}… 25 % · 1000 / 4000 Mo`);
    await page.evaluate(() => finish(null));
    await page.waitForFunction(
      () => document.querySelector('#shareBar').hidden && !document.querySelector('#exp').disabled,
    );
  }
  assert.deepEqual(errors, []);
});
test('exporter et importer affichent leur résultat ou leur erreur', async () => {
  await page.click('#opts');
  await page.click('[data-opt=backup]');
  const says = async (sel, fn) => {
    await page.evaluate(fn);
    await page.click(sel);
    await page.waitForSelector('#sure[open]');
    assert.ok(!(await visible('#sureNo')));
    const t = [
      await page.innerText('#sureTitle'),
      await page.innerText('#sureText'),
      await page.getAttribute('#sure', 'data-kind'),
    ];
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.querySelector('#sure').open);
    return t.join(' | ');
  };
  assert.equal(
    await says('#exp', () => {
      api.exportAll = async (d) => ({ count: d.length, size: 5e6, missing: 0 });
    }),
    'Export terminé | 6 lineups dans le fichier (5 Mo). | info',
  );
  assert.equal(
    await says('#exp', () => {
      api.exportAll = async () => {
        throw new Error("Error invoking remote method 'export': Error: disque plein");
      };
    }),
    'Export impossible | disque plein | error',
  );
  assert.equal(
    await says('#imp', () => {
      api.importAll = async () => {
        throw new Error('fichier incomplet');
      };
    }),
    'Import impossible | fichier incomplet | error',
  );
  assert.equal(await page.evaluate(() => data.length), 6);
  assert.equal(
    await says('#imp', () => {
      api.importAll = async () => ({ all: [...data, { ...data[0], id: 99 }], added: 1, skipped: 6 });
    }),
    'Import terminé | 1 lineup ajoutée, 6 déjà présentes. | info',
  );
  assert.equal(await page.evaluate(() => data.length), 7);
  assert.ok(!(await visible('#options')));
  assert.equal(await page.innerText('#exp'), 'Exporter');
  assert.deepEqual(errors, []);
});
test('en jeu, la lineup part dans le panneau compact et la map reste prête', async () => {
  await page.evaluate(() => {
    window.inGame = true;
  });
  await click(650, 300);
  await click(450, 850);
  await page.waitForFunction(() => window.sent);
  assert.deepEqual(await page.evaluate(() => JSON.parse(JSON.stringify(sent))), {
    images: [],
    desc: 'lineup 2',
    title: 'Flèche de reconnaissance',
    pageKey: 'F',
  });
  assert.ok(await visible('#home'));
  assert.equal(await count('#map polyline'), 0);
  await page.evaluate(() => {
    sent = null;
  });
  await page.click('#add');
  await click(420, 400);
  assert.ok(await visible('#detail'));
  assert.equal(await page.evaluate(() => sent), null);
});
const openPanel = async (l) => {
  await page.setViewportSize({ width: 499, height: 778 });
  await page.addInitScript(() => {
    window.api = {
      onColors() {},
      onPanel: (f) => {
        window.show = f;
      },
      onPage: (f) => {
        window.flip = f;
      },
      panelReady: () => {
        window.ready = true;
      },
    };
  });
  await page.goto(page0.replace('index.html', 'panel.html'));
  await page.evaluate((l) => show(l), l);
  assert.ok(await page.evaluate(() => ready));
};
// Chaque repère doit être visible en entier dans son zoom
const marksInside = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('.zoom')].every((z) => {
      const o = z.getBoundingClientRect();
      return [...z.querySelectorAll('i')].every((i) => {
        const r = i.getBoundingClientRect();
        return r.left >= o.left - 2 && r.right <= o.right + 2 && r.top >= o.top - 2 && r.bottom <= o.bottom + 2;
      });
    }),
  );
test('le panneau montre les deux tirs ensemble, chacun avec sa consigne', async () => {
  const url =
    'data:image/svg+xml,' +
    encodeURIComponent(
      "<svg xmlns='http://www.w3.org/2000/svg' width='1920' height='1080'><path d='M0 0H1920V1080H0Z' fill='#456'/></svg>",
    );
  await openPanel({
    title: 'Électroflèche',
    desc: '1 : 2 charges\n2 : 1 charge\nVite',
    images: [
      { url, dots: [{ x: 39, y: 95, r: 3 }] },
      {
        url,
        dots: [
          { x: 50, y: 50, r: 2 },
          { t: 'v', x: 50, y: 34, len: 9 },
        ],
      },
    ],
  });
  assert.deepEqual(await page.locator('#panel p').allInnerTexts(), ['1 · 2 charges', '2 · 1 charge']);
  assert.match(await page.innerText('footer'), /Vite/);
  assert.equal(await count('.full'), 2);
  assert.ok(await marksInside());
  assert.ok(await page.evaluate(() => document.querySelector('#panel').getBoundingClientRect().bottom <= innerHeight));
  assert.deepEqual(errors, []);
});
test('deux tirs sur le même repère : les deux consignes restent ensemble sous le seul screen', async () => {
  const url =
      'data:image/svg+xml,' +
      encodeURIComponent(
        "<svg xmlns='http://www.w3.org/2000/svg' width='1920' height='1080'><path d='M0 0H1920V1080H0Z' fill='#456'/></svg>",
      ),
    img = { url, dots: [{ x: 50, y: 50, r: 2 }] };
  await openPanel({ title: 'Électroflèche', desc: '1 : 1 charge\n2 : 1 charge\nVite', images: [img] });
  assert.deepEqual(await page.locator('#panel p').allInnerTexts(), ['1 · 1 charge', '2 · 1 charge']);
  assert.match(await page.innerText('footer'), /^Vite/);
  assert.ok(
    await page.evaluate(() => {
      const b = (s) => document.querySelector(s).getBoundingClientRect();
      return b('p + p').bottom <= b('.fulls').top + 1 && b('#panel').bottom <= innerHeight;
    }),
  );
  await page.evaluate((img) => show({ title: 'x', desc: '1 : a\n2 : b\n3 : c', images: [img, img] }), img);
  assert.deepEqual(await page.locator('#panel p').allInnerTexts(), ['1 · a', '2 · b', '3 · c']);
  await page.evaluate(() => show({ title: 'x', desc: '1 : a\n2 : b', images: [] }));
  assert.match(await page.innerText('footer'), /1 · a\s+2 · b/);
  assert.deepEqual(errors, []);
});
test('le panneau reste lisible sans image ou avec une image introuvable', async () => {
  await openPanel({ title: 'x', desc: '3 charges', images: [] });
  assert.match(await page.innerText('#panel'), /3 charges/);
  await page.evaluate(() => show({ title: 'x', desc: '1 charge', images: [{ url: 'file:///absente.png', dots: [] }] }));
  assert.match(await page.innerText('#panel'), /1 charge/);
  assert.deepEqual(errors, []);
});
test('la vignette de la map suit les filtres, que l’overlay garde ensuite', async () => {
  const ask = (id) =>
      page.evaluate((id) => {
        askMap(id);
        return view;
      }, id),
    marks = (v) => v.svg.match(/class="m mk"/g).length;
  await click(420, 400);
  await page.waitForSelector('#detail:not([hidden])');
  let v = await ask();
  assert.ok(await visible('#home')); // une lineup restée ouverte laisse place à la map
  assert.equal(v.name, 'Bind');
  assert.deepEqual(
    v.modes.map((m) => m.key + ' ' + m.label),
    ['A Arrivées', 'E Attaque', 'F Favoris'],
  );
  assert.match(v.help, /^Alt \+ D : choisir/);
  const all = marks(v);
  await page.evaluate(() => {
    data.forEach((l) => {
      if (l.id < 3) l.goal = 'Info';
    });
  });
  await ask();
  v = await ask('goal:4');
  assert.ok(marks(v) < all);
  assert.ok(v.goals.find((g) => g.label === 'Info 2').on);
  v = await ask('view');
  assert.equal(v.modes[0].label, 'Départs');
  assert.equal(marks(v), 2);
  assert.ok(
    await page.evaluate(
      () =>
        document.querySelector('[data-goal=Info]').classList.contains('on') &&
        document.querySelector('[data-view=start]').classList.contains('on'),
    ),
  );
  v = await ask('side');
  assert.ok(v.empty);
  await page.setViewportSize({ width: 653, height: 842 });
  await page.addInitScript(() => {
    window.api = {
      onColors() {},
      onMapView: (f) => {
        window.show = f;
      },
      mapReady: () => {
        window.ready = true;
      },
    };
  });
  await page.goto(page0.replace('index.html', 'map.html'));
  await page.evaluate((v) => show(v), v);
  assert.ok(
    await page.evaluate(() => ready && document.querySelector('#box').getBoundingClientRect().bottom <= innerHeight),
  );
  assert.match(await page.innerText('#box'), /Aucune lineup/);
  assert.deepEqual(errors, []);
});
test('dans les options, Alt seul est accepté pour la vignette de la map seulement', async () => {
  const label = (id) => page.innerText(`button[data-key=${id}]`),
    wait = (v) => page.waitForFunction((v) => keys.map === v && !recording, v);
  await page.click('#opts');
  await page.click('[data-opt=keys]');
  assert.equal(await label('map'), 'Alt');
  await page.click('button[data-key=map]');
  await page.keyboard.press('Alt+C');
  await wait('Alt+C');
  assert.equal(await label('map'), 'Alt + C');
  await page.click('button[data-key=map]');
  await page.keyboard.press('Alt');
  await wait('Alt');
  assert.equal(await label('map'), 'Alt');
  await page.click('button[data-key=panel]');
  await page.keyboard.press('Alt');
  assert.equal(await label('panel'), 'Appuie…');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => keys.panel), 'Alt+S');
  assert.deepEqual(errors, []);
});
test('un filtre en jeu ne fait pas perdre une lineup en cours d’édition', async () => {
  await click(420, 400);
  await page.click('#edit');
  await page.fill('#fDesc', 'en cours');
  await page.evaluate(() => {
    askMap();
    askMap('view');
  });
  assert.ok(await visible('#dlg'));
  assert.equal(await page.inputValue('#fDesc'), 'en cours');
  assert.deepEqual(errors, []);
});
test('la vignette des screens suit les captures et demande lequel supprimer', async () => {
  await page.setViewportSize({ width: 576, height: 270 });
  await page.addInitScript(() => {
    window.api = {
      onColors() {},
      onQueue: (f) => {
        window.queue = f;
      },
    };
  });
  await page.goto(page0.replace('index.html', 'queue.html'));
  const see = async (c, ask = '', keys = {}) => {
    const items = await page.evaluate(
      ([c, ask, own]) => {
        queue(c, { ...mergeKeys(), ...own }, ask);
        return [...document.querySelector('#queue').children].map((e) =>
          [...e.childNodes].map((n) => n.textContent || 'image').join(' '),
        );
      },
      [c, ask, keys],
    );
    // Dépassement le plus grand, en pixels ; les tailles en vw donnent des fractions de pixel
    const over = await page.evaluate(() =>
      Math.max(
        ...[document.querySelector('#queue'), ...document.querySelector('#queue').children].flatMap((e) => {
          const r = e.getBoundingClientRect();
          return [r.right - innerWidth, -r.top, r.bottom - innerHeight];
        }),
      ),
    );
    assert.ok(over < 0.5, `dépasse de ${over} px : ${items}`);
    return items;
  };
  const img = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='9'/>";
  const full = { pos: 'a', aim: [img, img, img], result: 'd' };
  assert.deepEqual(await see(undefined), []);
  assert.ok(!(await visible('#queue')));
  assert.deepEqual(await see({ pos: '', aim: [img] }), ['F8 Visée']);
  assert.deepEqual(await see(full), ['F7 Position', 'F8 Visée ×3', 'F9 Résultat']);
  assert.deepEqual(await see(full, 'kind'), ['Supprimer :', 'F7 Position', 'F8 Visée ×3', 'F9 Résultat', 'F6 Tout']);
  assert.deepEqual(await see({ pos: 'a', aim: [] }, 'kind'), ['Supprimer :', 'F7 Position', 'F6 Tout']);
  const aims = ['image F1', 'image F2', 'image F3'];
  assert.deepEqual(await see(full, 'aim'), ['Supprimer quelle visée ?', ...aims, 'F6 Toutes']);
  assert.ok(await page.evaluate(() => document.querySelector('#queue').classList.contains('ask')));
  await see({ ...full, aim: [img, img] }, 'aim');
  await see({ ...full, aim: Array(6).fill(img) }, 'aim'); // en attente depuis une ancienne version
  assert.deepEqual(await see({ pos: '', aim: ['', img] }), ['F8 Visée n° 2']);
  assert.deepEqual(await see(full, 'full'), ['2 visées maximum', 'F6 Supprimer un screen']);
  assert.deepEqual(await see(undefined, 'kind'), []);
  assert.ok(!(await visible('#queue')));
  assert.deepEqual(await see({ pos: '', aim: [img] }, '', { aim: 'Alt+V' }), ['Alt + V Visée']);
  assert.deepEqual(await see({ pos: 'a', aim: [] }, '', { pos: '' }), ['Position']);
  assert.deepEqual(errors, []);
});
test('la vignette montre d’abord la position et le résultat, puis la visée', async () => {
  const url =
    'data:image/svg+xml,' +
    encodeURIComponent(
      "<svg xmlns='http://www.w3.org/2000/svg' width='1920' height='1080'><path d='M0 0H1920V1080H0Z' fill='#456'/></svg>",
    );
  const l = { title: 'x', desc: '3 charges', images: [{ url, dots: [] }], pos: url, result: url, pageKey: 'Alt + F' };
  await openPanel(l);
  assert.match(await page.innerText('#panel'), /Position[^]*Résultat[^]*Alt \+ F : visée/);
  assert.ok(!(await visible('.zoom')));
  assert.ok(await page.evaluate(() => document.querySelector('#panel').getBoundingClientRect().bottom <= innerHeight));
  await page.evaluate(() => flip());
  assert.ok(await visible('.zoom'));
  assert.match(await page.innerText('#panel'), /3 charges[^]*Alt \+ F : position/);
  await page.evaluate(() => flip());
  assert.ok(!(await visible('.zoom')));
  await page.evaluate((l) => show({ ...l, result: undefined }), l);
  assert.doesNotMatch(await page.innerText('#panel'), /Résultat/);
  await page.evaluate((l) => show({ ...l, pos: '', result: undefined }), l);
  assert.ok(await visible('.zoom'));
  await page.evaluate(() => flip());
  assert.ok(await visible('.zoom'));
});
test('les raccourcis de la map changent vue, côté, favoris et intention', async () => {
  const on = (sel) => page.locator(sel).evaluate((b) => b.classList.contains('on'));
  await page.keyboard.press('a');
  assert.ok(await on('[data-view=start]'));
  await page.keyboard.press('a');
  assert.ok(await on('[data-view=end]'));
  await page.keyboard.press('e');
  assert.ok(await on('[data-side=défense]'));
  await page.keyboard.press('e');
  await page.keyboard.press('f');
  assert.ok(await on('#fav'));
  await page.keyboard.press('f');
  await page.evaluate(() => {
    data[0].goal = 'Info';
    render();
  });
  await page.keyboard.press('Digit4');
  assert.equal(await page.evaluate(() => list().length), 1);
  await page.keyboard.press('Digit4');
  assert.equal(await page.evaluate(() => list().length), 6);
  await page.keyboard.press('Digit5');
  assert.equal(await page.evaluate(() => list().length), 6);
  assert.match(await page.innerText('#goalBar [data-goal=Info]'), /4$/);
  // Aucun effet dans une lineup ni pendant une saisie
  await click(420, 400);
  await page.keyboard.press('a');
  await page.click('#edit');
  await page.fill('#fDesc', '');
  await page.type('#fDesc', 'aef4');
  assert.equal(await page.inputValue('#fDesc'), 'aef4');
  assert.equal(await page.evaluate(() => S.view + S.side + S.fav), 'endattaquefalse');
  assert.deepEqual(errors, []);
});
test('les options changent un raccourci, refusent les conflits et se réinitialisent', async () => {
  const key = (id) => page.innerText(`[data-key="${id}"]`);
  await page.click('#opts');
  await page.click('[data-opt=keys]');
  await page.click('[data-key=view]');
  assert.equal(await page.evaluate(() => rec), true);
  await page.keyboard.press('e');
  await page.waitForFunction(() => document.querySelector('#keyError').textContent);
  assert.match(await page.innerText('#keyError'), /Attaque/);
  await page.keyboard.press('v');
  await page.waitForFunction(() => !recording);
  assert.equal(await key('view'), 'V');
  assert.equal(await page.evaluate(() => rec), false);
  await page.click('[data-key=page]');
  await page.keyboard.press('Alt+g');
  await page.waitForFunction(() => !recording);
  assert.equal(await key('page'), 'Alt + G');
  await page.click('[data-key=fav]');
  await page.keyboard.press('Backspace');
  await page.waitForFunction(() => !recording);
  assert.equal(await key('fav'), 'Aucun');
  await page.click('[data-key=side]');
  await page.keyboard.press('Escape');
  assert.ok(await visible('#options'));
  assert.equal(await key('side'), 'E');
  await page.keyboard.press('Escape');
  assert.ok(!(await visible('#options')));
  await page.keyboard.press('v');
  assert.equal(await page.evaluate(() => S.view), 'start');
  await page.click('#opts');
  await page.click('[data-opt=keys]');
  await page.click('#keyReset');
  await page.waitForFunction(() => keys.view === 'A');
  assert.deepEqual(errors, []);
});
test('le screen du résultat s’ajoute dans l’éditeur et s’affiche dans la lineup', async () => {
  await click(420, 400);
  await page.click('#edit');
  await page.click('[data-dest=result]');
  assert.match(await page.innerText('#editor'), /résultat/);
  await page.evaluate(() => addImage('data:image/svg+xml,r'));
  await page.click('[value=ok]');
  await page.waitForFunction(() => window.saved);
  const l = await page.evaluate(() => saved.find((l) => l.id === 4));
  assert.equal(l.result, 'data:image/svg+xml,r');
  assert.deepEqual(l.images, []);
  assert.ok(await page.evaluate(() => saved.filter((l) => l.id !== 4).every((l) => !('result' in l))));
  assert.equal(await count('#posBox img'), 1);
});
test('les noms de zones de la communauté remplacent ceux de l’API, et Summit garde les attaquants en bas', async () => {
  const seen = await page.evaluate(() => {
    const c = (superRegionName, regionName, x, y) => ({
        regionName,
        superRegionName,
        location: { x: y / 1024, y: x / 1024 },
      }),
      m = map();
    m.callouts = [
      c('Attacker Side', 'Spawn', 41, 918),
      c('Defender Side', 'Spawn', 523, 75),
      c('B', 'Lobby', 296, 609),
      c('B', 'Nouvelle', 300, 300),
    ];
    CALLOUTS.m = CALLOUTS['756da597-416b-c0f2-f47b-afbdf28670bc'];
    return ['attaque', 'défense'].map((side) => {
      S.side = side;
      base($('#map'));
      const t = [...document.querySelectorAll('#map text')],
        [a, d] = t.map((t) => t.getBoundingClientRect());
      return [a.y > d.y, ...t.map((t) => t.textContent)];
    });
  });
  const names = ['T Spawn', 'CT Spawn', 'B Lobby', 'B Nouvelle']; // une zone inconnue garde le nom de l'API
  assert.deepEqual(seen, [
    [true, ...names],
    [false, ...names],
  ]);
  assert.deepEqual(errors, []);
});
test('chaque map a des zones placées dans la map, avec deux spawns et sans nom en double', async () => {
  const all = await page.evaluate(() => Object.values(CALLOUTS).map((z) => Object.entries(z)));
  assert.equal(all.length, 13);
  for (const zones of all) {
    const shown = zones.filter(([, v]) => v).map(([, v]) => v);
    assert.equal(new Set(shown.map((v) => v[0])).size, shown.length);
    assert.ok(shown.every(([n, x, y]) => n && x > 0 && x < 1024 && y > 0 && y < 1024));
    assert.deepEqual(
      zones
        .filter(([k]) => k.endsWith('/Spawn'))
        .map(([, v]) => v[0])
        .sort(),
      ['CT Spawn', 'T Spawn'],
    );
  }
});
test('un filtre se crée, se renomme et se supprime pour n’importe quel agent', async () => {
  const labels = () => page.locator('#goalBar button span').allInnerTexts(), // La barre est redessinée à l'événement « close », qui arrive un peu après le clic
    close = () =>
      page.evaluate(() =>
        new Promise((done) => {
          document.querySelector('#filters').addEventListener('close', done, { once: true });
          document.querySelector('#fClose').click();
        }).then(() => {}),
      );
  await page.evaluate(() => {
    data[0].goal = 'Info';
    data[1].goal = 'Info';
    render();
  });
  await page.click('#goalEdit');
  await page.locator('#fList input').nth(3).fill('Scan');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.settings?.goals);
  await close();
  assert.deepEqual(await labels(), ['Utility', 'Damage', 'Post-plant', 'Scan', 'Retake']);
  await page.keyboard.press('Digit4');
  assert.equal(await page.evaluate(() => list().length), 2);
  assert.equal(await page.evaluate(() => window.saved), undefined); // renommer ne touche pas aux lineups
  // Supprimer un filtre utilisé demande confirmation et garde les lineups
  await page.click('#goalEdit');
  const del = page.locator('#fList [data-slot=Ability2] .frow button').first();
  const kept = async () => {
    await page.waitForFunction(() => !document.querySelector('#sure').open);
    await page.waitForTimeout(50);
    assert.ok(await visible('#filters'));
    assert.equal(await page.evaluate(() => window.saved), undefined);
    assert.equal(await page.evaluate(() => goalsFor('Ability2').length), 2);
  };
  await del.click();
  assert.match(await page.innerText('#sure'), /Scan[^]*2 lineups/);
  await page.click('#sureNo');
  await kept();
  await del.click();
  await page.keyboard.press('Enter');
  await kept();
  await del.click();
  await page.keyboard.press('Escape');
  await kept(); // Entrée et Échap annulent
  await del.click();
  await page.click('#sureYes');
  await page.waitForFunction(() => window.saved && window.settings.goals && goalsFor('Ability2').length === 1);
  await close();
  assert.equal(await page.evaluate(() => saved.length), 6);
  assert.ok(await page.evaluate(() => saved.every((l) => !l.goal)));
  assert.equal(await page.evaluate(() => S.goal), null);
  // Un agent sans filtre d'origine
  await page.click('#agCard button');
  await page.click('#grid button:has-text("Brimstone")');
  assert.match(await page.getAttribute('#goalEdit', 'title'), /Brimstone/);
  await page.click('#goalEdit');
  await page.click('#fList section button');
  await page.keyboard.type('Molly');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => goalsFor('Ability1').length);
  await page.click('#fList section > button');
  await page.keyboard.type('molly');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('#fError').textContent);
  await page.click('#fList section > button');
  await page.keyboard.type('Flank');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#filters').open);
  await page.waitForTimeout(200);
  assert.ok((await labels()).includes('Molly'));
  await page.reload();
  await page.waitForSelector('#goalBar button');
  assert.ok((await labels()).includes('Molly'));
  assert.deepEqual(errors, []);
});
test('un filtre inconnu venu d’un import reste utilisable', async () => {
  await page.evaluate(() => {
    data[0].goal = 'Fake';
    render();
  });
  assert.match(await page.locator('#goalBar').innerText(), /Fake/);
  await page.keyboard.press('Digit6');
  assert.equal(await page.evaluate(() => list().length), 1);
});
test('l’interface est entièrement en anglais, sans changer ce qui est enregistré', async () => {
  assert.equal(await page.innerText('#lang'), 'FR');
  await page.click('#lang');
  assert.equal(await page.evaluate(() => settings.lang), 'en');
  await page.goto(page0 + '?lang=en');
  await page.waitForSelector('#map .mk');
  assert.equal(await page.innerText('#lang'), 'EN');
  const french =
    /[éèêàùç]|\b(Départs|Options d|Masquer|Retour|Ajouter|Aucun|Filtre|Couleurs|Touche|Choisir|Lineup suivante|lancer)\b/;
  const read = async (sel) => {
    const t = await page.evaluate((sel) => {
      const e = document.querySelector(sel);
      return (
        e.innerText +
        ' ' +
        [...e.querySelectorAll('[title],[placeholder]')]
          .map((x) => (x.title || '') + ' ' + (x.placeholder || ''))
          .join(' ')
      );
    }, sel);
    return t.replace(/Électroflèche|Flèche de reconnaissance|Français/g, '');
  };
  assert.doesNotMatch(await read('body'), french);
  assert.match(await read('body'), /Attack[^]*Targets/);
  await page.click('#opts');
  for (const id of ['general', 'keys', 'backup']) {
    await page.click(`[data-opt=${id}]`);
    await page.waitForTimeout(50);
    assert.doesNotMatch(await read('#options'), french, id);
  }
  await page.click('#optClose');
  await page.click('#goalEdit');
  assert.doesNotMatch(await read('#filters'), french);
  await page.click('#fClose');
  await click(420, 400);
  assert.doesNotMatch(await read('#detail'), french);
  await page.click('#edit');
  assert.doesNotMatch(await read('#dlg'), french);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !draft);
  await page.keyboard.press('Escape');
  await page.click('#add');
  await click(350, 500);
  await click(600, 600);
  await page.click('#abPick button >> nth=0');
  await page.locator('#tech .tabs').nth(1).getByText('2', { exact: true }).click();
  await page.click('#tech .moves button:has-text("Right click")');
  await page.click('[value=ok]');
  await page.waitForFunction(() => window.saved);
  const l = (await page.evaluate(() => saved)).at(-1);
  assert.deepEqual([l.side, l.desc, l.techs[0].moves], ['attaque', 'Right click - 2 bounces', ['Clic droit']]);
  assert.deepEqual(errors, []);
});
test('une description écrite en français se modifie en anglais sans doublon', async () => {
  await page.goto(page0 + '?lang=en');
  await page.waitForSelector('#map .mk');
  await page.evaluate(() => {
    Object.assign(data[3], {
      shots: 1,
      desc: '2 charges 1 rebond\nnote',
      techs: [{ charges: 2, bounces: 1, moves: [] }],
    });
  });
  await click(420, 400);
  await page.click('#edit');
  await page.locator('#tech .tabs').first().getByText('3', { exact: true }).click();
  assert.equal(await page.inputValue('#fDesc'), '3 charges 1 bounce\nnote');
});
test('les couleurs s’appliquent, sont gardées et reviennent à celles d’origine', async () => {
  const css = (v) => page.evaluate((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(), v),
    before = await css('--ac');
  await page.click('#opts');
  await page.fill('[data-color=ac]', '#ffee88');
  await page.fill('[data-color=ac2]', '#ffee99');
  await page.fill('[data-color=bg]', '#ffffff');
  await page.locator('[data-color=bg]').dispatchEvent('change');
  assert.equal(await css('--ac'), '#ffee88');
  assert.equal(await css('--on'), '#10131c');
  assert.ok(
    await page.evaluate(
      () => luminance(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()) <= 0.035,
    ),
  );
  await page.reload();
  await page.waitForSelector('#map .mk');
  assert.equal(await css('--ac'), '#ffee88');
  await page.click('#opts');
  await page.click('#colorReset');
  assert.equal(await css('--ac'), before);
  assert.deepEqual(errors, []);
});
test('restaurer demande une confirmation puis remplace la liste', async () => {
  await page.evaluate(() => {
    api.backup = async () => ({ dir: 'D:\\x', error: '', list: [{ place: 'pc', name: 'n', at: 0, count: 1 }] });
    api.restore = async (...a) => {
      window.asked = a;
      return { all: [structuredClone(data[0])], missing: 0 };
    };
  });
  await page.click('#opts');
  await page.click('[data-opt=backup]');
  await page.waitForSelector('#bRestore:enabled');
  await page.click('#bRestore');
  assert.equal(await page.evaluate(() => window.asked), undefined);
  await page.click('#bRestore');
  await page.waitForFunction(() => data.length === 1);
  await page.waitForSelector('#sure[open]');
  assert.match(await page.innerText('#sure'), /Restauration terminée[^]*1 lineup /);
  await page.click('#sureYes');
  assert.deepEqual(await page.evaluate(() => asked), ['pc', 'n']);
  assert.deepEqual(errors, []);
});
test('un clic à côté ferme le choix de map ou d’agent, sans rien déclencher sur la map', async () => {
  const open = (kind) => page.click(`[data-pick-list=${kind}]`),
    title = () => page.innerText('#pTitle');
  await page.click('#add');
  await open('map');
  await click(700, 600);
  assert.ok(!(await visible('#picker')));
  assert.ok(await page.evaluate(() => !draft));
  await click(700, 600);
  assert.ok(await page.evaluate(() => draft?.start));
  await page.keyboard.press('Escape');
  await page.click('#add');
  await open('agent');
  await page.click('#picker header b');
  assert.ok(await visible('#picker'));
  await open('agent');
  assert.ok(!(await visible('#picker')));
  await open('agent');
  await page.evaluate(() => document.querySelector('[data-pick-list=map]').click());
  assert.match(await title(), /map/);
  await page.keyboard.press('Escape');
  assert.ok(!(await visible('#picker')));
  assert.ok(await visible('#home'));
  await open('agent');
  await page.click('#grid button:has-text("Brimstone")');
  assert.equal(await page.evaluate(() => agent().displayName), 'Brimstone');
  assert.deepEqual(errors, []);
});
test('la map, ses cercles et ses lignes suivent le thème, aussi dans la vignette en jeu', async () => {
  const tint = () => page.evaluate(() => getComputedStyle(document.querySelector('#map image[width="1024"]')).filter);
  assert.match(await tint(), /hue-rotate\(185deg\) saturate\(1\.3\)/);
  const ring = () => page.evaluate(() => getComputedStyle(document.querySelector('#map .mk circle')).stroke);
  assert.equal(await ring(), 'rgb(139, 147, 255)');
  await page.click('[data-view=start]');
  assert.equal(await ring(), 'rgb(255, 200, 87)');
  await page.evaluate(() => applyColors({ ac: '#ff0000', ac2: '#00ff00' }));
  assert.equal(await ring(), 'rgb(0, 255, 0)');
  await page.click('[data-view=end]');
  assert.equal(await ring(), 'rgb(255, 0, 0)');
  await hover(650, 300);
  const lines = await page.evaluate(() =>
    [...document.querySelectorAll('#map polyline')].map((l) => getComputedStyle(l).stroke),
  );
  assert.equal(new Set(lines).size, 3);
  assert.equal(lines[0], 'rgb(255, 0, 0)');
  assert.ok(!lines.includes('rgb(255, 200, 87)'));
  await hover(100, 100);
  const v = await page.evaluate(() => {
    askMap();
    return view;
  });
  await page.addInitScript(() => {
    window.api = {
      onColors() {},
      onMapView: (f) => {
        window.show = f;
      },
      mapReady() {},
    };
  });
  await page.goto(page0.replace('index.html', 'map.html'));
  await page.evaluate((v) => show(v), v);
  assert.equal(await ring(), 'rgb(255, 0, 0)');
  assert.match(await tint(), /hue-rotate\(308deg\)/);
  await page.evaluate((v) => show({ ...v, vars: { ...v.vars, '--turn': '', '--tint': '' } }), v);
  assert.match(await tint(), /hue-rotate\(185deg\) saturate\(1\.3\)/);
  assert.deepEqual(errors, []);
});
test('les contours des boutons suivent le thème, au repos comme au survol', async () => {
  const edge = (sel) => page.evaluate((sel) => getComputedStyle(document.querySelector(sel)).borderTopColor, sel);
  await page.mouse.move(700, 400);
  assert.equal(await edge('#opts'), 'rgba(255, 255, 255, 0.086)');
  await page.evaluate(() => applyColors({ ac: '#ff0000' }));
  await page.waitForTimeout(250);
  for (const sel of ['#opts', '#goalEdit', '#fav', '.rail'])
    assert.match(await edge(sel), /^rgba\(255, 0, 0, 0\.2/, sel);
  await page.hover('#opts');
  await page.waitForTimeout(250);
  assert.match(await edge('#opts'), /^rgba\(255, 0, 0, 0\.6/);
  assert.deepEqual(errors, []);
});
test('les trois vignettes suivent le thème et reviennent aux couleurs d’origine', async () => {
  await page.addInitScript(() => {
    window.api = new Proxy(
      {
        onColors: (f) => {
          window.theme = f;
        },
      },
      { get: (t, k) => t[k] || (() => {}) },
    );
  });
  for (const [file, box] of [
    ['panel', '#panel'],
    ['map', '#box'],
    ['queue', '#queue'],
  ]) {
    await page.goto(page0.replace('index.html', file + '.html'));
    const border = (c) =>
      page.evaluate(
        ([c, box]) => {
          theme(c);
          return getComputedStyle(document.querySelector(box)).borderTopColor;
        },
        [c, box],
      );
    assert.equal(await border(undefined), 'rgb(124, 131, 255)', file);
    assert.equal(await border({ ac: '#ff0000', ac2: '#00ff00', bg: '#200000' }), 'rgb(255, 0, 0)', file);
    assert.equal(await border({}), 'rgb(124, 131, 255)', file);
  }
  assert.deepEqual(errors, []);
});
test('charges et rebonds ne sont proposés que pour les flèches de Sova', async () => {
  const numbers = () => page.locator('#tech span').count(),
    pick = (name) => page.click(`#abPick button:has-text("${name}")`);
  await page.evaluate(() => {
    agents
      .find((a) => a.displayName === 'Sova')
      .abilities.push({ slot: 'Grenade', displayName: 'Drone', displayIcon: '' });
  });
  await page.click('#add');
  await click(350, 500);
  await click(600, 600);
  await pick('Électroflèche');
  assert.equal(await numbers(), 2);
  await page.locator('#tech .tabs').first().getByText('2', { exact: true }).click();
  await page.click('#tech .moves button:has-text("Crouch")');
  assert.equal(await page.inputValue('#fDesc'), 'Crouch - 2 charges');
  await pick('Drone');
  assert.equal(await numbers(), 0);
  assert.equal(await page.inputValue('#fDesc'), 'Crouch'); // les charges choisies avant ne restent pas
  await pick('Flèche');
  assert.equal(await numbers(), 2);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !draft);
  await page.click('#agCard button');
  await page.click('#grid button:has-text("Brimstone")');
  await click(350, 500);
  await click(600, 600);
  await pick('Incendiaire');
  assert.equal(await numbers(), 0);
  await page.click('#tech .moves button:has-text("JumpThrow")');
  await page.click('[value=ok]');
  await page.waitForFunction(() => window.saved);
  const l = (await page.evaluate(() => saved)).at(-1);
  assert.deepEqual([l.agent, l.ab, l.desc], ['b', 'Ability1', 'JumpThrow']);
  assert.deepEqual(errors, []);
});
test('le dégradé des boutons actifs couvre leur bordure, sans trait sur les côtés', async () => {
  await page.click('#add');
  await page.evaluate(() => {
    document.querySelector('#fav').classList.add('on');
    document.querySelector('#news').hidden = false;
  });
  const bad = await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter((b) => {
        const c = getComputedStyle(b);
        return c.backgroundImage.includes('gradient') && c.backgroundOrigin !== 'border-box';
      })
      .map((b) => b.id || b.textContent),
  );
  assert.deepEqual(bad, []);
  assert.equal(
    await page.evaluate(() => getComputedStyle(document.querySelector('[data-view=end]')).backgroundOrigin),
    'border-box',
  );
});
test('changer de map garde l’agent affiché, aussi après un redémarrage', async () => {
  await page.addInitScript(() => {
    const get = window.fetch;
    window.fetch = async (u) => {
      const r = await (await get(u)).json();
      if (u.includes('maps')) r.data = [...r.data, { ...r.data[0], uuid: 'n', displayName: 'Haven' }];
      return { json: async () => r };
    };
  });
  await page.reload();
  await page.waitForSelector('#map .mk');
  const pick = async (kind, name) => {
      await page.click(`[data-pick-list=${kind}]`);
      await page.click(`#grid button:has-text("${name}")`);
    },
    now = () => page.evaluate(() => map().displayName + ' ' + agent().displayName);
  await pick('map', 'Haven');
  assert.equal(await now(), 'Haven Sova');
  await pick('agent', 'Brimstone');
  await pick('map', 'Bind');
  assert.equal(await now(), 'Bind Brimstone'); // Sova était le dernier agent choisi sur Bind
  await page.reload();
  await page.waitForFunction(() => maps && data && document.querySelector('#map .world'));
  assert.equal(await now(), 'Bind Brimstone');
  assert.deepEqual(errors, []);
});
test('la visualisation affiche l’intention sans pouvoir la changer, « Modifier » le permet', async () => {
  await page.evaluate(() => {
    data.find((l) => l.id === 2).goal = 'Info';
    open(data.find((l) => l.id === 2));
  });
  assert.match(await page.innerText('#goalPick'), /Info/);
  assert.equal(await count('#goalPick button'), 0);
  await page.evaluate(() => open(data.find((l) => l.id === 3)));
  assert.ok(!(await visible('#goalPick'))); // sans intention : rien
  await page.click('#edit');
  await page.click('#goalForm button:has-text("Info")');
  await page.click('[value=ok]');
  await page.waitForFunction(() => window.saved);
  assert.equal((await page.evaluate(() => saved)).find((l) => l.id === 3).goal, 'Info');
  assert.deepEqual(errors, []);
});
test('les filtres sont propres à chaque côté, et une ancienne liste commune vaut pour les deux', async () => {
  const names = (side) => page.evaluate((s) => goalSet('Ability2', s).map((g) => g.label), side),
    tab = (side) => page.click(`[data-fside=${side}]`);
  await page.evaluate((SOVA) => {
    // format d'avant : une seule liste par sort
    localStorage.setItem(
      'settings',
      JSON.stringify({
        goals: {
          [SOVA]: {
            Ability2: [
              { name: 'Info', label: 'Scan' },
              { name: 'Retake', label: 'Retake' },
            ],
          },
        },
      }),
    );
  }, SOVA);
  await page.reload();
  await page.waitForSelector('#map .mk');
  assert.deepEqual(
    [await names('attaque'), await names('défense')],
    [
      ['Scan', 'Retake'],
      ['Scan', 'Retake'],
    ],
  );
  await page.evaluate(() => {
    data[0].goal = data[1].goal = 'Info';
    data[1].side = 'défense';
    render();
  });
  const input = (i) => page.locator('#fList [data-slot=Ability2] input').nth(i);
  await page.click('#goalEdit');
  assert.match(await page.getAttribute('[data-fside=attaque]', 'class'), /on/);
  await input(0).fill('Entrée');
  await tab('défense');
  await page.waitForFunction(() => window.settings?.goals); // la saisie en cours va au bon côté
  assert.deepEqual(
    [await names('attaque'), await names('défense')],
    [
      ['Entrée', 'Retake'],
      ['Scan', 'Retake'],
    ],
  );
  await page.waitForTimeout(50);
  assert.equal(await input(0).inputValue(), 'Scan');
  await page.locator('#fList [data-slot=Ability2] .frow button').first().click();
  assert.match(await page.innerText('#sure'), /défense[^]*1 lineup /);
  await page.click('#sureYes');
  await page.waitForFunction(() => window.saved && goalsFor('Ability2', 'défense').length === 1);
  assert.deepEqual(await page.evaluate(() => [saved[0].goal, saved[1].goal, saved.length]), ['Info', undefined, 6]);
  assert.deepEqual(await names('attaque'), ['Entrée', 'Retake']); // l'attaque est intacte
  await page.click('#fClose');
  await page.waitForFunction(() => !document.querySelector('#filters').open);
  // Changer de côté retire un filtre qui n'y existe pas
  await page.click('#goalBar button:has-text("Entrée")');
  assert.equal(await page.evaluate(() => list().length), 1);
  await page.click('[data-side=défense]');
  assert.equal(await page.evaluate(() => S.goal), null);
  assert.equal(await count('#goalBar button:has-text("Entrée")'), 0);
  await page.click('[data-side=attaque]');
  // Dans la création, les filtres suivent le côté choisi
  await page.evaluate(() => open(data[0]));
  await page.click('#edit');
  assert.ok(await visible('#goalForm button:has-text("Entrée")'));
  await page.selectOption('#fSide', 'défense');
  assert.equal(await count('#goalForm button:has-text("Entrée")'), 0);
  assert.ok(await visible('#goalForm button:has-text("Retake")'));
  assert.deepEqual(errors, []);
});
test('cliquer n’importe où sur l’icône d’une arrivée reprend exactement cette arrivée, à tous les zooms', async () => {
  const add = async (x, y, spell = 'Flèche de reconnaissance') => {
    await page.evaluate(() => {
      window.saved = null;
    });
    await click(560, 420);
    await click(x, y);
    await page.click(`#abPick button:has-text("${spell}")`);
    await page.click('[value=ok]');
    await page.waitForFunction(() => window.saved && !draft);
    const l = await page.evaluate(() => saved.at(-1));
    assert.ok(!('aimed' in l) && !('snap' in l));
    return l.end;
  };
  await page.click('#add');
  for (const zoomed of [false, true]) {
    if (zoomed) {
      await hover(650, 300);
      for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -300);
      await page.waitForFunction(() => zoomK() < 0.8);
    }
    const k = await page.evaluate(() => zoomK());
    for (const [dx, dy] of [
      [15, 0],
      [-15, 0],
      [0, 15],
      [-11, -11],
    ])
      assert.deepEqual(await add(650 + dx * k, 300 + dy * k), [650, 300]); // bord de l'icône
    const [x, y] = await add(650 - 24 * k, 300);
    assert.ok(Math.hypot(x - 650 + 24 * k, y - 300) < 3, `${x}, ${y}`); // juste à côté : nouvelle arrivée
    await page.evaluate(() => {
      data.pop();
      render();
    });
  }
  assert.notDeepEqual(await add(660, 300, 'Électroflèche'), [650, 300]); // autre sort : les icônes ne se cachent pas
  assert.deepEqual(errors, []);
});
test('les screens 1 et 2 gardent leur place, s’échangent, et un seul donne une lineup à un screen', async () => {
  const url = (c) => `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='16' height='9' id='${c}'/>`;
  const [A, B, C, D] = ['A', 'B', 'C', 'D'].map(url);
  const places = () => page.evaluate(() => draft.images.map((i) => /id='(\w)'/.exec(i.url)?.[1] || ''));
  const shots = () => page.inputValue('#fShots');
  const on = () => page.innerText('#thumbs .on');
  const create = async (aim) => {
    await page.evaluate((aim) => {
      api.captures = async () => ({ pos: '', aim, result: '' });
      api.consume = async (urls) => {
        window.consumed = urls;
      };
    }, aim);
    if (!(await page.evaluate(() => document.querySelector('#add').classList.contains('on')))) await page.click('#add');
    await click(350, 500);
    await click(600, 600);
    await page.waitForSelector('#dlg[open]');
  };
  await create([A, B]);
  assert.deepEqual([await places(), await shots(), await on()], [['A', 'B'], '2', 'Screen 1']);
  // Le screen 1 retiré puis remplacé reste le 1
  await page.click('#rmImg');
  assert.deepEqual([await places(), await shots(), await on()], [['', 'B'], '2', 'Screen 1']);
  await page.evaluate((u) => addImage(u), C);
  assert.deepEqual([await places(), await shots()], [['C', 'B'], '2']);
  // L'échange emporte les repères et garde le même screen affiché
  await page.evaluate(() => draft.images[0].dots.push({ x: 1, y: 2, r: 3, z: 1 }));
  await page.click('#thumbs [title^="Échanger"]');
  assert.deepEqual([await places(), await on()], [['B', 'C'], 'Screen 2']);
  assert.equal(await page.evaluate(() => draft.images[1].dots.length), 1);
  // Plus de place : le screen affiché est remplacé, et le nombre de tirs choisi reste
  await page.selectOption('#fShots', '1');
  await page.evaluate((u) => addImage(u), D);
  assert.deepEqual([await places(), await shots()], [['B', 'D'], '1']);
  // Le screen 2 seul : enregistré comme une lineup à un screen
  await page.click('#thumbs button >> nth=0');
  await page.click('#rmImg');
  assert.deepEqual(await places(), ['', 'D']);
  await page.click('#abPick button');
  await page.click('#dlg [value=ok]');
  await page.waitForFunction(() => window.consumed);
  const l = await page.evaluate(() => saved.at(-1));
  assert.deepEqual([l.images.length, l.images[0].url, l.shots, l.most], [1, D, 1, undefined]);
  // Place 2 seule en jeu : un seul tir, et le formulaire s'ouvre sur elle
  await create(['', B]);
  assert.deepEqual([await places(), await shots(), await on()], [['', 'B'], '1', 'Screen 2']);
  await page.evaluate((u) => addImage(u), A);
  assert.deepEqual([await places(), await shots()], [['A', 'B'], '2']);
  assert.deepEqual(errors, []);
});

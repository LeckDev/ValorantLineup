const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
let maps, agents, data, cur, tab, hover, pin, draft, shot = 0, dest = 'aim';
let rot = 0;
const toOneSide = l => {
  if (l.side !== 'défense') l.side = 'attaque';
  if (l.tech) { l.desc = [techText(l.tech, 'fr'), l.desc].filter(Boolean).join('\n'); l.techs = [l.tech]; delete l.tech; }
};
const prefs = { agent: {}, abs: {} };
try { Object.assign(prefs, JSON.parse(localStorage.getItem('prefs'))); } catch (e) {}
const key = () => map().uuid + '|' + agent().uuid;
function remember() {
  prefs.map = map().uuid; prefs.agent[map().uuid] = agent().uuid;
  localStorage.setItem('prefs', JSON.stringify(prefs));
}
function restore() { S.goal = null; S.abs = new Set(prefs.abs[key()] || []); remember(); }
// Sélectionne la valeur mémorisée seulement si elle existe encore
const choose = (sel, v) => { if ([...$(sel).options].some(o => o.value === v)) $(sel).value = v; };
const S = { side: 'attaque', abs: new Set(), fav: false, goal: null, view: prefs.view === 'start' ? 'start' : 'end' };
const map = () => maps.find(m => m.uuid === $('#mapSel').value);
const agent = () => agents.find(a => a.uuid === $('#agSel').value);
const ability = slot => agent().abilities.find(a => a.slot === slot);
// Intentions (filtres) d'origine, par agent et par sort ; tant qu'un sort n'a pas été modifié dans la fenêtre des filtres
const MOLLY = ['Anti-rush', 'Post-plant'], INFO = ['Info', 'Retake'];
const GOALS = {
  '320b2a48-4d9b-a075-30f1-1f93a9b638fa': { Ability1: ['Anti-trap', ...MOLLY], Ability2: INFO }, // Sova
  '9f0d8ba9-4140-b941-57d3-a7ad57c6b417': { Ability1: MOLLY }, // Brimstone : Incendiary
  '707eab51-4836-f488-046a-cda6bf494859': { Grenade: MOLLY, Ability1: ['Execute', 'Retake'] }, // Viper : Snake Bite, Poison Cloud
  '1e58de9c-4950-5125-93e9-a0aee9f98746': { Grenade: MOLLY }, // Killjoy : Nanoswarm
  '601dbbe7-43ce-be57-2a40-4abd24953621': { Grenade: MOLLY, Ability2: INFO }, // KAY/O : FRAG/ment, ZERO/point
  'e370fa57-4757-3604-3648-499e1f642d3f': { Grenade: MOLLY }, // Gekko : Mosh Pit
  'f94c3b30-42be-e959-889c-5aa313dba261': { Ability2: MOLLY }, // Raze : Paint Shells
  'dade69b4-4f5a-8528-247b-219e5a1facd6': { Ability2: INFO } // Fade : Haunt
};
let goals = {}, colors = {}; // réglages : goals = { agent: { 'sort|côté': [{ name, label }] } }, voir filters.js
// Texte affiché quand il diffère de la valeur enregistrée dans les lineups
const GOAL_LABELS = { 'Anti-trap': 'Utility', 'Anti-rush': 'Damage' };
const asGoal = name => ({ name, label: GOAL_LABELS[name] || name });
// Filtres d'un sort pour un côté. Une intention présente dans les lineups mais inconnue ici (import) est ajoutée à la suite.
// Jusqu'à la 1.4.4, la liste était rangée sous le sort seul : elle sert aux deux côtés tant qu'ils n'ont pas la leur
function goalSet(slot, side = S.side) {
  const mine = goals[agent().uuid], own = mine?.[slot + '|' + side] || mine?.[slot] || (GOALS[agent().uuid]?.[slot] || []).map(asGoal);
  const used = new Set(data.filter(l => l.agent === agent().uuid && l.ab === slot && l.side === side && l.goal).map(l => l.goal));
  return [...own, ...[...used].filter(name => !own.some(g => g.name === name)).map(asGoal)];
}
const goalsFor = (slot, side) => goalSet(slot, side).map(g => g.name);
const goalLabel = (slot, name) => goalSet(slot).find(g => g.name === name)?.label || name;
const pool = () => data.filter(l => l.map === map().uuid && l.agent === agent().uuid && l.side === S.side);
// Une intention remplace le filtre de compétences : elle désigne déjà le sort
const list = () => pool().filter(l => (S.goal ? l.ab === S.goal.ab && l.goal === S.goal.name : !S.abs.size || S.abs.has(l.ab)) && (!S.fav || l.fav));
const unsorted = () => {
  const known = Object.fromEntries(agent().abilities.map(a => [a.slot, goalsFor(a.slot)]));
  return pool().filter(l => known[l.ab]?.length && !known[l.ab].includes(l.goal));
};
const el = (tag, attrs, parent) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return parent.appendChild(e);
};
// Sur la grande map, icônes et rebonds gardent leur taille à l'écran quel que soit le zoom
const zoomK = () => $('#map').viewBox.baseVal.width / 1024;
const scaleFor = node => node.closest('#map') ? zoomK() : 1;
function place(g) {
  const { x, y, off } = g.dataset, k = scaleFor(g);
  g.setAttribute('transform', `translate(${+x + off * k} ${y}) rotate(${-rot}) scale(${k}) translate(${-x} ${-y})`);
}
function rescale() {
  $$('#map .mk').forEach(place);
  $$('#map .dot').forEach(c => c.setAttribute('r', 6 * zoomK()));
}
const icon = (p, [x, y], url, color, r = 22, off = 0) => {
  const g = el('g', { class: 'm mk', 'data-x': x, 'data-y': y, 'data-off': off }, p);
  place(g);
  el('circle', { cx: x, cy: y, r, fill: '#10131c', stroke: color, 'stroke-width': 4 }, g);
  el('image', { href: url, x: x - r * .7, y: y - r * .7, width: r * 1.4, height: r * 1.4 }, g);
  return g;
};
// Trajectoire : départ, rebonds placés à la main, arrivée
// Cercles de la map, aux couleurs du thème : arrivées et départs (voir style.css et theme.js)
const MARK = 'var(--mark)', FROM = 'var(--from)';
// Trajectoires affichées ensemble : six couleurs distinctes, tirées du thème
const COLORS = [0, 1, 2, 3, 4, 5].map(i => `var(--l${i})`);
const line = (p, l, color = MARK) => {
  const via = l.via || [], pts = [l.start, ...via, ...(l.end ? [l.end] : [])];
  el('polyline', { points: pts.join(' '), fill: 'none', stroke: color, 'pointer-events': 'none', 'stroke-width': 3, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }, p);
  via.forEach(([x, y]) => el('circle', { class: 'dot', cx: x, cy: y, r: 6 * scaleFor(p), fill: color, 'pointer-events': 'none' }, p));
};
const base = svg => {
  svg.innerHTML = '';
  const m = map();
  const known = CALLOUTS[m.uuid] || {};
  const zones = (m.callouts || []).flatMap(c => {
    const r = c.regionName, s = c.superRegionName, own = known[s + '/' + r];
    if (own === null) return [];
    const type = r === 'Site' ? 'site' : r === 'Spawn' ? s : '';
    if (own) return [{ type, name: own[0], x: own[1], y: own[2] }];
    // Map ou zone absente de CALLOUTS : nom et position de l'API, en coordonnées de jeu (axes inversés sur la minimap)
    return [{ type, name: r === 'Site' ? s : r === 'Spawn' ? s.replace(' Side', '') + ' Spawn'
      : s === 'Mid' ? (/^(Top|Bottom)$/.test(r) ? r + ' Mid' : r) : s + ' ' + r,
      x: (c.location.y * m.xMultiplier + m.xScalarToAdd) * 1024, y: (c.location.x * m.yMultiplier + m.yScalarToAdd) * 1024 }];
  });
  const sp = zones.find(z => z.type === 'Attacker Side');
  rot = sp ? Math.round((90 - Math.atan2(sp.y - 512, sp.x - 512) * 180 / Math.PI) / 90) * 90 : 0;
  if (S.side === 'défense') rot += 180; // spawn attaquant en haut
  const world = el('g', { class: 'world', transform: `rotate(${rot} 512 512)` }, svg);
  el('image', { href: m.displayIcon, width: 1024, height: 1024 }, world);
  for (const { type, name, x, y } of zones) {
    const t = el('text', { x, y, transform: `rotate(${-rot} ${x} ${y})`, 'text-anchor': 'middle', 'dominant-baseline': 'middle',
      'font-size': type === 'site' ? 34 : 13, 'font-weight': 700, 'pointer-events': 'none', stroke: '#10131c', 'stroke-width': 3, 'paint-order': 'stroke',
      fill: type === 'Attacker Side' ? '#ff5a67' : type === 'Defender Side' ? '#7ee08a' : '#fff' }, world);
    t.textContent = name;
  }
  return world;
};
// Zoom à la molette et déplacement (clic droit ou molette enfoncée pendant l'édition)
const views = new Map();
function zoomable(box, key, editing, wrap) {
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'zoom'; }
  wrap.appendChild(box);
  const v = views.get(key) || { z: 1, x: 0, y: 0 }; views.set(key, v); box.v = v;
  const apply = () => box.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`;
  const clamp = () => {
    const ox = box.offsetLeft, oy = box.offsetTop;
    v.x = Math.min(-ox, Math.max(wrap.clientWidth - ox - box.offsetWidth * v.z, v.x));
    v.y = Math.min(-oy, Math.max(wrap.clientHeight - oy - box.offsetHeight * v.z, v.y));
    apply();
  };
  wrap.onwheel = e => {
    e.preventDefault();
    const r = wrap.getBoundingClientRect(), z = Math.min(8, Math.max(1, v.z * (e.deltaY < 0 ? 1.25 : .8)));
    const px = e.clientX - r.left - box.offsetLeft, py = e.clientY - r.top - box.offsetTop;
    v.x = px - (px - v.x) * z / v.z; v.y = py - (py - v.y) * z / v.z; v.z = z;
    if (z === 1) { v.x = v.y = 0; apply(); } else clamp();
  };
  let last;
  wrap.onpointerdown = e => {
    if (editing && e.button === 0) return;
    e.preventDefault(); last = [e.clientX, e.clientY]; wrap.setPointerCapture(e.pointerId);
  };
  wrap.onpointermove = e => {
    if (!last || v.z === 1) return;
    v.x += e.clientX - last[0]; v.y += e.clientY - last[1]; last = [e.clientX, e.clientY]; clamp();
  };
  wrap.onpointerup = () => last = null;
  wrap.oncontextmenu = e => e.preventDefault();
  if (!editing) wrap.ondblclick = () => { Object.assign(v, { z: 1, x: 0, y: 0 }); apply(); };
  apply();
  return wrap;
}
// Un screen avec ses ronds, positionnés en % pour suivre la taille de l'image
function shotView(img) {
  const box = document.createElement('div'); box.className = 'shot';
  const pic = box.appendChild(new Image()); pic.src = img.url;
  img.dots.forEach(d => box.appendChild(mark(d)));
  return box;
}
function shotTabs(imgs, redraw) {
  const nav = document.createElement('div'); nav.className = 'tabs';
  imgs.forEach((_, i) => {
    const b = nav.appendChild(document.createElement('button'));
    b.type = 'button'; b.textContent = tr('Screen {n}', { n: i + 1 }); b.className = i === shot ? 'on' : '';
    b.onclick = () => { shot = i; redraw(); };
  });
  return nav;
}


function render() {
  $('#mapCard').dataset.name = map().displayName; $('#agCard').dataset.name = agent().displayName;
  $('#mapCard').style.backgroundImage = `url(${map().listViewIcon})`;
  $('#agCard').style.backgroundImage = `url(${agent().displayIcon})`;
  $('#sub').textContent = [agent().displayName, (S.goal ? `${ability(S.goal.ab).displayName} (${goalLabel(S.goal.ab, S.goal.name)})` : agent().abilities.filter(a => S.abs.has(a.slot)).map(a => a.displayName).join(', ')) || tr('Toutes les compétences')].join(' · ');
  $$('[data-side]').forEach(b => b.classList.toggle('on', b.dataset.side === S.side));
  $('#fav').classList.toggle('on', S.fav);
  $('#abs').replaceChildren(...agent().abilities.map(a => {
    const b = document.createElement('button');
    b.innerHTML = `<img src="${a.displayIcon}">`; b.append(a.displayName); b.title = a.displayName;
    b.className = (S.goal ? S.goal.ab === a.slot : S.abs.has(a.slot)) ? 'on' : '';
    b.onclick = () => { S.goal = null; S.abs.delete(a.slot) || S.abs.add(a.slot); prefs.abs[key()] = [...S.abs]; remember(); reset(); };
    return b;
  }));
  drawGoalBar();
  drawHints();
  const svg = base($('#map'));
  const byStart = S.view === 'start';
  const lines = el('g', {}, svg), ends = el('g', {}, svg), groups = {};
  // Vue Arrivées : même arrivée et même sort. Vue Départs : départs au même endroit, à quelques pas près
  for (const l of list()) {
    const id = byStart
      ? Object.keys(groups).find(k => Math.hypot(groups[k][0].start[0]-l.start[0], groups[k][0].start[1]-l.start[1]) < 12) || String(l.start)
      : l.end + l.ab;
    (groups[id] ||= []).push(l);
  }
  if (pin && !groups[pin]) pin = null;
  const marks = {};
  const update = () => {
    lines.innerHTML = ends.innerHTML = '';
    for (const id in marks) marks[id].classList.toggle('dim', !!pin && id !== pin);
    const ls = groups[pin || hover] || [], far = l => byStart ? l.end : l.start;
    ls.forEach((l, i) => {
      const color = ls.length > 1 ? COLORS[i % COLORS.length] : MARK, path = el('g', {}, lines);
      line(path, l, color);
      // Seuls les points confondus sont décalés ; les autres restent à leur vraie place, quel que soit le zoom
      const same = ls.slice(0, i).filter(o => Math.hypot(far(o)[0]-far(l)[0], far(o)[1]-far(l)[1]) < 3).length;
      const g = icon(ends, far(l), byStart ? ability(l.ab)?.displayIcon : agent().displayIcon, color, byStart ? 19 : 22, same * 40);
      if (byStart) g.arrival = [l];
      // Survoler une extrémité fait ressortir sa trajectoire
      g.onmouseenter = () => [...lines.children].forEach(c => c.setAttribute('opacity', c === path ? 1 : .2));
      g.onmouseleave = () => [...lines.children].forEach(c => c.setAttribute('opacity', 1));
      el('title', {}, g).textContent = l.desc || ability(l.ab)?.displayName;
      g.onclick = e => { if (draft) return; e.stopPropagation(); openLineup(l); };
    });
  };
  for (const [id, ls] of Object.entries(groups)) {
    const at = byStart ? ls[0].start : ls[0].end, color = byStart ? FROM : MARK;
    const g = marks[id] = icon(svg, at, byStart ? agent().displayIcon : ability(ls[0].ab)?.displayIcon, color, 16);
    g.querySelector('circle').setAttribute('stroke-width', 3);
    if (!byStart) g.arrival = ls;
    const badge = (txt, dx, dy) => {
      const x = at[0] + dx, y = at[1] + dy;
      el('rect', { x: x - 10, y: y - 8, width: 20, height: 17, rx: 3, fill: '#0b0a10', stroke: color }, g);
      el('text', { x, y: y + 5, fill: '#fff', 'font-size': 13, 'font-weight': 700, 'text-anchor': 'middle' }, g).textContent = txt;
    };
    if (ls.length > 1) badge(ls.length, 15, -14);
    if (byStart) {
      // Petits logos des sorts disponibles depuis ce départ
      [...new Set(ls.map(l => l.ab))].slice(0, 2).forEach((ab, i) => {
        const x = at[0] + (i ? -14 : 14), y = at[1] + 13;
        el('rect', { x: x - 9, y: y - 9, width: 18, height: 18, rx: 5, fill: '#0b0a10', stroke: MARK }, g);
        el('image', { href: ability(ab)?.displayIcon, x: x - 7, y: y - 7, width: 14, height: 14 }, g);
      });
    } else {
      const shots = Math.max(...ls.map(l => l.shots || 1));
      if (shots > 1) badge('x' + shots, 15, 14);
    }
    // Une fois verrouillé, le survol des autres icônes ne change plus rien
    g.onmouseenter = () => { if (!pin) { hover = id; update(); } };
    g.onmouseleave = () => { if (!pin) { hover = null; update(); } };
    g.onclick = e => {
      if (draft) return;
      e.stopPropagation();
      if (ls.length === 1) { pin = hover = null; return openLineup(ls[0]); }
      pin = pin === id ? null : id; hover = pin ? null : id; update();
    };
  }
  svg.append(ends);
  update();
  if (draft?.start) line(svg, draft);
  if (draft?.start) icon(svg, draft.start, agent().displayIcon, '#ff5a67');
  $('#hint').textContent = draft ? tr(draft.start ? 'Maj+clic : ajouter un rebond. Clic : arrivée.' : 'Clique sur le départ')
    : prefs.creation ? tr('Clique sur la map pour placer ton départ (clic droit : annuler)')
    : list().length ? '' : tr('Aucune lineup pour ces filtres');
}
function goalButton(label, on, click) {
  const b = document.createElement('button');
  b.type = 'button'; b.append(Object.assign(document.createElement('span'), { textContent: label })); b.title = label; b.className = on ? 'on' : ''; b.onclick = click;
  return b;
}
function drawGoalBar() {
  $$('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === S.view));
  const all = pool().filter(l => !S.fav || l.fav);
  let num = 0;
  $('#goalBar').replaceChildren(...agent().abilities.filter(a => goalsFor(a.slot).length).map(a => {
    const row = document.createElement('div'); row.className = 'goalrow';
    const img = new Image(), buttons = document.createElement('div'); img.src = a.displayIcon; img.title = a.displayName;
    row.append(img, buttons);
    buttons.append(...goalSet(a.slot).map(({ name, label }) => {
      const on = S.goal?.ab === a.slot && S.goal.name === name, n = all.filter(l => l.ab === a.slot && l.goal === name).length;
      const b = goalButton(label, on, () => { S.goal = on ? null : { ab: a.slot, name }; reset(); });
      b.append(Object.assign(document.createElement('small'), { textContent: n }));
      b.disabled = !n && !on; b.dataset.goal = name; b.dataset.slot = a.slot; b.dataset.n = ++num;
      return b;
    }));
    buttons.style.setProperty('--cols', buttons.children.length === 4 ? 2 : Math.min(buttons.children.length, 3));
    return row;
  }));
  const n = unsorted().length;
  $('#sort').hidden = !n;
  $('#sort').textContent = tr('Trier {n} lineup{s} sans intention', { n, s: n > 1 ? 's' : '' });
  const edit = num ? tr('Modifier les filtres') : tr('Créer des filtres pour {agent}', { agent: agent().displayName });
  $('#goalEdit').title = edit; $('#goalEdit').setAttribute('aria-label', edit);
}
// Tri rapide : un clic sur l'intention enregistre et passe à la lineup suivante
let sorting = null;
function nextSort() {
  const l = data.find(o => o.id === sorting[0]);
  sorting.shift();
  if (l) open(l); else if (sorting.length) nextSort(); else close();
}
// L'intention est seulement affichée : elle se change avec « Modifier », ou pendant le tri rapide
function drawGoalPick() {
  const names = goalSet(cur.ab, cur.side), box = $('#goalPick'), now = names.find(g => g.name === cur.goal);
  box.hidden = !(sorting ? names.length : now);
  if (box.hidden) return;
  const h = document.createElement('h4');
  h.textContent = sorting ? tr('Intention · {n} après celle-ci', { n: sorting.length }) : tr('Intention');
  if (!sorting) return box.replaceChildren(h, Object.assign(document.createElement('p'), { className: 'wide', textContent: now.label }));
  box.replaceChildren(h, ...names.map(({ name, label }) => goalButton(label, cur.goal === name, async () => {
    cur.goal = name;
    await api.save(data);
    nextSort();
  })));
  box.append(Object.assign(goalButton(tr('Passer'), false, nextSort), { className: 'wide' }));
}
function reset() { pin = hover = null; draft = null; render(); }
// En jeu, la lineup choisie s'affiche dans le panneau compact ; en mode création ou hors du jeu, dans la grande vue
async function openLineup(l) {
  const { images, desc, pos, result } = l;
  if (prefs.creation || !await api.panel({ images, desc, pos, result, pageKey: keys.page && keyLabel(keys.page), title: ability(l.ab)?.displayName || '' })) return open(l);
  pin = hover = null; render();
}
function open(l) {
  cur = l; shot = 0; views.clear(); tab = l.images.length || !l.video ? 'image' : 'video';
  $('#del').textContent = tr('Supprimer'); sure = null;
  $('#home').hidden = true; $('#detail').hidden = $('#back').hidden = false;
  $$('header select, header [data-side], #abs, #fav, #add').forEach(e => e.hidden = true);
  $('#title').textContent = ability(l.ab)?.displayName; $('#desc').textContent = l.desc; drawGoalPick();
  const s = base($('#mini')); line(s, l);
  icon(s, l.start, agent().displayIcon, FROM, 30); icon(s, l.end, ability(l.ab)?.displayIcon, MARK, 22);
  $('#mini').toggleAttribute('hidden', !!l.pos);
  $('#posBox').replaceChildren();
  let zoom = null;
  for (const [url, name] of [[l.pos, 'Position'], [l.result, 'Résultat']]) if (url) {
    const p = $('#posBox').appendChild(new Image()); p.src = url; p.title = tr('{name} : agrandir / réduire', { name: tr(name) });
    p.onclick = () => (zoom = zoom === url ? null : url) ? $('#view').replaceChildren(zoomable(shotView({ url, dots: [] }), url)) : show();
  }
  show();
}
function show() {
  $$('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#star').textContent = tr(cur.fav ? '★ Retirer des favoris' : '☆ Ajouter aux favoris');
  if (tab === 'image' && cur.images.length === 2) {
    const pair = document.createElement('div'); pair.className = 'pair';
    pair.append(...cur.images.map(img => {
      const c = document.createElement('div'); c.className = 'crop';
      const box = shotView(img), pic = box.querySelector('img');
      zoomable(box, 'pair' + img.url, false, c);
      pic.onload = () => c.style.setProperty('--ar', pic.naturalWidth / pic.naturalHeight);
      return c;
    }));
    $('#view').replaceChildren(pair);
  } else if (tab === 'image' && cur.images.length) {
    $('#view').replaceChildren(zoomable(shotView(cur.images[shot]), cur.images[shot].url), ...(cur.images.length > 1 ? [shotTabs(cur.images, show)] : []));
  } else {
    const m = document.createElement(tab === 'video' && cur.video ? 'video' : 'span');
    if (m.tagName === 'VIDEO') { m.src = cur.video; m.controls = true; }
    else m.textContent = tr(tab === 'image' ? 'Pas d’image' : 'Pas de vidéo');
    $('#view').replaceChildren(m);
  }
}
function close() {
  sorting = null;
  $('#view').replaceChildren(); $('#home').hidden = false; $('#detail').hidden = $('#back').hidden = true;
  $$('header select, header [data-side], #abs, #fav, #add').forEach(e => e.hidden = false);
  render();
}
$('#map').onclick = e => {
  if (!draft) {
    if (!prefs.creation || pin) { pin = hover = null; return render(); }
    draft = {};
  }
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform($('#map .world').getScreenCTM().inverse());
  const pt = [Math.round(p.x), Math.round(p.y)];
  if (!draft.start) { draft.start = pt; draft.via = []; return render(); }
  if (e.shiftKey) { draft.via.push(pt); return render(); }
  draft.end = pt;
  // Arrivées dont l'icône est sous le clic, celle du dessus en premier : la nouvelle lineup reprendra la même
  draft.aimed = document.elementsFromPoint(e.clientX, e.clientY).map(n => n.closest('#map .mk')?.arrival?.find(l => l.id !== draft.id)).filter(Boolean);
  draft.snap = 9 * zoomK(); // arrivées masquées par la vue ou les filtres : environ la moitié de l’icône à l’écran
  openForm();
};
async function openForm() {
  // Nouvelle lineup : on reprend la plus ancienne capture en attente
  if (!draft.id && !draft.taken) {
    const c = (await api.captures())[0];
    if (c) Object.assign(draft, { images: c.aim.map(url => ({ url, dots: [] })), pos: c.pos, result: c.result, taken: true });
  }
  draft.images ||= [];
  if (!draft.id && S.goal) { draft.ab ||= S.goal.ab; draft.goal ||= S.goal.name; }
  draft.ab ||= S.abs.size === 1 ? [...S.abs][0] : '';
  const blank = () => ({ charges: null, bounces: null, moves: [] });
  if (!draft.techs) {
    // Description déjà au format habituel : les boutons la reprennent sans la réécrire
    const old = /^\s*(?:(jump\s*throw|crouch)\s*-\s*)?([0-3])\s*charges?(?:\s+([0-2])\s*(?:rebond|bounce)s?)?\s*$/i.exec(draft.desc || '');
    draft.techs = [old ? { charges: +old[2], bounces: old[3] === undefined ? null : +old[3], moves: old[1] ? [/crouch/i.test(old[1]) ? 'Crouch' : 'JumpThrow'] : [] } : blank()];
    draft.auto = old ? [draft.desc] : [];
  }
  while (draft.techs.length < 3) draft.techs.push(blank());
  // La partie générée a pu être écrite dans l'autre langue
  const written = (draft.desc || '').split('\n');
  draft.auto ||= draft.techs.map((t, i) => {
    const line = to => autoLine(t, i, draft.shots || 1, to);
    return [lang, 'fr', 'en'].map(line).find(s => s && written.some(l => l.startsWith(s))) ?? line(lang);
  });
  $('#dlg form').reset(); $('#dlg').returnValue = ''; shot = 0; views.clear(); dest = 'aim';
  $('#fAb').replaceChildren(...agent().abilities.map(a => new Option(a.displayName, a.slot)));
  $('#fAb').value = draft.ab;
  $('#fDesc').value = draft.desc || '';
  $('#fSide').value = draft.side || S.side;
  $('#fShots').value = draft.shots || Math.min(3, Math.max(1, draft.images.length));
  draft.images ||= [];
  $('#move').hidden = !draft.id;
  $('[data-pick=video]').classList.toggle('on', !!draft.video);
  drawChoices(); drawEditor(); $('#dlg').showModal();
}
const MOVES = ['JumpThrow', 'Crouch', 'Run', 'Clic droit'];
function techText(t, to = lang) {
  if (!t) return '';
  const n = (v, word) => v == null ? '' : `${v} ${tr(word, {}, to)}${v > 1 ? 's' : ''}`;
  return [t.moves.map(m => tr(m, {}, to)).join(' + '), [n(t.charges, 'charge'), n(t.bounces, 'rebond')].filter(Boolean).join(' ')].filter(Boolean).join(' - ');
}
function autoLine(t, i, n, to) {
  const text = i < n ? techText(t, to) : '';
  return text && n > 1 ? `${i + 1} : ${text}` : text;
}
// Met à jour la partie générée de chaque ligne en gardant ce qui a été ajouté à la main
function syncDesc() {
  const box = $('#fDesc'), lines = box.value ? box.value.split('\n') : [];
  draft.techs.forEach((t, i) => {
    const next = autoLine(t, i, +$('#fShots').value), old = draft.auto[i] || '';
    if (next === old) return;
    const j = old ? lines.findIndex(l => l.startsWith(old)) : -1;
    if (j >= 0) {
      lines[j] = (next + lines[j].slice(old.length)).trimStart();
      if (!lines[j]) lines.splice(j, 1);
    } else if (next) lines.splice(i, 0, next);
    draft.auto[i] = next;
  });
  box.value = lines.join('\n');
}
function choice(label, on, click) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = label; b.className = on ? 'on' : '';
  b.onclick = () => { click(); syncDesc(); drawChoices(); };
  return b;
}
// Charges et rebonds n'existent que pour les deux flèches de Sova
const SOVA = '320b2a48-4d9b-a075-30f1-1f93a9b638fa';
const isArrow = slot => agent().uuid === SOVA && ['', 'Ability1', 'Ability2'].includes(slot);
function drawChoices() {
  $('#abPick').replaceChildren(...agent().abilities.map(a => {
    const b = choice('', $('#fAb').value === a.slot, () => {
      $('#fAb').value = a.slot;
      if (!isArrow(a.slot)) draft.techs.forEach(t => { t.charges = t.bounces = null; });
    });
    const img = new Image(); img.src = a.displayIcon; b.append(img, a.displayName);
    return b;
  }));
  const names = goalSet($('#fAb').value, $('#fSide').value), title = document.createElement('h4');
  title.textContent = tr('Intention');
  $('#goalForm').hidden = !names.length;
  $('#goalForm').replaceChildren(title, ...names.map(({ name, label }) => goalButton(label, draft.goal === name, () => { draft.goal = draft.goal === name ? undefined : name; drawChoices(); })));
  // Un bloc de boutons par tir ; recliquer sur une valeur la retire
  const n = +$('#fShots').value;
  const row = (...items) => { const d = document.createElement('div'); d.className = 'tabs'; d.style.marginBottom = '4px'; d.append(...items); return d; };
  const arrow = isArrow($('#fAb').value);
  $('#tech').replaceChildren(...draft.techs.slice(0, n).flatMap((t, i) => {
    const numbers = (title, key, max) => [Object.assign(document.createElement('span'), { textContent: title }),
      ...Array.from({ length: max + 1 }, (_, v) => choice(v, t[key] === v, () => t[key] = t[key] === v ? null : v))];
    return [...(n > 1 ? [Object.assign(document.createElement('b'), { textContent: tr('Tir {n}', { n: i + 1 }) })] : []),
      // Des valeurs déjà enregistrées pour un autre sort restent affichées, pour pouvoir les retirer
      ...(arrow || t.charges != null || t.bounces != null ? [row(...numbers(tr('Charges'), 'charges', 3)), row(...numbers(tr('Rebonds'), 'bounces', 2))] : []),
      Object.assign(row(...MOVES.map(m => choice(tr(m), t.moves.includes(m), () => t.moves = t.moves.includes(m) ? t.moves.filter(x => x !== m) : [...t.moves, m]))), { className: 'tabs moves' })];
  }));
}
$('#fSide').onchange = drawChoices; // les filtres dépendent du côté
$('#fShots').onchange = () => { syncDesc(); drawChoices(); };
$('#dlg form').onsubmit = e => {
  if (e.submitter?.value === 'ok' && !$('#fAb').value) {
    e.preventDefault();
    $('#abPick').style.outline = '2px solid #ff4655';
    setTimeout(() => $('#abPick').style.outline = '', 1200);
  }
};
function drawEditor() {
  shot = Math.max(0, Math.min(shot, draft.images.length - 1));
  const single = dest !== 'aim'; // position et résultat : une seule image, sans repère
  const img = single ? draft[dest] && { url: draft[dest], dots: [] } : draft.images[shot];
  $$('[data-dest]').forEach(b => b.classList.toggle('on', b.dataset.dest === dest));
  $('#thumbs').hidden = $('#size').parentElement.hidden = single;
  $('#thumbs').replaceChildren(shotTabs(draft.images, drawEditor));
  $('#rmImg').hidden = !img;
  if (!img) return $('#editor').replaceChildren(tr({ pos: 'Ctrl+V pour coller ta position (sinon la map sera affichée)', result: 'Ctrl+V pour coller le résultat final (facultatif)' }[dest] || 'Aucun screen pour l’instant'));
  const box = shotView(img);
  if (single) return $('#editor').replaceChildren(zoomable(box, img.url));
  if (draft.images.length === 2) box.classList.add('guide');
  let from, hit, preview;
  const shape = e => {
    const r = box.getBoundingClientRect(), clamp = v => Math.min(100, Math.max(0, v));
    const pc = ([x, y]) => [clamp((x - r.left) / r.width * 100), clamp((y - r.top) / r.height * 100)];
    const a = pc(from), b = pc([e.clientX, e.clientY]);
    return Math.abs(e.clientX - from[0]) >= Math.abs(e.clientY - from[1])
      ? { t: 'h', x: Math.min(a[0], b[0]), y: a[1], len: Math.abs(b[0] - a[0]) }
      : { t: 'v', x: a[0], y: Math.min(a[1], b[1]), len: Math.abs(b[1] - a[1]) };
  };
  const dragged = e => Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6;
  box.onpointerdown = e => {
    if (e.button) return;
    e.preventDefault();
    from = [e.clientX, e.clientY]; hit = [...box.querySelectorAll('i')].indexOf(e.target);
    box.setPointerCapture(e.pointerId);
  };
  box.onpointermove = e => {
    if (!from) return;
    preview?.remove();
    if (dragged(e)) preview = box.appendChild(mark({ ...shape(e), z: box.v.z }));
  };
  box.onpointerup = e => {
    if (!from) return;
    if (dragged(e)) img.dots.push({ ...shape(e), z: box.v.z });
    else if (hit >= 0) img.dots.splice(hit, 1);
    else {
      const r = box.getBoundingClientRect();
      img.dots.push({ x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100, r: $('#size').value / box.v.z, z: box.v.z });
    }
    from = null; drawEditor();
  };
  $('#editor').replaceChildren(zoomable(box, 'edit' + img.url, true));
}
function addImage(url) {
  if (dest !== 'aim') draft[dest] = url;
  else {
    draft.images.push({ url, dots: [] }); shot = draft.images.length - 1;
    if (!draft.id) { $('#fShots').value = Math.min(3, draft.images.length); syncDesc(); drawChoices(); }
  }
  drawEditor();
}
$$('[data-dest]').forEach(b => b.onclick = () => { dest = b.dataset.dest; drawEditor(); });
document.addEventListener('paste', async e => {
  if (!$('#dlg').open) return;
  const item = [...e.clipboardData.items].find(i => i.type.startsWith('image/'));
  if (!item) return;
  e.preventDefault();
  addImage(await api.paste(await item.getAsFile().arrayBuffer()));
});
$('#rmImg').onclick = () => { if (dest !== 'aim') draft[dest] = ''; else draft.images.splice(shot, 1); drawEditor(); };
$('#move').onclick = () => { draft.ab = $('#fAb').value; draft.desc = $('#fDesc').value; draft.side = $('#fSide').value; draft.shots = +$('#fShots').value; $('#dlg').close('move'); };
$('#edit').onclick = () => { draft = structuredClone(cur); openForm(); };
$('#dlg').onclose = async () => {
  const action = $('#dlg').returnValue, editing = !!draft.id;
  if (action === 'move') { draft.start = draft.end = null; return close(); }
  if (action === 'ok') {
    const ab = $('#fAb').value, gap = o => Math.hypot(o.end[0]-draft.end[0], o.end[1]-draft.end[1]);
    // Une arrivée d'un autre sort n'est pas reprise : les deux icônes seraient l'une sur l'autre
    const near = draft.aimed?.find(o => o.ab === ab)
      || data.filter(o => o.id !== draft.id && o.map === map().uuid && o.agent === agent().uuid && o.ab === ab && gap(o) < (draft.snap || 0)).sort((a, b) => gap(a) - gap(b))[0];
    if (near) draft.end = near.end;
    const l = { map: map().uuid, agent: agent().uuid, side: S.side, ...draft,
      id: draft.id || Date.now(), ab: $('#fAb').value, desc: $('#fDesc').value, side: $('#fSide').value, shots: +$('#fShots').value };
    S.side = l.side;
    if (!goalsFor(l.ab, l.side).includes(l.goal)) delete l.goal;
    // La lineup enregistrée doit rester visible
    if (S.goal && (l.ab !== S.goal.ab || l.goal !== S.goal.name)) S.goal = null;
    l.techs = l.techs.slice(0, l.shots); delete l.auto; delete l.tech;
    delete l.title; delete l.image; delete l.snap; delete l.aimed; delete l.taken; if (!l.result) delete l.result;
    (prefs.lastAb ||= {})[l.agent] = l.ab;
    const i = data.findIndex(o => o.id === l.id);
    if (i < 0) data.push(l); else data[i] = l;
    if (editing) cur = l;
    await api.save(data);
    remember();
    if (draft.taken) await api.consume();
  }
  draft = null; pin = hover = null;
  if (editing) open(cur); else render();
};
$$('[data-pick]').forEach(b => b.onclick = async () => {
  const url = await api.pick(b.dataset.pick);
  if (!url) return;
  if (b.dataset.pick === 'image') addImage(url);
  else { draft.video = url; b.classList.add('on'); }
});
$$('[data-side]').forEach(b => b.onclick = () => { S.side = b.dataset.side; if (S.goal && !goalsFor(S.goal.ab).includes(S.goal.name)) S.goal = null; $('#map').setAttribute('viewBox', '0 0 1024 1024'); reset(); });
$$('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; show(); });
$$('[data-view]').forEach(b => b.onclick = () => { S.view = prefs.view = b.dataset.view; remember(); reset(); });
$('#sort').onclick = () => { sorting = unsorted().map(l => l.id); nextSort(); };
// À la fermeture de l'overlay, l'intention est remise à zéro pour ne pas retomber sur un vieux filtre
api.onHide(() => { if (S.goal) { S.goal = null; if (!$('#home').hidden) render(); } });
$('#fav').onclick = () => { S.fav = !S.fav; reset(); };
// Mode création : un clic sur la map démarre une lineup, les touches de capture sont actives en jeu
function showMode() {
  $('#add').textContent = '✎';
  $('#add').title = tr(prefs.creation ? 'Mode création activé' : 'Mode création désactivé');
  $('#add').classList.toggle('on', !!prefs.creation);
  api.setCreation(!!prefs.creation);
}
$('#add').onclick = () => { prefs.creation = !prefs.creation; remember(); showMode(); reset(); };
function cancelDraft() { draft = null; render(); }
// Échap recule d'un cran : tracé en cours, lineup ouverte (comme « Retour »), puis arrivée verrouillée
document.addEventListener('keydown', e => { if (e.key !== 'Escape' || e.repeat || $('dialog[open]')) return;
  if (!$('#picker').hidden) $('#picker').hidden = true; else if (draft) cancelDraft(); else if (!$('#detail').hidden) close(); else if (pin) { pin = hover = null; render(); } });
// Raccourcis de filtres, sur la map seulement ; `keys` vient de main.js (voir keys.js)
let keys = mergeKeys();
function setKeys(k) { keys = k; $('#hide').title = tr('Masquer ({key})', { key: keyLabel(keys.overlay) }); drawHints(); }
function hint(button, id) {
  button?.querySelector('kbd')?.remove();
  if (button && keys[id]) button.append(Object.assign(document.createElement('kbd'), { textContent: keyLabel(keys[id]) }));
}
// Rappelle chaque touche sur son bouton ; pour les bascules, sur le choix vers lequel elle mène
function drawHints() {
  $$('#goalBar [data-goal]').forEach(b => hint(b, 'goal:' + b.dataset.n));
  $$('[data-view]').forEach(b => hint(b, b.dataset.view === S.view ? '' : 'view'));
  $$('[data-side]').forEach(b => hint(b, b.dataset.side === S.side ? '' : 'side'));
  $('#fav').title = tr('Favoris') + (keys.fav ? ` (${keyLabel(keys.fav)})` : '');
}
document.addEventListener('keydown', e => {
  if (e.repeat || draft || $('#home').hidden || !$('#picker').hidden || $('dialog[open]') || e.target.closest?.('input,textarea,select')) return;
  const key = keyOf(e), id = key && SHORTCUTS.find(s => !s.global && keys[s.id] === key)?.id;
  if (!id) return;
  e.preventDefault();
  filter(id);
});
function filter(id) {
  const target = id === 'view' ? `[data-view]:not(.on)` : id === 'side' ? `[data-side]:not(.on)` : id === 'fav' ? '#fav' : `#goalBar [data-n="${id.slice(5)}"]`;
  $(target)?.click(); // un filtre sans lineup est désactivé : la touche ne fait rien
}
// Vignette de la map en jeu : main.js demande à l'afficher (sans id) ou à changer un filtre, on lui renvoie la map à jour
api.onMap(id => {
  if (!maps) return;
  if (!draft && !$('dialog[open]')) { // une lineup en cours d'édition n'est jamais perdue
    $('#picker').hidden = true;
    if (!$('#detail').hidden) close();
    if (id) filter(id); else { $('#map').setAttribute('viewBox', '0 0 1024 1024'); reset(); }
  }
  api.mapView(mapView());
});
function mapView() {
  const chip = (id, label, on, off) => ({ key: keys[id] && keyLabel(keys[id]), label, on, off });
  const buttons = $$('#goalBar [data-goal]'), label = b => goalLabel(b.dataset.slot, b.dataset.goal);
  // Même nom sur deux sorts : l'icône du sort les distingue
  const icon = b => buttons.filter(o => label(o) === label(b)).length > 1 ? { icon: ability(b.dataset.slot).displayIcon } : {};
  return {
    svg: $('#map').innerHTML, vars: Object.fromEntries(['--mark', '--from', '--ac', '--turn', '--tint', ...COLORS.map(c => c.slice(4, -1))].map(v => [v, getComputedStyle(document.documentElement).getPropertyValue(v)])), name: map().displayName, sub: $('#sub').textContent, empty: !list().length,
    help: (keys.mod ? tr('{key} + touche · ', { key: keyLabel(keys.mod) }) : '') + tr('{key} : choisir', { key: keyLabel(keys.overlay) }),
    modes: [chip('view', tr(S.view === 'start' ? 'Départs' : 'Arrivées'), true), chip('side', tr(S.side === 'défense' ? 'Défense' : 'Attaque'), true), chip('fav', tr('Favoris'), S.fav)],
    goals: buttons.map(b => ({ ...chip('goal:' + b.dataset.n, `${label(b)} ${b.querySelector('small').textContent}`, b.classList.contains('on'), b.disabled), ...icon(b) }))
  };
}
// Clic droit : annule le point en cours, sinon recentre la map
$('#map').oncontextmenu = e => {
  e.preventDefault();
  if (draft) return cancelDraft();
  $('#map').setAttribute('viewBox', '0 0 1024 1024'); rescale();
};
$('#mapSel').onchange = () => { restore(); $('#map').setAttribute('viewBox', '0 0 1024 1024'); reset(); };
function picker(kind) {
  const isMap = kind === 'map', sel = $(isMap ? '#mapSel' : '#agSel');
  $('#pTitle').textContent = tr(isMap ? 'Choisir une map' : 'Choisir un agent');
  $('#grid').className = isMap ? '' : 'ag';
  $('#grid').replaceChildren(...(isMap ? maps : agents).map(x => {
    const b = document.createElement('button');
    b.textContent = x.displayName;
    b.style.backgroundImage = `url(${isMap ? x.splash : x.displayIcon})`;
    const has = data.some(l => isMap ? l.map === x.uuid : l.agent === x.uuid && l.map === map().uuid);
    b.className = x.uuid === sel.value ? 'on' : has ? '' : 'empty';
    b.onclick = () => { sel.value = x.uuid; $('#picker').hidden = true; sel.onchange(); };
    return b;
  }));
  $('#picker').hidden = false; $('#picker').dataset.kind = kind;
}
$$('[data-pick-list]').forEach(b => b.onclick = () => picker(b.dataset.pickList));
$('#pClose').onclick = () => $('#picker').hidden = true;
// Un clic à côté ferme le choix de map ou d'agent. Sur la map ou le bouton qui l'a ouvert, il ne fait rien d'autre
document.addEventListener('click', e => {
  if ($('#picker').hidden || e.target.closest('#picker')) return;
  $('#picker').hidden = true;
  if (e.target.closest(`#map, [data-pick-list="${$('#picker').dataset.kind}"]`)) e.stopPropagation();
}, true);
// Zoom à la molette, déplacement à la souris, double-clic pour recentrer
const svgMap = $('#map'), box = () => svgMap.viewBox.baseVal;
let drag, moved;
svgMap.addEventListener('wheel', e => {
  e.preventDefault();
  const v = box(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svgMap.getScreenCTM().inverse());
  const k = Math.min(1024, Math.max(128, v.width * (e.deltaY > 0 ? 1.15 : .87))) / v.width;
  svgMap.setAttribute('viewBox', `${p.x - (p.x - v.x) * k} ${p.y - (p.y - v.y) * k} ${v.width * k} ${v.height * k}`);
  rescale();
}, { passive: false });
svgMap.onpointerdown = e => { drag = [e.clientX, e.clientY]; moved = false; };
window.addEventListener('pointerup', () => drag = null);
svgMap.onpointermove = e => {
  if (!drag) return;
  const dx = e.clientX - drag[0], dy = e.clientY - drag[1];
  if (!moved && Math.hypot(dx, dy) < 5) return;
  moved = true; drag = [e.clientX, e.clientY];
  const v = box(), k = 1 / svgMap.getScreenCTM().a;
  v.x -= dx * k; v.y -= dy * k;
};
svgMap.addEventListener('click', e => { if (moved) e.stopPropagation(); }, true);
svgMap.ondblclick = () => { if (!draft && !prefs.creation) { svgMap.setAttribute('viewBox', '0 0 1024 1024'); rescale(); } };
let pending = 0, wipe = false;
function showCaptures(n) {
  pending = n; wipe = false;
  $('#caps').hidden = !n;
  $('#caps').textContent = tr('📷 {n} lineup(s) capturée(s) · Vider', { n });
}
api.onCaptures(showCaptures);
api.captures().then(q => showCaptures(q.length));
$('#caps').onclick = async () => {
  if (!wipe) { wipe = true; $('#caps').textContent = tr('Confirmer : supprimer {n} capture(s)', { n: pending }); return; }
  await api.clearCaptures();
};
$('#dlg').onkeydown = e => { if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); $('#dlg form').requestSubmit($('#dlg [value=ok]')); } };
// Barre de progression : largeur et texte « 45 % · 54 / 120 Mo »
function drawBar(bar, text, label, done, total) {
  const percent = total ? Math.min(100, Math.floor(done / total * 100)) : 0, mo = n => Math.round(n / 1e6);
  $(bar).hidden = false; $(bar).setAttribute('aria-valuenow', percent); $(bar + ' span').style.width = percent + '%';
  $(text).textContent = total ? `${label} ${percent} % · ${mo(done)} / ${mo(total)} ${tr('Mo')}` : label;
}
api.onProgress((kind, done, total) => {
  if (kind === 'update') drawBar('#newsBar', '#newsText', tr('Téléchargement…'), done, total);
  else if (moving) drawBar('#shareBar', '#shareText', tr(kind === 'export' ? 'Export…' : 'Import…'), done, total);
});
// Une nouvelle version existe : une popup l'annonce, sans bloquer la map. Rien ne se télécharge ni ne s'installe sans son bouton.
// Fermée, elle revient au prochain lancement
let updating = false, moving = false; // téléchargement de la mise à jour, export ou import en cours
api.onUpdate(version => {
  if (updating) return;
  $('#newsText').textContent = tr('La version {version} est prête à être téléchargée. L’application redémarre ensuite toute seule.', { version });
  $('#news').hidden = sessionStorage.getItem('news') === version;
  $('#newsClose').onclick = () => { $('#news').hidden = true; sessionStorage.setItem('news', version); };
});
$('#newsGo').onclick = async () => {
  const lock = on => { updating = on; $('#newsGo').hidden = $('#newsClose').hidden = on; };
  lock(true); drawBar('#newsBar', '#newsText', tr('Téléchargement…'), 0, 0);
  try { await api.downloadUpdate(); }
  catch { lock(false); $('#newsBar').hidden = true; $('#newsText').textContent = tr('Téléchargement impossible. Vérifie ta connexion, puis réessaie.'); return; }
  drawBar('#newsBar', '#newsText', '', 1, 1);
  // Le redémarrage n'interrompt ni une lineup en cours de création ni un export
  while (draft || moving || $('#sure').open) { $('#newsText').textContent = tr('Mise à jour prête. L’application redémarrera quand tu auras fini ce que tu fais.'); await new Promise(r => setTimeout(r, 300)); }
  $('#newsText').textContent = tr('Installation… L’application redémarre.');
  api.installUpdate();
};
// Export et import peuvent durer : le bouton indique que c'est en cours, puis le résultat s'affiche
// Erreur venue de main.js, sans le préfixe ajouté par Electron
const cause = e => tr(e.message.replace(/^Error invoking remote method '\w+': (Error: )?/, ''));
// Popup de l'app, à la place des fenêtres Windows. 'sure' demande Annuler ou Confirmer et rend vrai seulement avec Confirmer ;
// 'info' et 'error' n'ont que OK. Échap ferme
function popup(title, text, kind = 'info') {
  $('#sureTitle').textContent = title; $('#sureText').textContent = text;
  $('#sure').dataset.kind = kind; $('#sureNo').hidden = kind !== 'sure'; $('#sureYes').textContent = kind === 'sure' ? tr('Confirmer') : 'OK';
  return new Promise(done => {
    let ok = false;
    $('#sureYes').onclick = () => { ok = true; $('#sure').close(); };
    $('#sureNo').onclick = () => $('#sure').close();
    $('#sure').onclose = () => done(ok);
    $('#sure').showModal();
  });
}
// `run` rend [titre, texte] à afficher, ou rien si l'utilisateur a annulé
async function transfer(button, busy, failed, run) {
  const label = button.textContent;
  const all = [$('#exp'), $('#imp'), $('#bRestore')]; all.forEach(b => b.disabled = true); button.textContent = busy; moving = true;
  let message;
  try { message = await run(); }
  catch (e) { message = [failed, cause(e), 'error']; }
  button.textContent = label; all.forEach(b => b.disabled = false); moving = false; $('#shareBar').hidden = true; $('#shareText').textContent = '';
  if (message) popup(...message);
}
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
$('#exp').onclick = () => transfer($('#exp'), tr('Export…'), tr('Export impossible'), async () => {
  const r = await api.exportAll(data);
  return r && [tr('Export terminé'), tr('{what} dans le fichier ({size} Mo).', { what: plural(r.count, 'lineup'), size: Math.max(1, Math.round(r.size / 1e6)) }) + (r.missing ? '\n' + tr('{what} introuvable{s} sur le disque.', { what: plural(r.missing, 'image'), s: r.missing > 1 ? 's' : '' }) : '')];
});
$('#imp').onclick = () => transfer($('#imp'), tr('Import…'), tr('Import impossible'), async () => {
  const r = await api.importAll();
  if (!r) return;
  if (r.added) { adopt(r.all); draft = null; $('#options').close(); close(); }
  return [tr('Import terminé'), tr('{what} ajoutée{s}, {skipped} déjà présente{s2}.', { what: plural(r.added, 'lineup'), s: r.added > 1 ? 's' : '', skipped: r.skipped, s2: r.skipped > 1 ? 's' : '' })];
});
$('#agSel').onchange = () => { restore(); reset(); };
$('#back').onclick = close;
$('#star').onclick = async () => { cur.fav = !cur.fav; await api.save(data); show(); };
let sure;
$('#del').onclick = async () => {
  if (sure !== cur.id) { sure = cur.id; $('#del').textContent = tr('Confirmer la suppression'); return; }
  data = data.filter(l => l !== cur); await api.save(data); $('#del').textContent = tr('Supprimer'); pin = hover = null; close();
};
// Remet les lineups au format actuel, dont celles créées avec la première version
function adopt(list) {
  data = list;
  data.forEach(toOneSide);
  data.forEach(l => l.images ||= l.image ? [{ url: l.image, dots: [] }] : []);
}
(async () => {
  try {
    ({ goals = {}, colors = {} } = await api.settings());
    applyColors(colors);
    const get = async u => (await (await fetch('https://valorant-api.com/v1/' + u)).json()).data;
    const [m, a] = await Promise.all([get('maps'), get('agents?isPlayableCharacter=true&language=' + (lang === 'en' ? 'en-US' : 'fr-FR'))]);
    const byName = (x, y) => x.displayName.localeCompare(y.displayName);
    maps = m.filter(x => x.displayIcon && x.tacticalDescription).sort(byName);
    agents = a.sort(byName);
    agents.forEach(x => x.abilities = x.abilities.filter(b => b.slot !== 'Passive' && b.displayIcon));
    adopt(await api.load());
    $('#mapSel').append(...maps.map(x => new Option(x.displayName, x.uuid)));
    $('#agSel').append(...agents.map(x => new Option(x.displayName, x.uuid)));
    choose('#mapSel', prefs.map); choose('#agSel', prefs.agent[map().uuid]); restore();
    setKeys(await api.keys());
    showMode();
    render();
  } catch (e) { $('#hint').textContent = tr('Chargement impossible : {error}', { error: e.message }); }
})();

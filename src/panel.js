// Vignette affichée par-dessus le jeu, en deux pages : d'abord la position et le résultat, puis la visée.
// Page de visée : zoom sur les repères de chaque tir, et screens entiers dessous.
// Tous les tirs sont visibles en même temps, pour les enchaîner sans rien toucher.
const WIDTH = .26, ZOOM = 3; // part de la largeur de l'écran (voir panelBounds dans main.js) et agrandissement par rapport au jeu
// Zone à montrer, en pixels : centrée sur les repères (sur le viseur s'il n'y en a pas), moins agrandie s'ils ne tiennent pas
function frame(dots, w, h, screenW, ratio) {
  const screenH = screenW / ratio, xs = [], ys = [];
  for (const d of dots) {
    const x = d.x / 100 * screenW, y = d.y / 100 * screenH;
    if (d.t) { xs.push(x, x + (d.t === 'h' ? d.len / 100 * screenW : 0)); ys.push(y, y + (d.t === 'v' ? d.len / 100 * screenH : 0)); }
    else { const r = d.r / 200 * screenW; xs.push(x - r, x + r); ys.push(y - r, y + r); }
  }
  if (!xs.length) { xs.push(screenW / 2); ys.push(screenH / 2); }
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.max(w / screenW, Math.min(ZOOM, w / (x1 - x0) / 1.3, h / (y1 - y0) / 1.3));
  const at = (mid, size, full) => Math.min(Math.max(0, mid * k - size / 2), Math.max(0, full * k - size));
  return { width: screenW * k, height: screenH * k, x: at((x0 + x1) / 2, w, screenW), y: at((y0 + y1) / 2, h, screenH) };
}
// Consignes de chaque screen : « 1 : … » et « 2 : … » vont sur le tir correspondant, le reste sous les images.
// Des tirs qui partagent le même repère n'ont qu'un screen : les étapes en trop restent ensemble sous le dernier
function captions(desc, n) {
  const shots = Array.from({ length: n }, () => []), rest = [], seen = new Set();
  const lines = (desc || '').split('\n').filter(s => s.trim()), step = s => /^\s*([1-9])\s*:\s*(.*)$/.exec(s);
  const numbered = n > 1 || lines.filter(step).length > 1;
  for (const s of lines) {
    const m = numbered && step(s);
    if (m && !seen.has(m[1])) { seen.add(m[1]); shots[Math.min(m[1], n) - 1].push(`${m[1]} · ${m[2]}`); } else rest.push(s);
  }
  if (n > 1) shots.forEach((s, i) => { if (!s.length) s.push(`${i + 1} · `); });
  else if (!shots[0].length && rest.length) shots[0].push(rest.shift());
  return { shots, rest: rest.join('\n') };
}
const load = url => new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = url; });
const add = (parent, tag, props) => parent.appendChild(Object.assign(document.createElement(tag), props));
let last = 0;
async function draw({ images, desc, title, pos, result, pageKey }) {
  const me = ++last, panel = Object.assign(document.createElement('div'), { className: 'page' });
  const [pics, places] = await Promise.all([Promise.all(images.map(i => load(i.url))), Promise.all([pos, result].map(u => u ? load(u) : null))]);
  if (me !== last) return; // une autre lineup a été choisie entre-temps
  const n = images.length, text = captions(desc, n || 1);
  const w = innerWidth - 4, h = Math.round(w * [.64, .64, .45, .34][Math.min(n, 3)]), fulls = document.createElement('div');
  fulls.className = 'fulls';
  images.forEach((img, i) => {
    const zoom = add(panel, 'div', { className: 'zoom' }); zoom.style.height = h + 'px';
    if (pics[i]) {
      const f = frame(img.dots || [], w, h, innerWidth / WIDTH, pics[i].naturalWidth / pics[i].naturalHeight);
      const shot = add(zoom, 'div', { className: 'shot' });
      Object.assign(shot.style, { width: f.width + 'px', left: -f.x + 'px', top: -f.y + 'px' });
      shot.append(pics[i], ...(img.dots || []).map(d => mark({ ...d, z: 1 })));
      const full = add(fulls, 'div', { className: 'full' });
      full.append(pics[i].cloneNode());
      Object.assign(add(full, 'b').style, { left: f.x / f.width * 100 + '%', top: f.y / f.height * 100 + '%', width: w / f.width * 100 + '%', height: h / f.height * 100 + '%' });
      if (n > 1) add(full, 'span', { textContent: i + 1 });
    }
    for (const caption of text.shots[i]) add(panel, 'p', { textContent: caption, className: caption.length > 32 ? 'long' : '' });
  });
  panel.append(fulls);
  const foot = add(panel, 'footer');
  const extra = [...(n ? [] : text.shots[0]), text.rest].filter(Boolean).join('\n');
  if (extra) add(foot, 'div', { textContent: extra });
  const other = name => places.some(Boolean) && pageKey ? ` · ${pageKey} : ${tr(name)}` : '';
  add(foot, 'small', { textContent: title + other('position') });
  const pages = [panel];
  if (places.some(Boolean)) {
    const where = Object.assign(document.createElement('div'), { className: 'page' });
    places.forEach((pic, i) => {
      if (!pic) return;
      add(where, 'div', { className: 'full' }).append(pic);
      add(where, 'p', { textContent: tr(['Position', 'Résultat'][i]), className: 'long' });
    });
    add(add(where, 'footer'), 'small', { textContent: title + other('visée') });
    panel.hidden = true; pages.unshift(where);
  }
  document.querySelector('#panel').replaceChildren(...pages);
  api.panelReady();
}
api.onPanel(draw);
api.onPage(() => { const pages = document.querySelectorAll('.page'); if (pages.length > 1) pages.forEach(p => p.hidden = !p.hidden); });

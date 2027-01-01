// Vignette d'une lineup par-dessus le jeu, en deux pages : d'abord la position et le résultat, puis la visée.
// Page de visée : zoom sur les repères de chaque tir, et screens entiers dessous.
// Tous les tirs sont visibles en même temps, pour les enchaîner sans rien toucher.
import { tr } from '../shared/i18n';
import type { Mark, PanelContent, Shot } from '../shared/types';
import { $, $$, make } from './dom';
import { mark } from './mark';
import { applyColors } from './theme';
import { translatePage } from './translate';

const WIDTH = 0.26; // part de la largeur de l'écran (voir panelBounds dans main.ts)
const ZOOM = 3; // agrandissement par rapport au jeu
/** Hauteur de chaque zoom, par rapport à sa largeur, selon le nombre de tirs. */
const HEIGHTS = [0.64, 0.64, 0.45, 0.34];

interface Frame {
  width: number;
  height: number;
  x: number;
  y: number;
}
/** Zone à montrer, en pixels : centrée sur les repères (sur le viseur s'il n'y en a pas), moins agrandie s'ils ne tiennent pas. */
function frame(dots: Mark[], w: number, h: number, screenW: number, ratio: number): Frame {
  const screenH = screenW / ratio;
  const xs: number[] = [];
  const ys: number[] = [];
  for (const d of dots) {
    const x = (d.x / 100) * screenW;
    const y = (d.y / 100) * screenH;
    if (d.t) {
      xs.push(x, x + (d.t === 'h' ? (d.len / 100) * screenW : 0));
      ys.push(y, y + (d.t === 'v' ? (d.len / 100) * screenH : 0));
    } else {
      const r = (d.r / 200) * screenW;
      xs.push(x - r, x + r);
      ys.push(y - r, y + r);
    }
  }
  if (!xs.length) {
    xs.push(screenW / 2);
    ys.push(screenH / 2);
  }
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.max(w / screenW, Math.min(ZOOM, w / (x1 - x0) / 1.3, h / (y1 - y0) / 1.3));
  const at = (mid: number, size: number, full: number) =>
    Math.min(Math.max(0, mid * k - size / 2), Math.max(0, full * k - size));
  return {
    width: screenW * k,
    height: screenH * k,
    x: at((x0 + x1) / 2, w, screenW),
    y: at((y0 + y1) / 2, h, screenH),
  };
}

/**
 * Consignes de chaque screen : « 1 : … » et « 2 : … » vont sur le tir correspondant, le reste sous les images.
 * Des tirs qui partagent le même repère n'ont qu'un screen : les étapes en trop restent ensemble sous le dernier.
 */
function captions(desc: string, n: number): { shots: string[][]; rest: string } {
  const shots: string[][] = Array.from({ length: n }, () => []);
  const rest: string[] = [];
  const seen = new Set<string>();
  const lines = desc.split('\n').filter((s) => s.trim());
  const step = (s: string) => /^\s*([1-9])\s*:\s*(.*)$/.exec(s);
  const numbered = n > 1 || lines.filter(step).length > 1;
  for (const s of lines) {
    const m = numbered && step(s);
    if (m && !seen.has(m[1])) {
      seen.add(m[1]);
      shots[Math.min(+m[1], n) - 1].push(`${m[1]} · ${m[2]}`);
    } else rest.push(s);
  }
  if (n > 1)
    shots.forEach((s, i) => {
      if (!s.length) s.push(`${i + 1} · `);
    });
  else if (!shots[0].length && rest.length) shots[0].push(rest.shift()!);
  return { shots, rest: rest.join('\n') };
}

/** Image prête à être dessinée, ou null si elle est absente ou introuvable. */
async function load(url: string | undefined): Promise<HTMLImageElement | null> {
  if (!url) return null;
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}
/** Attend que la page soit redessinée. Le délai évite de rester bloqué si Windows ne dessine pas la fenêtre cachée. */
const painted = (): Promise<unknown> =>
  Promise.race([
    new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    new Promise((done) => setTimeout(done, 200)),
  ]);
const percent = (part: number, whole: number) => (part / whole) * 100 + '%';

/** Visée d'un tir : l'image agrandie sur ses repères, et l'image entière où la zone agrandie est encadrée. */
function aimViews(shot: Shot, pic: HTMLImageElement, w: number, h: number) {
  const f = frame(shot.dots || [], w, h, innerWidth / WIDTH, pic.naturalWidth / pic.naturalHeight);
  const marks = (shot.dots || []).map((d) => mark({ ...d, z: 1 }));
  const close = make('div', { className: 'shot' }, pic, ...marks);
  Object.assign(close.style, { width: f.width + 'px', left: -f.x + 'px', top: -f.y + 'px' });
  const outline = make('b');
  Object.assign(outline.style, {
    left: percent(f.x, f.width),
    top: percent(f.y, f.height),
    width: percent(w, f.width),
    height: percent(h, f.height),
  });
  return { close, full: make('div', { className: 'full' }, pic.cloneNode(), outline) };
}

function aimPage(l: PanelContent, pics: (HTMLImageElement | null)[], footer: string): HTMLElement {
  const n = l.images.length;
  const text = captions(l.desc || '', n || 1);
  const w = innerWidth - 4;
  const h = Math.round(w * HEIGHTS[Math.min(n, 3)]);
  const page = make('div', { className: 'page' });
  const fulls = make('div', { className: 'fulls' });
  l.images.forEach((shot, i) => {
    const zoom = make('div', { className: 'zoom' });
    zoom.style.height = h + 'px';
    page.append(zoom);
    const pic = pics[i];
    if (pic) {
      const { close, full } = aimViews(shot, pic, w, h);
      zoom.append(close);
      if (n > 1) full.append(make('span', { textContent: String(i + 1) }));
      fulls.append(full);
    }
    for (const caption of text.shots[i])
      page.append(make('p', { textContent: caption, className: caption.length > 32 ? 'long' : '' }));
  });
  const extra = [...(n ? [] : text.shots[0]), text.rest].filter(Boolean).join('\n');
  const notes = extra ? [make('div', { textContent: extra })] : [];
  page.append(fulls, make('footer', {}, ...notes, make('small', { textContent: footer })));
  return page;
}

function placePage(pos: HTMLImageElement | null, result: HTMLImageElement | null, footer: string): HTMLElement {
  const picture = (pic: HTMLImageElement | null, name: string) =>
    pic ? [make('div', { className: 'full' }, pic), make('p', { textContent: tr(name), className: 'long' })] : [];
  const small = make('small', { textContent: footer });
  return make(
    'div',
    { className: 'page' },
    ...picture(pos, 'Position'),
    ...picture(result, 'Résultat'),
    make('footer', {}, small),
  );
}

let last = 0;
async function draw(l: PanelContent): Promise<void> {
  const me = ++last;
  $('#panel').replaceChildren(); // la lineup précédente ne doit pas réapparaître pendant le chargement
  const [pos, result, ...pics] = await Promise.all([load(l.pos), load(l.result), ...l.images.map((i) => load(i.url))]);
  if (me !== last) return; // une autre lineup a été choisie entre-temps
  const twoPages = !!(pos || result);
  // Rappel de la touche qui mène à l'autre page
  const footer = (other: string) => l.title + (twoPages && l.pageKey ? ` · ${l.pageKey} : ${tr(other)}` : '');
  const aim = aimPage(l, pics, footer('position'));
  aim.hidden = twoPages;
  $('#panel').replaceChildren(...(twoPages ? [placePage(pos, result, footer('visée'))] : []), aim);
  await painted(); // sinon la fenêtre s'ouvre un instant sur son ancien contenu
  if (me === last) api.panelReady();
}

translatePage();
api.onColors(applyColors);
api.onPanel(draw);
api.onPage(() => {
  const pages = $$('.page');
  if (pages.length > 1) pages.forEach((p) => (p.hidden = !p.hidden));
});

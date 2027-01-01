// Images d'une lineup dans le formulaire : collage, choix du screen et tracé des repères.
import { tr } from '../shared/i18n';
import type { LineMark } from '../shared/types';
import { $, $$, $dialog, $input, make } from './dom';
import { drawChoices, shotCount, syncDesc } from './editor';
import { shotTabs, shotView, zoomable, type ZoomBox } from './image-view';
import { mark } from './mark';
import { state } from './state';

const emptyText = () => {
  if (state.dest === 'pos') return tr('Ctrl+V pour coller ta position (sinon la map sera affichée)');
  if (state.dest === 'result') return tr('Ctrl+V pour coller le résultat final (facultatif)');
  return tr('Aucun screen pour l’instant');
};

export function drawEditor(): void {
  const draft = state.draft!;
  const images = draft.images!;
  const { dest } = state;
  state.shot = Math.max(0, Math.min(state.shot, images.length - 1));
  const single = dest !== 'aim'; // position et résultat : une seule image, sans repère
  const url = single ? draft[dest] : images[state.shot]?.url;
  $$('[data-dest]').forEach((b) => b.classList.toggle('on', b.dataset.dest === dest));
  $('#thumbs').hidden = $('#size').parentElement!.hidden = single;
  $('#thumbs').replaceChildren(shotTabs(images, drawEditor), swapButton());
  $('#rmImg').hidden = !url;
  if (!url) return $('#editor').replaceChildren(emptyText());
  if (single) return $('#editor').replaceChildren(zoomable(shotView({ url, dots: [] }), url));
  const box = shotView(images[state.shot]) as ZoomBox;
  if (images.filter((i) => i.url).length === 2) box.classList.add('guide');
  drawMarks(box);
  $('#editor').replaceChildren(zoomable(box, 'edit' + url, true));
}

/** Échange les screens 1 et 2, avec leurs repères ; celui qui est affiché le reste. */
function swapButton(): HTMLButtonElement {
  const images = state.draft!.images!;
  return make('button', {
    type: 'button',
    textContent: '⇄',
    title: tr('Échanger les screens 1 et 2'),
    disabled: !images[0].url && !images[1].url,
    onclick: () => {
      [images[0], images[1]] = [images[1], images[0]];
      if (state.shot < 2) state.shot = 1 - state.shot;
      drawEditor();
    },
  });
}

/** Clic : rond, ou retrait du repère cliqué. Glisser : trait horizontal ou vertical. */
function drawMarks(box: ZoomBox): void {
  const { dots } = state.draft!.images![state.shot];
  let from: [number, number] | null = null;
  let hit = -1;
  let preview: HTMLElement | undefined;
  const toPercent = (x: number, y: number) => {
    const r = box.getBoundingClientRect();
    return [((x - r.left) / r.width) * 100, ((y - r.top) / r.height) * 100];
  };
  const shape = (e: PointerEvent, [x0, y0]: [number, number]): LineMark => {
    const clamp = (v: number) => Math.min(100, Math.max(0, v));
    const a = toPercent(x0, y0).map(clamp);
    const b = toPercent(e.clientX, e.clientY).map(clamp);
    return Math.abs(e.clientX - x0) >= Math.abs(e.clientY - y0)
      ? { t: 'h', x: Math.min(a[0], b[0]), y: a[1], len: Math.abs(b[0] - a[0]), z: box.v.z }
      : { t: 'v', x: a[0], y: Math.min(a[1], b[1]), len: Math.abs(b[1] - a[1]), z: box.v.z };
  };
  const dragged = (e: PointerEvent, [x0, y0]: [number, number]) => Math.hypot(e.clientX - x0, e.clientY - y0) > 6;
  box.onpointerdown = (e) => {
    if (e.button) return;
    e.preventDefault();
    from = [e.clientX, e.clientY];
    hit = [...box.querySelectorAll('i')].indexOf(e.target as HTMLElement);
    box.setPointerCapture(e.pointerId);
  };
  box.onpointermove = (e) => {
    if (!from) return;
    preview?.remove();
    if (dragged(e, from)) preview = box.appendChild(mark(shape(e, from)));
  };
  box.onpointerup = (e) => {
    if (!from) return;
    if (dragged(e, from)) dots.push(shape(e, from));
    else if (hit >= 0) dots.splice(hit, 1);
    else {
      const [x, y] = toPercent(e.clientX, e.clientY);
      dots.push({ x, y, r: +$input('#size').value / box.v.z, z: box.v.z });
    }
    from = null;
    drawEditor();
  };
}

/** Visée : à la place affichée si elle est vide, sinon à une place libre, sinon en remplaçant le screen affiché. */
export function addImage(url: string): void {
  const draft = state.draft!;
  if (state.dest !== 'aim') draft[state.dest] = url;
  else {
    const images = draft.images!;
    const free = images.findIndex((i) => !i.url);
    if (images[state.shot].url && free >= 0) state.shot = free;
    images[state.shot] = { url, dots: [] };
    // Nouvelle lineup : un tir par screen ajouté, sans compter ceux qui en remplacent un autre
    const filled = images.filter((i) => i.url).length;
    if (!draft.id && filled > draft.most!) {
      draft.most = filled;
      shotCount().value = String(Math.min(3, Math.max(+shotCount().value, filled)));
      syncDesc();
      drawChoices();
    }
  }
  drawEditor();
}

export function initShotEditor(): void {
  $$('[data-dest]').forEach((b) => {
    b.onclick = () => {
      state.dest = b.dataset.dest as typeof state.dest;
      drawEditor();
    };
  });
  $('#rmImg').onclick = () => {
    if (state.dest !== 'aim') state.draft![state.dest] = '';
    else state.draft!.images![state.shot] = { url: '', dots: [] }; // l'autre garde sa place, et le nombre de tirs ne change pas
    drawEditor();
  };
  document.addEventListener('paste', async (e) => {
    if (!$dialog('#dlg').open) return;
    const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
    if (!item) return;
    e.preventDefault();
    addImage(await api.paste(await item.getAsFile()!.arrayBuffer()));
  });
}

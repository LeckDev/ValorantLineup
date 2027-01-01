// Screens : affichage avec leurs repères, zoom et onglets.
import { tr } from '../shared/i18n';
import type { Shot } from '../shared/types';
import { make } from './dom';
import { mark } from './mark';
import { state } from './state';

interface View {
  z: number;
  x: number;
  y: number;
}
/** Zoom de chaque image, gardé tant que la même lineup est ouverte. */
const views = new Map<string, View>();
export const forgetViews = (): void => views.clear();

/** Screen zoomable. `v` : son zoom actuel. */
export interface ZoomBox extends HTMLDivElement {
  v: View;
}

/** Zoom à la molette et déplacement (clic droit ou molette enfoncée pendant l'édition). */
export function zoomable(
  box: HTMLDivElement,
  key: string,
  editing = false,
  wrap = make('div', { className: 'zoom' }),
): HTMLDivElement {
  wrap.appendChild(box);
  const v = views.get(key) || { z: 1, x: 0, y: 0 };
  views.set(key, v);
  (box as ZoomBox).v = v;
  const apply = () => {
    box.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.z})`;
  };
  const clamp = () => {
    const ox = box.offsetLeft;
    const oy = box.offsetTop;
    v.x = Math.min(-ox, Math.max(wrap.clientWidth - ox - box.offsetWidth * v.z, v.x));
    v.y = Math.min(-oy, Math.max(wrap.clientHeight - oy - box.offsetHeight * v.z, v.y));
    apply();
  };
  wrap.onwheel = (e) => {
    e.preventDefault();
    const r = wrap.getBoundingClientRect();
    const z = Math.min(8, Math.max(1, v.z * (e.deltaY < 0 ? 1.25 : 0.8)));
    const px = e.clientX - r.left - box.offsetLeft;
    const py = e.clientY - r.top - box.offsetTop;
    v.x = px - ((px - v.x) * z) / v.z;
    v.y = py - ((py - v.y) * z) / v.z;
    v.z = z;
    if (z === 1) {
      v.x = v.y = 0;
      apply();
    } else clamp();
  };
  let last: [number, number] | null = null;
  wrap.onpointerdown = (e) => {
    if (editing && e.button === 0) return;
    e.preventDefault();
    last = [e.clientX, e.clientY];
    wrap.setPointerCapture(e.pointerId);
  };
  wrap.onpointermove = (e) => {
    if (!last || v.z === 1) return;
    v.x += e.clientX - last[0];
    v.y += e.clientY - last[1];
    last = [e.clientX, e.clientY];
    clamp();
  };
  wrap.onpointerup = () => {
    last = null;
  };
  wrap.oncontextmenu = (e) => e.preventDefault();
  if (!editing)
    wrap.ondblclick = () => {
      Object.assign(v, { z: 1, x: 0, y: 0 });
      apply();
    };
  apply();
  return wrap;
}

/** Un screen avec ses repères, positionnés en % pour suivre la taille de l'image. */
export const shotView = (shot: Shot): HTMLDivElement =>
  make('div', { className: 'shot' }, make('img', { src: shot.url }), ...shot.dots.map(mark));

export function shotTabs(shots: Shot[], redraw: () => void): HTMLDivElement {
  const tab = (shot: Shot, i: number) =>
    make('button', {
      type: 'button',
      textContent: tr('Screen {n}', { n: i + 1 }),
      className: (i === state.shot ? 'on' : '') + (shot.url ? '' : ' empty'),
      onclick: () => {
        state.shot = i;
        redraw();
      },
    });
  return make('div', { className: 'tabs' }, ...shots.map(tab));
}

// Repère posé sur un screen : rond, trait horizontal (h) ou vertical (v). Partagé avec la vignette.
import type { Mark } from '../shared/types';

export function mark(d: Mark): HTMLElement {
  const i = document.createElement('i');
  const z = d.z || 1; // zoom au moment du tracé : l'épaisseur reste celle vue à l'écran
  Object.assign(i.style, { left: d.x + '%', top: d.y + '%' });
  if (!d.t) {
    Object.assign(i.style, { width: d.r * z + '%', transform: `translate(-50%,-50%) scale(${1 / z})` });
    return i;
  }
  i.className = 'l';
  const size =
    d.t === 'h'
      ? { width: d.len + '%', height: '3px', transform: `translateY(-50%) scaleY(${1 / z})` }
      : { height: d.len + '%', width: '3px', transform: `translateX(-50%) scaleX(${1 / z})` };
  Object.assign(i.style, size);
  return i;
}

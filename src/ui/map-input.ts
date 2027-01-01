// Souris sur la map : placement d'une lineup, zoom et déplacement.
import { $, $dialog } from './dom';
import { openForm } from './editor';
import { render } from './map';
import type { Lineup, Point } from '../shared/types';
import { prefs, state, unpin } from './state';
import { fitMap, mapSvg, pointAt, rescale, zoomK, type MapIcon } from './svg';
import { close } from './viewer';

export function cancelDraft(): void {
  state.draft = null;
  render();
}

/** Clic en mode création : départ, rebonds avec Maj, puis arrivée. */
function onClick(e: MouseEvent): void {
  if (!state.draft) {
    if (!prefs.creation || state.pin) {
      unpin();
      return render();
    }
    state.draft = {};
  }
  const { draft } = state;
  const p = pointAt(e, $<SVGGElement>('#map .world'));
  const point: Point = [Math.round(p.x), Math.round(p.y)];
  if (!draft.start) {
    draft.start = point;
    draft.via = [];
    return render();
  }
  if (e.shiftKey) {
    draft.via!.push(point);
    return render();
  }
  draft.end = point;
  draft.aimed = arrivalsAt(e);
  draft.snap = 9 * zoomK(); // arrivées masquées par la vue ou les filtres : environ la moitié de l'icône à l'écran
  openForm();
}
/** Arrivées dont l'icône est sous le clic, celle du dessus en premier : la nouvelle lineup reprendra la même. */
function arrivalsAt(e: MouseEvent): Lineup[] {
  return document
    .elementsFromPoint(e.clientX, e.clientY)
    .map((n) => n.closest<MapIcon>('#map .mk')?.arrival?.find((l) => l.id !== state.draft!.id))
    .filter((l) => l !== undefined);
}

export function initMapInput(): void {
  const svg = mapSvg();
  svg.onclick = onClick;
  // Clic droit : annule le point en cours, sinon recentre la map
  svg.oncontextmenu = (e) => {
    e.preventDefault();
    if (state.draft) return cancelDraft();
    fitMap();
    rescale();
  };
  svg.ondblclick = () => {
    if (state.draft || prefs.creation) return;
    fitMap();
    rescale();
  };
  svg.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const v = svg.viewBox.baseVal;
      const p = pointAt(e, svg);
      const k = Math.min(1024, Math.max(128, v.width * (e.deltaY > 0 ? 1.15 : 0.87))) / v.width;
      svg.setAttribute('viewBox', `${p.x - (p.x - v.x) * k} ${p.y - (p.y - v.y) * k} ${v.width * k} ${v.height * k}`);
      rescale();
    },
    { passive: false },
  );
  let drag: [number, number] | null = null;
  let moved = false;
  svg.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY];
    moved = false;
  };
  window.addEventListener('pointerup', () => (drag = null));
  svg.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag[0];
    const dy = e.clientY - drag[1];
    if (!moved && Math.hypot(dx, dy) < 5) return;
    moved = true;
    drag = [e.clientX, e.clientY];
    const k = 1 / svg.getScreenCTM()!.a;
    svg.viewBox.baseVal.x -= dx * k;
    svg.viewBox.baseVal.y -= dy * k;
  };
  // La fin d'un déplacement n'est pas un clic
  svg.addEventListener('click', (e) => moved && e.stopPropagation(), true);

  // Échap recule d'un cran : tracé en cours, lineup ouverte (comme « Retour »), puis arrivée verrouillée
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.repeat || $dialog('dialog[open]')) return;
    if (!$('#picker').hidden) $('#picker').hidden = true;
    else if (state.draft) cancelDraft();
    else if (!$('#detail').hidden) close();
    else if (state.pin) {
      unpin();
      render();
    }
  });
}

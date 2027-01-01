// Dessin de la map : fond, noms de zones, icônes et trajectoires.
import type { Lineup, Point } from '../shared/types';
import { CALLOUTS } from './callouts';
import { $, $$ } from './dom';
import { map, S } from './state';

// Cercles de la map, aux couleurs du thème : arrivées et départs (voir style.css et theme.ts)
export const MARK = 'var(--mark)';
export const FROM = 'var(--from)';
/** Trajectoires affichées ensemble : six couleurs distinctes, tirées du thème. */
export const COLORS = [0, 1, 2, 3, 4, 5].map((i) => `var(--l${i})`);

const FULL_VIEW = '0 0 1024 1024';
let rotation = 0;

export const mapSvg = () => $<SVGSVGElement>('#map');

/** Icône posée sur la map. `arrival` : lineups qui arrivent à cet endroit. */
export interface MapIcon extends SVGGElement {
  arrival?: Lineup[];
}

export function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number | undefined>,
  parent: Element,
): SVGElementTagNameMap[K] {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  return parent.appendChild(e);
}

// Sur la grande map, icônes et rebonds gardent leur taille à l'écran quel que soit le zoom
export const zoomK = (): number => mapSvg().viewBox.baseVal.width / 1024;
const scaleFor = (node: Element) => (node.closest('#map') ? zoomK() : 1);

function place(g: SVGElement): void {
  const { x, y, off } = g.dataset as Record<string, string>;
  const k = scaleFor(g);
  g.setAttribute(
    'transform',
    `translate(${+x + +off * k} ${y}) rotate(${-rotation}) scale(${k}) translate(${-x} ${-y})`,
  );
}
export function rescale(): void {
  $$<SVGElement>('#map .mk').forEach(place);
  $$('#map .dot').forEach((c) => c.setAttribute('r', String(6 * zoomK())));
}
/** Revient à la map entière ; les icônes sont remises à l'échelle par rescale() ou par un nouveau dessin. */
export const fitMap = (): void => mapSvg().setAttribute('viewBox', FULL_VIEW);

export function icon(parent: Element, [x, y]: Point, url: string | undefined, color: string, r = 22, off = 0): MapIcon {
  const g = el('g', { class: 'm mk', 'data-x': x, 'data-y': y, 'data-off': off }, parent);
  place(g);
  el('circle', { cx: x, cy: y, r, fill: '#10131c', stroke: color, 'stroke-width': 4 }, g);
  el('image', { href: url, x: x - r * 0.7, y: y - r * 0.7, width: r * 1.4, height: r * 1.4 }, g);
  return g;
}

/** Trajectoire : départ, rebonds placés à la main, arrivée. */
export function line(parent: Element, l: Partial<Lineup>, color = MARK): void {
  const via = l.via || [];
  const points = [l.start, ...via, ...(l.end ? [l.end] : [])].join(' ');
  el(
    'polyline',
    {
      points,
      fill: 'none',
      stroke: color,
      'pointer-events': 'none',
      'stroke-width': 3,
      'stroke-linejoin': 'round',
      'vector-effect': 'non-scaling-stroke',
    },
    parent,
  );
  for (const [cx, cy] of via)
    el('circle', { class: 'dot', cx, cy, r: 6 * scaleFor(parent), fill: color, 'pointer-events': 'none' }, parent);
}

interface Zone {
  type: string;
  name: string;
  x: number;
  y: number;
}
/** Noms de zones de la map : ceux de la communauté (callouts.ts), sinon ceux de l'API. */
function zones(): Zone[] {
  const m = map();
  const known = CALLOUTS[m.uuid] || {};
  return (m.callouts || []).flatMap(({ regionName: region, superRegionName: area, location }) => {
    const own = known[area + '/' + region];
    if (own === null) return [];
    const type = region === 'Site' ? 'site' : region === 'Spawn' ? area : '';
    if (own) return [{ type, name: own[0], x: own[1], y: own[2] }];
    let name = area + ' ' + region;
    if (region === 'Site') name = area;
    else if (region === 'Spawn') name = area.replace(' Side', '') + ' Spawn';
    else if (area === 'Mid') name = /^(Top|Bottom)$/.test(region) ? region + ' Mid' : region;
    // Coordonnées de jeu : les axes sont inversés sur la minimap
    const x = (location.y * m.xMultiplier + m.xScalarToAdd) * 1024;
    const y = (location.x * m.yMultiplier + m.yScalarToAdd) * 1024;
    return [{ type, name, x, y }];
  });
}

/** Dessine la map vide, tournée pour mettre le spawn de son côté en bas. */
export function base(svg: SVGSVGElement): SVGGElement {
  svg.innerHTML = '';
  const all = zones();
  const spawn = all.find((z) => z.type === 'Attacker Side');
  const angle = spawn ? (Math.atan2(spawn.y - 512, spawn.x - 512) * 180) / Math.PI : 90;
  rotation = Math.round((90 - angle) / 90) * 90;
  if (S.side === 'défense') rotation += 180; // spawn attaquant en haut
  const world = el('g', { class: 'world', transform: `rotate(${rotation} 512 512)` }, svg);
  el('image', { href: map().displayIcon, width: 1024, height: 1024 }, world);
  for (const { type, name, x, y } of all) {
    const fill = type === 'Attacker Side' ? '#ff5a67' : type === 'Defender Side' ? '#7ee08a' : '#fff';
    const text = {
      x,
      y,
      transform: `rotate(${-rotation} ${x} ${y})`,
      'text-anchor': 'middle',
      'dominant-baseline': 'middle',
      'font-size': type === 'site' ? 34 : 13,
      'font-weight': 700,
      'pointer-events': 'none',
      stroke: '#10131c',
      'stroke-width': 3,
      'paint-order': 'stroke',
      fill,
    };
    el('text', text, world).textContent = name;
  }
  return world;
}

/** Point de la map sous la souris, avant rotation. */
export function pointAt(e: MouseEvent, node: SVGGraphicsElement): DOMPoint {
  return new DOMPoint(e.clientX, e.clientY).matrixTransform(node.getScreenCTM()!.inverse());
}

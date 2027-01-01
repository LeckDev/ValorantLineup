// Accueil : la map avec ses lineups, les compétences et les filtres.
import { tr } from '../shared/i18n';
import type { Lineup, Point } from '../shared/types';
import { $, $$, $button, distance, make } from './dom';
import { goalLabel, goalSet, goalsFor, unsorted } from './goals';
import { drawHints } from './shortcuts';
import { ability, agent, list, map, pool, prefs, S, state, toggleAbility, unpin, type Ability } from './state';
import { base, COLORS, el, FROM, icon, line, mapSvg, MARK, type MapIcon } from './svg';
import { openLineup } from './viewer';

type Groups = Record<string, Lineup[]>;

/** Redessine l'accueil. */
export function render(): void {
  drawCards();
  drawGoalBar();
  drawHints();
  drawMap();
  $('#hint').textContent = hintText();
}
/** Abandonne le tracé et la sélection en cours, puis redessine. */
export function reset(): void {
  unpin();
  state.draft = null;
  render();
}

function hintText(): string {
  const { draft } = state;
  if (draft) return tr(draft.start ? 'Maj+clic : ajouter un rebond. Clic : arrivée.' : 'Clique sur le départ');
  if (prefs.creation) return tr('Clique sur la map pour placer ton départ (clic droit : annuler)');
  return list().length ? '' : tr('Aucune lineup pour ces filtres');
}

function drawCards(): void {
  const { goal, abs } = S;
  $('#mapCard').dataset.name = map().displayName;
  $('#mapCard').style.backgroundImage = `url(${map().listViewIcon})`;
  $('#agCard').dataset.name = agent().displayName;
  $('#agCard').style.backgroundImage = `url(${agent().displayIcon})`;
  const chosen = agent().abilities.filter((a) => abs.has(a.slot));
  const filter = goal
    ? `${ability(goal.ab)!.displayName} (${goalLabel(goal.ab, goal.name)})`
    : chosen.map((a) => a.displayName).join(', ');
  $('#sub').textContent = [agent().displayName, filter || tr('Toutes les compétences')].join(' · ');
  $$('[data-side]').forEach((b) => b.classList.toggle('on', b.dataset.side === S.side));
  $('#fav').classList.toggle('on', S.fav);
  $('#abs').replaceChildren(...agent().abilities.map(abilityButton));
}
function abilityButton(a: Ability): HTMLButtonElement {
  const on = S.goal ? S.goal.ab === a.slot : S.abs.has(a.slot);
  const onclick = () => {
    toggleAbility(a.slot);
    reset();
  };
  const image = make('img', { src: a.displayIcon });
  return make('button', { title: a.displayName, className: on ? 'on' : '', onclick }, image, a.displayName);
}

/** Vue Arrivées : même arrivée et même sort. Vue Départs : départs au même endroit, à quelques pas près. */
function groupLineups(byStart: boolean): Groups {
  const groups: Groups = {};
  for (const l of list()) {
    const near = () => Object.keys(groups).find((k) => distance(groups[k][0].start, l.start) < 12);
    const id = byStart ? near() || String(l.start) : l.end + l.ab;
    (groups[id] ||= []).push(l);
  }
  return groups;
}

function drawMap(): void {
  const svg = mapSvg();
  const world = base(svg);
  const byStart = S.view === 'start';
  const lines = el('g', {}, world);
  const ends = el('g', {}, world);
  const groups = groupLineups(byStart);
  if (state.pin && !groups[state.pin]) state.pin = null;
  const marks: Record<string, MapIcon> = {};

  // Trajectoires du groupe survolé ou verrouillé
  const update = () => {
    const { pin, hover } = state;
    lines.innerHTML = ends.innerHTML = '';
    for (const id in marks) marks[id].classList.toggle('dim', !!pin && id !== pin);
    drawPaths(groups[pin || hover || ''] || [], byStart, lines, ends);
  };
  for (const [id, ls] of Object.entries(groups)) {
    const g = (marks[id] = groupIcon(world, ls, byStart));
    // Une fois verrouillé, le survol des autres icônes ne change plus rien
    const hoverOn = (to: string | null) => () => {
      if (state.pin) return;
      state.hover = to;
      update();
    };
    g.onmouseenter = hoverOn(id);
    g.onmouseleave = hoverOn(null);
    g.onclick = (e) => {
      if (state.draft) return;
      e.stopPropagation();
      if (ls.length === 1) {
        unpin();
        openLineup(ls[0]);
        return;
      }
      state.pin = state.pin === id ? null : id;
      state.hover = state.pin ? null : id;
      update();
    };
  }
  world.append(ends);
  update();
  const { draft } = state;
  if (draft?.start) {
    line(world, draft);
    icon(world, draft.start, agent().displayIcon, '#ff5a67');
  }
}

/** Trajectoires d'un groupe, et l'icône de leur autre extrémité. */
function drawPaths(ls: Lineup[], byStart: boolean, lines: SVGGElement, ends: SVGGElement): void {
  const far = (l: Lineup): Point => (byStart ? l.end : l.start);
  ls.forEach((l, i) => {
    const color = ls.length > 1 ? COLORS[i % COLORS.length] : MARK;
    const path = el('g', {}, lines);
    line(path, l, color);
    // Seuls les points confondus sont décalés ; les autres restent à leur vraie place, quel que soit le zoom
    const same = ls.slice(0, i).filter((o) => distance(far(o), far(l)) < 3).length;
    const image = byStart ? ability(l.ab)?.displayIcon : agent().displayIcon;
    const g = icon(ends, far(l), image, color, byStart ? 19 : 22, same * 40);
    if (byStart) g.arrival = [l];
    // Survoler une extrémité fait ressortir sa trajectoire
    const fade = (opacity: number) => () =>
      [...lines.children].forEach((c) => c.setAttribute('opacity', String(c === path ? 1 : opacity)));
    g.onmouseenter = fade(0.2);
    g.onmouseleave = fade(1);
    el('title', {}, g).textContent = l.desc || ability(l.ab)?.displayName || '';
    g.onclick = (e) => {
      if (state.draft) return;
      e.stopPropagation();
      openLineup(l);
    };
  });
}

/** Icône d'un groupe, avec ses pastilles : nombre de lineups, puis nombre de tirs ou sorts disponibles. */
function groupIcon(parent: Element, ls: Lineup[], byStart: boolean): MapIcon {
  const at = byStart ? ls[0].start : ls[0].end;
  const color = byStart ? FROM : MARK;
  const g = icon(parent, at, byStart ? agent().displayIcon : ability(ls[0].ab)?.displayIcon, color, 16);
  g.querySelector('circle')!.setAttribute('stroke-width', '3');
  const badge = (text: string | number, dx: number, dy: number) => {
    const x = at[0] + dx;
    const y = at[1] + dy;
    el('rect', { x: x - 10, y: y - 8, width: 20, height: 17, rx: 3, fill: '#0b0a10', stroke: color }, g);
    const font = { fill: '#fff', 'font-size': 13, 'font-weight': 700, 'text-anchor': 'middle' };
    el('text', { x, y: y + 5, ...font }, g).textContent = String(text);
  };
  if (ls.length > 1) badge(ls.length, 15, -14);
  if (!byStart) {
    g.arrival = ls;
    const shots = Math.max(...ls.map((l) => l.shots || 1));
    if (shots > 1) badge('x' + shots, 15, 14);
    return g;
  }
  // Petits logos des sorts disponibles depuis ce départ
  const slots = [...new Set(ls.map((l) => l.ab))].slice(0, 2);
  slots.forEach((slot, i) => {
    const x = at[0] + (i ? -14 : 14);
    const y = at[1] + 13;
    el('rect', { x: x - 9, y: y - 9, width: 18, height: 18, rx: 5, fill: '#0b0a10', stroke: MARK }, g);
    el('image', { href: ability(slot)?.displayIcon, x: x - 7, y: y - 7, width: 14, height: 14 }, g);
  });
  return g;
}

export function goalButton(label: string, on: boolean, onclick: () => void): HTMLButtonElement {
  const text = make('span', { textContent: label });
  return make('button', { type: 'button', title: label, className: on ? 'on' : '', onclick }, text);
}

function drawGoalBar(): void {
  $$('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === S.view));
  const shown = pool().filter((l) => !S.fav || l.fav);
  let num = 0;
  const row = (a: Ability) => {
    const buttons = goalSet(a.slot).map(({ name, label }) => {
      const on = S.goal?.ab === a.slot && S.goal.name === name;
      const count = shown.filter((l) => l.ab === a.slot && l.goal === name).length;
      const b = goalButton(label, on, () => {
        S.goal = on ? null : { ab: a.slot, name };
        reset();
      });
      b.append(make('small', { textContent: String(count) }));
      b.disabled = !count && !on;
      Object.assign(b.dataset, { goal: name, slot: a.slot, n: ++num });
      return b;
    });
    const box = make('div', {}, ...buttons);
    box.style.setProperty('--cols', String(buttons.length === 4 ? 2 : Math.min(buttons.length, 3)));
    return make('div', { className: 'goalrow' }, make('img', { src: a.displayIcon, title: a.displayName }), box);
  };
  $('#goalBar').replaceChildren(
    ...agent()
      .abilities.filter((a) => goalsFor(a.slot).length)
      .map(row),
  );
  const n = unsorted().length;
  $button('#sort').hidden = !n;
  $('#sort').textContent = tr('Trier {n} lineup{s} sans intention', { n, s: n > 1 ? 's' : '' });
  const edit = num ? tr('Modifier les filtres') : tr('Créer des filtres pour {agent}', { agent: agent().displayName });
  $('#goalEdit').title = edit;
  $('#goalEdit').setAttribute('aria-label', edit);
}

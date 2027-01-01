// Lineup ouverte en grand, et tri rapide des lineups sans intention.
import { tr } from '../shared/i18n';
import { keyLabel } from '../shared/keys';
import type { Lineup } from '../shared/types';
import { $, $$, $button, make } from './dom';
import { goalSet, unsorted } from './goals';
import { forgetViews, shotTabs, shotView, zoomable } from './image-view';
import { goalButton, render } from './map';
import { ability, agent, lineups, prefs, state, unpin } from './state';
import { base, FROM, icon, line, MARK } from './svg';

const HOME_CONTROLS = 'header select, header [data-side], #abs, #fav, #add';
let confirming: number | null = null; // lineup dont la suppression attend un second clic

/** En jeu, la lineup choisie s'affiche dans la vignette ; en mode création ou hors du jeu, en grand. */
export async function openLineup(l: Lineup): Promise<void> {
  const { images, desc, pos, result } = l;
  const title = ability(l.ab)?.displayName || '';
  const pageKey = state.keys.page && keyLabel(state.keys.page);
  if (prefs.creation || !(await api.panel({ images, desc, pos, result, pageKey, title }))) return open(l);
  unpin();
  render();
}

export function open(l: Lineup): void {
  state.cur = l;
  state.shot = 0;
  state.tab = l.images.length || !l.video ? 'image' : 'video';
  forgetViews();
  $('#del').textContent = tr('Supprimer');
  confirming = null;
  $('#home').hidden = true;
  $('#detail').hidden = $('#back').hidden = false;
  $$(HOME_CONTROLS).forEach((e) => (e.hidden = true));
  $('#title').textContent = ability(l.ab)?.displayName ?? '';
  $('#desc').textContent = l.desc ?? '';
  drawGoal();
  const world = base($<SVGSVGElement>('#mini'));
  line(world, l);
  icon(world, l.start, agent().displayIcon, FROM, 30);
  icon(world, l.end, ability(l.ab)?.displayIcon, MARK, 22);
  $('#mini').toggleAttribute('hidden', !!l.pos);
  drawPlaces(l);
  show();
}

/** Screens de position et de résultat : un clic les agrandit, un autre revient à la visée. */
function drawPlaces(l: Lineup): void {
  let zoomed = '';
  const picture = (url: string, name: string) =>
    make('img', {
      src: url,
      title: tr('{name} : agrandir / réduire', { name: tr(name) }),
      onclick: () => {
        zoomed = zoomed === url ? '' : url;
        if (zoomed) $('#view').replaceChildren(zoomable(shotView({ url, dots: [] }), url));
        else show();
      },
    });
  $('#posBox').replaceChildren(
    ...(l.pos ? [picture(l.pos, 'Position')] : []),
    ...(l.result ? [picture(l.result, 'Résultat')] : []),
  );
}

export function show(): void {
  const { cur, tab } = state;
  $$('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  $('#star').textContent = tr(cur.fav ? '★ Retirer des favoris' : '☆ Ajouter aux favoris');
  $('#view').replaceChildren(...content());
}
function content(): Node[] {
  const { cur, tab, shot } = state;
  if (tab === 'video') {
    if (!cur.video) return [make('span', { textContent: tr('Pas de vidéo') })];
    return [make('video', { src: cur.video, controls: true })];
  }
  if (!cur.images.length) return [make('span', { textContent: tr('Pas d’image') })];
  if (cur.images.length === 2) return [pair()];
  const view = zoomable(shotView(cur.images[shot]), cur.images[shot].url);
  return cur.images.length > 1 ? [view, shotTabs(cur.images, show)] : [view];
}
/** Deux visées : côte à côte, pour les enchaîner sans rien toucher. */
function pair(): HTMLDivElement {
  const crops = state.cur.images.map((img) => {
    const crop = make('div', { className: 'crop' });
    const box = shotView(img);
    const pic = box.querySelector('img')!;
    zoomable(box, 'pair' + img.url, false, crop);
    pic.onload = () => crop.style.setProperty('--ar', String(pic.naturalWidth / pic.naturalHeight));
    return crop;
  });
  return make('div', { className: 'pair' }, ...crops);
}

/** Revient à l'accueil. */
export function close(): void {
  state.sorting = null;
  $('#view').replaceChildren();
  $('#home').hidden = false;
  $('#detail').hidden = $('#back').hidden = true;
  $$(HOME_CONTROLS).forEach((e) => (e.hidden = false));
  render();
}

// Tri rapide : un clic sur l'intention enregistre et passe à la lineup suivante
function nextSort(): void {
  const { sorting } = state;
  if (!sorting?.length) return close();
  const id = sorting.shift();
  const l = lineups().find((o) => o.id === id);
  if (l) open(l);
  else nextSort();
}

/** L'intention est seulement affichée : elle se change avec « Modifier », ou pendant le tri rapide. */
function drawGoal(): void {
  const { cur, sorting } = state;
  const goals = goalSet(cur.ab, cur.side);
  const now = goals.find((g) => g.name === cur.goal);
  const box = $('#goalPick');
  box.hidden = !(sorting ? goals.length : now);
  if (box.hidden) return;
  if (!sorting) {
    const text = make('p', { className: 'wide', textContent: now!.label });
    return box.replaceChildren(make('h4', { textContent: tr('Intention') }), text);
  }
  const title = make('h4', { textContent: tr('Intention · {n} après celle-ci', { n: sorting.length }) });
  const choices = goals.map(({ name, label }) =>
    goalButton(label, cur.goal === name, async () => {
      cur.goal = name;
      await api.save(lineups());
      nextSort();
    }),
  );
  const skip = goalButton(tr('Passer'), false, nextSort);
  skip.className = 'wide';
  box.replaceChildren(title, ...choices, skip);
}

export function initViewer(): void {
  $('#back').onclick = close;
  $('#sort').onclick = () => {
    state.sorting = unsorted().map((l) => l.id);
    nextSort();
  };
  $$('[data-tab]').forEach((b) => {
    b.onclick = () => {
      state.tab = b.dataset.tab as typeof state.tab;
      show();
    };
  });
  $('#star').onclick = async () => {
    state.cur.fav = !state.cur.fav;
    await api.save(lineups());
    show();
  };
  $button('#del').onclick = async () => {
    if (confirming !== state.cur.id) {
      confirming = state.cur.id;
      $('#del').textContent = tr('Confirmer la suppression');
      return;
    }
    state.data = lineups().filter((l) => l !== state.cur);
    await api.save(state.data);
    $('#del').textContent = tr('Supprimer');
    unpin();
    close();
  };
}

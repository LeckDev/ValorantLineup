// Filtres : boutons, raccourcis clavier, et copie de la map envoyée à la vignette en jeu.
import { tr } from '../shared/i18n';
import { keyLabel, keyOf, SHORTCUTS, type Keys } from '../shared/keys';
import type { Chip, MapView, Side } from '../shared/types';
import { $, $$, $button } from './dom';
import { dropUnknownGoal, goalLabel } from './goals';
import { render, reset } from './map';
import { ability, list, map, prefs, remember, S, state } from './state';
import { COLORS, fitMap, mapSvg } from './svg';
import { close } from './viewer';

export function setKeys(keys: Keys): void {
  state.keys = keys;
  $('#hide').title = tr('Masquer ({key})', { key: keyLabel(keys.overlay) });
  drawHints();
}

/** Rappelle chaque touche sur son bouton ; pour les bascules, sur le choix vers lequel elle mène. */
export function drawHints(): void {
  const { keys } = state;
  const hint = (button: HTMLElement, id: string) => {
    button.querySelector('kbd')?.remove();
    if (!keys[id]) return;
    const kbd = document.createElement('kbd');
    kbd.textContent = keyLabel(keys[id]);
    button.append(kbd);
  };
  $$('#goalBar [data-goal]').forEach((b) => hint(b, 'goal:' + b.dataset.n));
  $$('[data-view]').forEach((b) => hint(b, b.dataset.view === S.view ? '' : 'view'));
  $$('[data-side]').forEach((b) => hint(b, b.dataset.side === S.side ? '' : 'side'));
  $('#fav').title = tr('Favoris') + (keys.fav ? ` (${keyLabel(keys.fav)})` : '');
}

/** Applique un filtre comme un clic sur son bouton. Un filtre sans lineup est désactivé : rien ne se passe. */
function applyFilter(id: string): void {
  const buttons: Record<string, string> = {
    view: '[data-view]:not(.on)',
    side: '[data-side]:not(.on)',
    fav: '#fav',
  };
  document.querySelector<HTMLElement>(buttons[id] ?? `#goalBar [data-n="${id.slice(5)}"]`)?.click();
}

/** Copie de la map et de ses filtres, pour la vignette en jeu. */
function mapView(): MapView {
  const { keys } = state;
  const chip = (id: string, label: string, on: boolean, off?: boolean): Chip => ({
    key: keys[id] && keyLabel(keys[id]),
    label,
    on,
    off,
  });
  const buttons = $$<HTMLButtonElement>('#goalBar [data-goal]');
  const label = (b: HTMLElement) => goalLabel(b.dataset.slot!, b.dataset.goal!);
  const goalChip = (b: HTMLButtonElement): Chip => {
    const count = b.querySelector('small')!.textContent;
    const c = chip('goal:' + b.dataset.n, `${label(b)} ${count}`, b.classList.contains('on'), b.disabled);
    // Même nom sur deux sorts : l'icône du sort les distingue
    const twice = buttons.filter((o) => label(o) === label(b)).length > 1;
    return twice ? { ...c, icon: ability(b.dataset.slot!)!.displayIcon } : c;
  };
  const style = getComputedStyle(document.documentElement);
  const names = ['--mark', '--from', '--ac', '--turn', '--tint', ...COLORS.map((c) => c.slice(4, -1))];
  const extra = keys.mod ? tr('{key} + touche · ', { key: keyLabel(keys.mod) }) : '';
  return {
    svg: mapSvg().innerHTML,
    vars: Object.fromEntries(names.map((v) => [v, style.getPropertyValue(v)])),
    name: map().displayName,
    sub: $('#sub').textContent!,
    empty: !list().length,
    help: extra + tr('{key} : choisir', { key: keyLabel(keys.overlay) }),
    modes: [
      chip('view', tr(S.view === 'start' ? 'Départs' : 'Arrivées'), true),
      chip('side', tr(S.side === 'défense' ? 'Défense' : 'Attaque'), true),
      chip('fav', tr('Favoris'), S.fav),
    ],
    goals: buttons.map(goalChip),
  };
}

/** Mode création : un clic sur la map démarre une lineup, les touches de capture sont actives en jeu. */
export function showMode(): void {
  const on = !!prefs.creation;
  $('#add').textContent = '✎';
  $('#add').title = tr(on ? 'Mode création activé' : 'Mode création désactivé');
  $('#add').classList.toggle('on', on);
  api.setCreation(on);
}

function onKey(e: KeyboardEvent): void {
  if (e.repeat || state.draft || $('#home').hidden || !$('#picker').hidden) return;
  if (document.querySelector('dialog[open]') || (e.target as Element).closest?.('input,textarea,select')) return;
  const key = keyOf(e);
  const shortcut = key && SHORTCUTS.find((s) => !s.global && state.keys[s.id] === key);
  if (!shortcut) return;
  e.preventDefault();
  applyFilter(shortcut.id);
}

export function initShortcuts(): void {
  $$('[data-side]').forEach((b) => {
    b.onclick = () => {
      S.side = b.dataset.side as Side;
      dropUnknownGoal();
      fitMap();
      reset();
    };
  });
  $$('[data-view]').forEach((b) => {
    b.onclick = () => {
      S.view = prefs.view = b.dataset.view as typeof S.view;
      remember();
      reset();
    };
  });
  $('#fav').onclick = () => {
    S.fav = !S.fav;
    reset();
  };
  $button('#add').onclick = () => {
    prefs.creation = !prefs.creation;
    remember();
    showMode();
    reset();
  };
  document.addEventListener('keydown', onKey);
  // À la fermeture de l'overlay, l'intention est remise à zéro pour ne pas retomber sur un vieux filtre
  api.onHide(() => {
    if (!S.goal) return;
    S.goal = null;
    if (!$('#home').hidden) render();
  });
  // Vignette de la map : main.ts demande à l'afficher (sans id) ou à changer un filtre, on lui renvoie la map à jour
  api.onMap((id) => {
    if (!state.maps.length) return;
    // Une lineup en cours d'édition n'est jamais perdue
    if (!state.draft && !document.querySelector('dialog[open]')) {
      $('#picker').hidden = true;
      if (!$('#detail').hidden) close();
      if (id) applyFilter(id);
      else {
        fitMap();
        reset();
      }
    }
    api.mapView(mapView());
  });
}

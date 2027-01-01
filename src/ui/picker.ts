// Choix de la map et de l'agent.
import { tr } from '../shared/i18n';
import { $, $$, $select, make } from './dom';
import { reset } from './map';
import { lineups, map, restoreAbilities, state, type Agent, type GameMap } from './state';
import { fitMap } from './svg';

type Kind = 'map' | 'agent';
const field = (kind: Kind) => $select(kind === 'map' ? '#mapSel' : '#agSel');

function openPicker(kind: Kind): void {
  const isMap = kind === 'map';
  const button = (x: GameMap | Agent) => {
    const used = lineups().some((l) => (isMap ? l.map === x.uuid : l.agent === x.uuid && l.map === map().uuid));
    const b = make('button', {
      textContent: x.displayName,
      className: x.uuid === field(kind).value ? 'on' : used ? '' : 'empty',
      onclick: () => {
        field(kind).value = x.uuid;
        $('#picker').hidden = true;
        field(kind).dispatchEvent(new Event('change'));
      },
    });
    b.style.backgroundImage = `url(${'splash' in x ? x.splash : x.displayIcon})`;
    return b;
  };
  $('#pTitle').textContent = tr(isMap ? 'Choisir une map' : 'Choisir un agent');
  $('#grid').className = isMap ? '' : 'ag';
  $('#grid').replaceChildren(...(isMap ? state.maps : state.agents).map(button));
  $('#picker').dataset.kind = kind;
  $('#picker').hidden = false;
}

export function initPicker(): void {
  const picker = $('#picker');
  $$('[data-pick-list]').forEach((b) => (b.onclick = () => openPicker(b.dataset.pickList as Kind)));
  $('#pClose').onclick = () => (picker.hidden = true);
  $select('#mapSel').onchange = () => {
    restoreAbilities();
    fitMap();
    reset();
  };
  $select('#agSel').onchange = () => {
    restoreAbilities();
    reset();
  };
  // Un clic à côté ferme le choix. Sur la map ou le bouton qui l'a ouvert, il ne fait rien d'autre
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target as Element;
      if (picker.hidden || target.closest('#picker')) return;
      picker.hidden = true;
      if (target.closest(`#map, [data-pick-list="${picker.dataset.kind}"]`)) e.stopPropagation();
    },
    true,
  );
}

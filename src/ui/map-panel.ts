// Vignette de la map en jeu : copie de la map de l'overlay, filtrée au clavier (voir mapView dans shortcuts.ts)
import type { Chip } from '../shared/types';
import { $, make } from './dom';
import { applyColors } from './theme';
import { translatePage } from './translate';

const chip = ({ key, label, on, off, icon }: Chip): HTMLElement =>
  make(
    'span',
    { className: on ? 'on' : off ? 'off' : '' },
    ...(key ? [make('kbd', { textContent: key })] : []),
    ...(icon ? [make('img', { src: icon })] : []),
    label,
  );

translatePage();
api.onColors(applyColors);
api.onMapView((v) => {
  $('#box').hidden = false;
  // Couleurs utilisées par la map copiée ; vide : celle d'origine
  for (const name in v.vars) document.documentElement.style.setProperty(name, v.vars[name]);
  $('#name').textContent = v.name;
  $('#sub').textContent = v.sub;
  $('#help').textContent = v.help;
  $('#modes').replaceChildren(...v.modes.map(chip));
  $('#goals').replaceChildren(...v.goals.map(chip));
  $('#goals').hidden = !v.goals.length;
  $('#none').hidden = !v.empty;
  $('#map').innerHTML = v.svg;
  api.mapReady();
});

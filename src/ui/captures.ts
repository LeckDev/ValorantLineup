// Screens pris en jeu, en attente d'être placés sur la map.
import { tr } from '../shared/i18n';
import { $ } from './dom';

export function initCaptures(): void {
  let pending = 0;
  let confirming = false; // « Vider » attend un second clic
  const show = (n: number) => {
    pending = n;
    confirming = false;
    $('#caps').hidden = !n;
    $('#caps').textContent = tr('📷 {n} screen(s) en attente · Vider', { n });
  };
  api.onCaptures(show);
  api.captures().then((c) => show(c ? c.aim.length + +!!c.pos + +!!c.result : 0));
  $('#caps').onclick = async () => {
    if (confirming) return api.clearCaptures();
    confirming = true;
    $('#caps').textContent = tr('Confirmer : supprimer {n} screen(s)', { n: pending });
  };
}

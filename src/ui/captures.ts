// Captures prises en jeu, en attente d'une lineup.
import { tr } from '../shared/i18n';
import { $ } from './dom';

export function initCaptures(): void {
  let pending = 0;
  let confirming = false; // « Vider » attend un second clic
  const show = (n: number) => {
    pending = n;
    confirming = false;
    $('#caps').hidden = !n;
    $('#caps').textContent = tr('📷 {n} lineup(s) capturée(s) · Vider', { n });
  };
  api.onCaptures(show);
  api.captures().then((q) => show(q.length));
  $('#caps').onclick = async () => {
    if (confirming) return api.clearCaptures();
    confirming = true;
    $('#caps').textContent = tr('Confirmer : supprimer {n} capture(s)', { n: pending });
  };
}

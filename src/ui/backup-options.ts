// Options : sauvegarde automatique et restauration (voir backup.ts).
import { lang, tr } from '../shared/i18n';
import type { BackupInfo, BackupPlace } from '../shared/types';
import { $, $button, $select } from './dom';
import { cause, plural, popup } from './popup';
import { missingImages, showNewList, transfer } from './sharing';
import { state } from './state';

let confirming: string | null = null; // version dont la restauration attend un second clic

const when = (at: number) =>
  new Date(at).toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'short', timeStyle: 'short' });

function resetConfirm(): void {
  confirming = null;
  $('#bRestore').textContent = tr('Restaurer');
}

export function drawBackup({ dir, error, list }: BackupInfo): void {
  $('#bDir').textContent = dir
    ? tr('Liste et images copiées dans : {dir}', { dir })
    : tr('Aucun dossier choisi : tes images ne sont pas sauvegardées.');
  $('#bDir').classList.toggle('warn', !dir);
  $('#bError').textContent = error ? tr('Dernière sauvegarde impossible : {error}', { error: tr(error) }) : '';
  $('#bStop').hidden = !dir;
  const options = list.map((v) => {
    const place = tr(v.place === 'pc' ? 'ce PC' : 'dossier');
    return new Option(`${when(v.at)} · ${plural(v.count, 'lineup')} · ${place}`, v.place + '|' + v.name);
  });
  if (!options.length) options.push(new Option(tr('Aucune sauvegarde pour l’instant'), ''));
  $('#bList').replaceChildren(...options);
  $button('#bRestore').disabled = !list.length;
  resetConfirm();
}

async function restore(id: string) {
  const [place, name] = id.split('|') as [BackupPlace, string];
  const r = await api.restore(place, name);
  if (!state.data) {
    location.reload(); // la liste était illisible au démarrage
    return;
  }
  showNewList(r.all);
  const text = tr('{what} dans ta liste.', { what: plural(r.all.length, 'lineup') });
  return [tr('Restauration terminée'), text + missingImages(r.missing)] as [string, string];
}

export function initBackupOptions(): void {
  const choose = $button('#bChoose');
  $select('#bList').onchange = resetConfirm;
  choose.onclick = async () => {
    const label = choose.textContent;
    choose.disabled = true;
    choose.textContent = tr('Copie en cours…');
    try {
      drawBackup(await api.backupDir());
    } catch (e) {
      popup(tr('Sauvegarde impossible'), cause(e), 'error');
    }
    choose.disabled = false;
    choose.textContent = label;
  };
  $('#bStop').onclick = async () => drawBackup(await api.backupStop());
  $('#bRestore').onclick = () => {
    const id = $select('#bList').value;
    if (confirming !== id) {
      confirming = id;
      $('#bRestore').textContent = tr('Confirmer : remplacer mes lineups');
      return;
    }
    resetConfirm();
    transfer($button('#bRestore'), tr('Copie en cours…'), tr('Restauration impossible'), () => restore(id));
  };
}

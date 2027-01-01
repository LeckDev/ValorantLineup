// Popup de l'app, à la place des fenêtres Windows, et barre de progression.
import { tr } from '../shared/i18n';
import { $, $button, $dialog } from './dom';

export type PopupKind = 'info' | 'error' | 'sure';

/**
 * 'sure' demande Annuler ou Confirmer et rend vrai seulement avec Confirmer ;
 * 'info' et 'error' n'ont que OK. Échap ferme.
 */
export function popup(title: string, text: string, kind: PopupKind = 'info'): Promise<boolean> {
  const dialog = $dialog('#sure');
  const asks = kind === 'sure';
  $('#sureTitle').textContent = title;
  $('#sureText').textContent = text;
  dialog.dataset.kind = kind;
  $('#sureNo').hidden = !asks;
  $('#sureYes').textContent = asks ? tr('Confirmer') : 'OK';
  return new Promise((done) => {
    let confirmed = false;
    $button('#sureYes').onclick = () => {
      confirmed = true;
      dialog.close();
    };
    $button('#sureNo').onclick = () => dialog.close();
    dialog.onclose = () => done(confirmed);
    dialog.showModal();
  });
}

/** Erreur venue de main.ts, traduite et sans le préfixe ajouté par Electron. */
export const cause = (e: unknown): string =>
  tr((e as Error).message.replace(/^Error invoking remote method '\w+': (Error: )?/, ''));

export const plural = (n: number, word: string): string => `${n} ${word}${n > 1 ? 's' : ''}`;

/** Largeur de la barre et texte « 45 % · 54 / 120 Mo ». Sans total : le texte seul. */
export function drawBar(bar: string, text: string, label: string, done: number, total: number): void {
  const percent = total ? Math.min(100, Math.floor((done / total) * 100)) : 0;
  const mo = (n: number) => Math.round(n / 1e6);
  $(bar).hidden = false;
  $(bar).setAttribute('aria-valuenow', String(percent));
  $(bar + ' span').style.width = percent + '%';
  $(text).textContent = total ? `${label} ${percent} % · ${mo(done)} / ${mo(total)} ${tr('Mo')}` : label;
}

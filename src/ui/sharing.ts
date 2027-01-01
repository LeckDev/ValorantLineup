// Export et import des lineups dans un seul fichier.
import { tr } from '../shared/i18n';
import type { Lineup } from '../shared/types';
import { $, $button, $dialog } from './dom';
import { cause, drawBar, plural, popup, type PopupKind } from './popup';
import { lineups, state } from './state';
import { upgrade } from './tech';
import { close } from './viewer';

type Message = [title: string, text: string, kind?: PopupKind];

/** Remplace les lineups affichées par celles relues sur le disque. */
export function adopt(list: Lineup[]): void {
  list.forEach(upgrade);
  state.data = list;
}
/** Comme adopt(), puis revient à l'accueil. */
export function showNewList(list: Lineup[]): void {
  adopt(list);
  state.draft = null;
  $dialog('#options').close();
  close();
}

export const missingImages = (n: number): string =>
  n ? '\n' + tr('{what} introuvable{s} sur le disque.', { what: plural(n, 'image'), s: n > 1 ? 's' : '' }) : '';

/**
 * Travail qui peut durer : son bouton l'indique, puis le résultat s'affiche.
 * `run` rend le message à afficher, ou rien si l'utilisateur a annulé.
 */
export async function transfer(
  button: HTMLButtonElement,
  busyText: string,
  failed: string,
  run: () => Promise<Message | undefined>,
): Promise<void> {
  const label = button.textContent;
  const buttons = ['#exp', '#imp', '#bRestore'].map($button);
  const lock = (on: boolean) => {
    state.busy = on;
    buttons.forEach((b) => (b.disabled = on));
  };
  lock(true);
  button.textContent = busyText;
  let message: Message | undefined;
  try {
    message = await run();
  } catch (e) {
    message = [failed, cause(e), 'error'];
  }
  button.textContent = label;
  lock(false);
  $('#shareBar').hidden = true;
  $('#shareText').textContent = '';
  if (message) popup(...message);
}

async function exportLineups(): Promise<Message | undefined> {
  const r = await api.exportAll(lineups());
  if (!r) return;
  const size = Math.max(1, Math.round(r.size / 1e6));
  const text = tr('{what} dans le fichier ({size} Mo).', { what: plural(r.count, 'lineup'), size });
  return [tr('Export terminé'), text + missingImages(r.missing)];
}

async function importLineups(): Promise<Message | undefined> {
  const r = await api.importAll();
  if (!r) return;
  if (r.added) showNewList(r.all);
  const text = tr('{what} ajoutée{s}, {skipped} déjà présente{s2}.', {
    what: plural(r.added, 'lineup'),
    s: r.added > 1 ? 's' : '',
    skipped: r.skipped,
    s2: r.skipped > 1 ? 's' : '',
  });
  return [tr('Import terminé'), text];
}

export function initSharing(): void {
  const exporter = $button('#exp');
  const importer = $button('#imp');
  exporter.onclick = () => transfer(exporter, tr('Export…'), tr('Export impossible'), exportLineups);
  importer.onclick = () => transfer(importer, tr('Import…'), tr('Import impossible'), importLineups);
  api.onProgress((kind, done, total) => {
    if (kind === 'update' || !state.busy) return;
    drawBar('#shareBar', '#shareText', tr(kind === 'export' ? 'Export…' : 'Import…'), done, total);
  });
}

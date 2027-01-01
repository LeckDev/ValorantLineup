// Fenêtre d'options : couleurs, puis raccourcis (key-options.ts) et sauvegarde (backup-options.ts).
import { lang, tr } from '../shared/i18n';
import type { Colors } from '../shared/types';
import { drawBackup, initBackupOptions } from './backup-options';
import { $, $$, $dialog, $button, make } from './dom';
import { drawKeys, initKeyOptions, stopRecording } from './key-options';
import { state } from './state';
import { applyColors, PRESETS } from './theme';

// Couleurs : visibles pendant le choix, enregistrées à la fin
const pickers = () => $$<HTMLInputElement>('[data-color]');
const picked = (): Colors => Object.fromEntries(pickers().map((i) => [i.dataset.color, i.value]));
function drawColors(): void {
  const c = applyColors(state.colors);
  pickers().forEach((i) => (i.value = c[i.dataset.color as keyof Colors]));
  const preset = ({ ac, ac2, bg }: Required<Colors>) => {
    const on = c.ac === ac && c.ac2 === ac2 && c.bg === bg;
    const onclick = () => saveColors({ ac, ac2, bg });
    const b = make('button', { type: 'button', title: ac, ariaLabel: ac, className: on ? 'on' : '', onclick });
    b.style.background = `linear-gradient(135deg,${ac} 0 40%,${ac2} 40% 70%,${bg} 70%)`;
    return b;
  };
  $('#presets').replaceChildren(...PRESETS.map(preset));
}
function saveColors(colors: Colors): void {
  state.colors = colors;
  drawColors();
  api.setSettings({ colors });
}

function showTab(id: string): void {
  stopRecording();
  $$('[data-opt]').forEach((b) => b.classList.toggle('on', b.dataset.opt === id));
  $$('[data-pane]').forEach((p) => (p.hidden = p.dataset.pane !== id));
  if (id === 'backup') api.backup().then(drawBackup);
}

export function initOptions(): void {
  $$('[data-opt]').forEach((b) => (b.onclick = () => showTab(b.dataset.opt!)));
  $('#opts').onclick = () => {
    drawKeys();
    drawColors();
    showTab('general');
    $dialog('#options').showModal();
  };
  $('#optClose').onclick = () => $dialog('#options').close();
  pickers().forEach((i) => {
    i.oninput = () => applyColors(picked());
    i.onchange = () => saveColors(picked());
  });
  $('#colorReset').onclick = () => saveColors({});
  // Langue, à côté de l'engrenage : main.ts recharge les fenêtres dans l'autre langue
  const language = $button('#lang');
  language.textContent = lang.toUpperCase();
  language.title = tr('Passer en anglais');
  language.onclick = () => api.setSettings({ lang: lang === 'fr' ? 'en' : 'fr' });
  initKeyOptions();
  initBackupOptions();
}

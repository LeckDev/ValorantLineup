// Options : raccourcis clavier.
import { tr } from '../shared/i18n';
import { keyLabel, keyOf, MODS, shortcutLabel, SHORTCUTS, type Shortcut } from '../shared/keys';
import { $, $dialog, make } from './dom';
import { setKeys } from './shortcuts';
import { state } from './state';

/** Raccourci en cours de saisie. */
export let recording: string | null = null;

export function drawKeys(error = ''): void {
  const groups = [...new Set(SHORTCUTS.map((s) => s.group))];
  const section = (group: string) => {
    const rows = SHORTCUTS.filter((s) => s.group === group).map(row);
    return make('section', {}, make('h4', { textContent: tr(group) }), ...rows);
  };
  $('#keyList').replaceChildren(...groups.map(section));
  $('#keyError').textContent = error;
}
function row(s: Shortcut): HTMLLabelElement {
  const field = s.id === 'mod' ? modField() : keyField(s);
  field.dataset.key = s.id;
  return make('label', {}, shortcutLabel(s), field);
}
/** Touche ajoutée aux filtres en jeu : un choix dans une liste. */
function modField(): HTMLSelectElement {
  const option = (m: string) => new Option(m ? keyLabel(m) + ' + …' : tr('Aucune'), m, false, m === state.keys.mod);
  const field = make('select', {}, ...MODS.map(option));
  field.onchange = async () => {
    const r = await api.setKey('mod', field.value);
    setKeys(r.keys);
    drawKeys(r.error);
  };
  return field;
}
function keyField({ id }: Shortcut): HTMLButtonElement {
  const on = recording === id;
  return make('button', {
    type: 'button',
    className: on ? 'on' : '',
    textContent: on ? tr('Appuie…') : keyLabel(state.keys[id]),
    onclick: () => record(on ? null : id),
  });
}

/** Pendant la saisie, main.ts libère les raccourcis en place pour qu'ils puissent être tapés ici. */
function record(id: string | null, error?: string): void {
  recording = id;
  api.recording(!!id);
  drawKeys(error);
}
export function stopRecording(): void {
  if (recording) record(null);
}

export function initKeyOptions(): void {
  // Alt tapé seul est accepté pour la vignette de la map : il est pris en compte au relâchement
  let altAlone = false;
  window.addEventListener(
    'keyup',
    async (e) => {
      if (recording !== 'map' || e.key !== 'Alt' || !altAlone) return;
      e.preventDefault();
      altAlone = false;
      setKeys((await api.setKey('map', 'Alt')).keys);
      record(null);
    },
    true,
  );
  window.addEventListener(
    'keydown',
    async (e) => {
      if (!recording) return;
      altAlone = e.key === 'Alt' && (altAlone || !e.repeat);
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat || ['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return;
      if (e.key === 'Escape') return record(null);
      const id = recording;
      const erase = e.key === 'Backspace';
      const key = erase ? '' : keyOf(e);
      if (!key && !erase) return drawKeys(tr('Cette touche n’est pas utilisable.'));
      const r = await api.setKey(id, key);
      setKeys(r.keys);
      // En cas de refus, on reste en saisie pour essayer une autre touche
      if (recording === id) record(r.error ? id : null, r.error);
    },
    true,
  );
  window.addEventListener('blur', stopRecording);
  $dialog('#options').oncancel = (e) => {
    if (recording) e.preventDefault();
  };
  $dialog('#options').onclose = stopRecording;
  $('#keyReset').onclick = async () => {
    setKeys(await api.resetKeys());
    record(null);
  };
}

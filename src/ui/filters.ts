// Fenêtre des filtres (intentions) de l'agent affiché : créer, renommer, supprimer, pour un côté à la fois.
// Chaque changement est enregistré aussitôt.
import { tr } from '../shared/i18n';
import type { Goal, Side } from '../shared/types';
import { $, $$, $dialog, make } from './dom';
import { dropUnknownGoal, goalSet } from './goals';
import { reset } from './map';
import { popup } from './popup';
import { agent, lineups, S, state, type Ability } from './state';

let shownSide: Side = 'attaque';

const users = (slot: string, side: Side, name: string) =>
  lineups().filter((l) => l.agent === agent().uuid && l.ab === slot && l.side === side && l.goal === name);

async function setGoals(slot: string, side: Side, list: Goal[]): Promise<void> {
  const { uuid } = agent();
  state.goals = { ...state.goals, [uuid]: { ...state.goals[uuid], [slot + '|' + side]: list } };
  await api.setSettings({ goals: state.goals });
  if (!$dialog('#filters').open) reset(); // fenêtre fermée pendant la saisie
}

function draw(error = ''): void {
  $('#fTitle').textContent = tr('Filtres de {agent}', { agent: agent().displayName });
  $('#fError').textContent = error;
  const side = shownSide; // gardé : changer de côté termine d'abord la saisie en cours
  $$('[data-fside]').forEach((b) => b.classList.toggle('on', b.dataset.fside === side));
  $('#fList').replaceChildren(...agent().abilities.map((a) => section(a, side)));
}

/** Filtres d'un sort. */
function section(a: Ability, side: Side): HTMLElement {
  const goals = goalSet(a.slot, side);
  const save = async (list: Goal[]) => {
    await setGoals(a.slot, side, list);
    draw();
  };
  const input = (goal?: Goal) => {
    const field = make('input', { value: goal?.label || '', maxLength: 16, placeholder: tr('Nom du filtre') });
    field.setAttribute('aria-label', tr('Nom du filtre'));
    field.onkeydown = (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      field.blur();
    };
    field.onchange = () => {
      const label = field.value.trim();
      if (!label) return draw();
      const taken = goals.some((o) => o !== goal && o.label.toLowerCase() === label.toLowerCase());
      if (taken) return draw(tr('Ce filtre existe déjà pour cette compétence.'));
      // `name` est la valeur enregistrée dans les lineups : elle ne change jamais, seul le texte affiché change
      if (goal) return save(goals.map((o) => (o === goal ? { ...o, label } : o)));
      let name = label;
      for (let n = 2; goals.some((o) => o.name === name); n++) name = `${label} ${n}`;
      return save([...goals, { name, label }]);
    };
    return field;
  };
  const row = (goal: Goal) => {
    const used = users(a.slot, side, goal.name);
    const remove = async () => {
      // Un filtre vide se supprime tout de suite : il n'y a rien à perdre
      if (used.length && !(await confirmRemoval(goal.label, side, used.length))) return;
      used.forEach((l) => delete l.goal);
      if (used.length) await api.save(lineups());
      await save(goals.filter((o) => o !== goal));
    };
    const count = make('small', { textContent: String(used.length) });
    const cross = make('button', {
      type: 'button',
      title: tr('Supprimer ce filtre'),
      textContent: '✕',
      onclick: remove,
    });
    return make('div', { className: 'frow' }, input(goal), count, cross);
  };
  const add = make('button', { type: 'button', textContent: tr('+ Ajouter') });
  add.onclick = () => {
    const field = input();
    add.replaceWith(make('div', { className: 'frow' }, field));
    field.focus();
  };
  const title = make('h4', {}, make('img', { src: a.displayIcon }), a.displayName);
  const box = make('section', {}, title, ...goals.map(row), add);
  box.dataset.slot = a.slot;
  return box;
}

function confirmRemoval(name: string, side: Side, n: number): Promise<boolean> {
  const title =
    side === 'défense'
      ? tr('Supprimer le filtre « {name} » en défense ?', { name })
      : tr('Supprimer le filtre « {name} » en attaque ?', { name });
  const text =
    n > 1
      ? tr('{n} lineups n’auront plus de filtre. Elles restent enregistrées.', { n })
      : tr('1 lineup n’aura plus de filtre. Elle reste enregistrée.');
  return popup(title, text, 'sure');
}

export function initFilters(): void {
  const dialog = $dialog('#filters');
  $$('[data-fside]').forEach((b) => {
    b.onclick = () => {
      shownSide = b.dataset.fside as Side;
      draw();
    };
  });
  $('#goalEdit').onclick = () => {
    shownSide = S.side;
    draw();
    dialog.showModal();
  };
  $('#fClose').onclick = () => dialog.close();
  dialog.onclose = () => {
    dropUnknownGoal();
    reset();
  };
}

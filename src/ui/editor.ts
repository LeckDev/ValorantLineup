// Formulaire d'une lineup : compétence, intention, tirs, description, puis enregistrement.
import { lang, tr } from '../shared/i18n';
import { MAX_AIMS, type Lang, type Lineup, type Side, type Tech } from '../shared/types';
import { $, $$, $button, $dialog, $select, distance, make } from './dom';
import { goalSet, goalsFor } from './goals';
import { forgetViews } from './image-view';
import { goalButton, render } from './map';
import { addImage, drawEditor } from './shot-editor';
import { agent, isArrow, lineups, map, prefs, remember, S, state, unpin, type Ability } from './state';
import { autoLine, blankTech, MOVES, parseTech } from './tech';
import { close, open } from './viewer';

export const shotCount = () => $select('#fShots');
const abilityField = () => $select('#fAb');
const sideField = () => $select('#fSide');
const descField = () => $<HTMLTextAreaElement>('#fDesc');

export async function openForm(): Promise<void> {
  const draft = state.draft!;
  // Nouvelle lineup : on reprend les screens pris en jeu
  if (!draft.id && !draft.taken) {
    const c = await api.captures();
    if (c) {
      const images = c.aim.map((url) => ({ url, dots: [] }));
      Object.assign(draft, { images, pos: c.pos, result: c.result, taken: [c.pos, ...c.aim, c.result || ''] });
    }
  }
  // Places fixes : un screen retiré laisse la sienne vide. Une lineup importée peut en avoir plus
  draft.images = [...(draft.images || [])];
  while (draft.images.length < MAX_AIMS) draft.images.push({ url: '', dots: [] });
  const filled = draft.images.filter((i) => i.url).length;
  draft.most ??= filled;
  if (!draft.id && S.goal) {
    draft.ab ||= S.goal.ab;
    draft.goal ||= S.goal.name;
  }
  draft.ab ||= S.abs.size === 1 ? [...S.abs][0] : '';
  const desc = draft.desc || '';
  if (!draft.techs) {
    const old = parseTech(desc);
    draft.techs = [old || blankTech()];
    draft.auto = old ? [desc] : [];
  }
  while (draft.techs.length < 3) draft.techs.push(blankTech());
  draft.auto ||= draft.techs.map((t, i) => writtenLine(t, i, draft.shots || 1, desc));

  $<HTMLFormElement>('#dlg form').reset();
  $dialog('#dlg').returnValue = '';
  state.shot = Math.max(
    0,
    draft.images.findIndex((i) => i.url),
  );
  state.dest = 'aim';
  forgetViews();
  abilityField().replaceChildren(...agent().abilities.map((a) => new Option(a.displayName, a.slot)));
  abilityField().value = draft.ab;
  descField().value = desc;
  sideField().value = draft.side || S.side;
  shotCount().value = String(draft.shots || Math.min(3, Math.max(1, filled)));
  $('#move').hidden = !draft.id;
  $('[data-pick=video]').classList.toggle('on', !!draft.video);
  drawChoices();
  drawEditor();
  $dialog('#dlg').showModal();
}

/** Ligne générée d'un tir, telle qu'elle est dans la description : elle a pu être écrite dans l'autre langue. */
function writtenLine(t: Tech, i: number, shots: number, desc: string): string {
  const written = desc.split('\n');
  const line = (to: Lang) => autoLine(t, i, shots, to);
  const found = [lang, 'fr' as const, 'en' as const].map(line).find((s) => s && written.some((w) => w.startsWith(s)));
  return found ?? line(lang);
}

/** Met à jour la partie générée de chaque ligne en gardant ce qui a été ajouté à la main. */
export function syncDesc(): void {
  const draft = state.draft!;
  const auto = draft.auto!;
  const box = descField();
  const lines = box.value ? box.value.split('\n') : [];
  draft.techs!.forEach((t, i) => {
    const next = autoLine(t, i, +shotCount().value);
    const old = auto[i] || '';
    if (next === old) return;
    const j = old ? lines.findIndex((l) => l.startsWith(old)) : -1;
    if (j >= 0) {
      lines[j] = (next + lines[j].slice(old.length)).trimStart();
      if (!lines[j]) lines.splice(j, 1);
    } else if (next) lines.splice(i, 0, next);
    auto[i] = next;
  });
  box.value = lines.join('\n');
}

function choice(label: string, on: boolean, click: () => void): HTMLButtonElement {
  const onclick = () => {
    click();
    syncDesc();
    drawChoices();
  };
  return make('button', { type: 'button', textContent: label, className: on ? 'on' : '', onclick });
}

export function drawChoices(): void {
  const draft = state.draft!;
  $('#abPick').replaceChildren(...agent().abilities.map(abilityChoice));
  const goals = goalSet(abilityField().value, sideField().value as Side);
  $('#goalForm').hidden = !goals.length;
  $('#goalForm').replaceChildren(
    make('h4', { textContent: tr('Intention') }),
    ...goals.map(({ name, label }) =>
      goalButton(label, draft.goal === name, () => {
        draft.goal = draft.goal === name ? undefined : name;
        drawChoices();
      }),
    ),
  );
  const shots = +shotCount().value;
  $('#tech').replaceChildren(...draft.techs!.slice(0, shots).flatMap((t, i) => techRows(t, i, shots)));
}
function abilityChoice(a: Ability): HTMLButtonElement {
  const b = choice('', abilityField().value === a.slot, () => {
    abilityField().value = a.slot;
    if (!isArrow(a.slot)) state.draft!.techs!.forEach((t) => (t.charges = t.bounces = null));
  });
  b.append(make('img', { src: a.displayIcon }), a.displayName);
  return b;
}
/** Boutons d'un tir ; recliquer sur une valeur la retire. */
function techRows(t: Tech, i: number, shots: number): HTMLElement[] {
  const row = (className: string, ...items: HTMLElement[]) => {
    const d = make('div', { className }, ...items);
    d.style.marginBottom = '4px';
    return d;
  };
  const numbers = (title: string, key: 'charges' | 'bounces', max: number) => {
    const set = (v: number) => () => (t[key] = t[key] === v ? null : v);
    const buttons = Array.from({ length: max + 1 }, (_, v) => choice(String(v), t[key] === v, set(v)));
    return row('tabs', make('span', { textContent: title }), ...buttons);
  };
  const moves = MOVES.map((m) => {
    const on = t.moves.includes(m);
    return choice(tr(m), on, () => (t.moves = on ? t.moves.filter((x) => x !== m) : [...t.moves, m]));
  });
  // Des valeurs déjà enregistrées pour un autre sort restent affichées, pour pouvoir les retirer
  const counted = isArrow(abilityField().value) || t.charges != null || t.bounces != null;
  return [
    ...(shots > 1 ? [make('b', { textContent: tr('Tir {n}', { n: i + 1 }) })] : []),
    ...(counted ? [numbers(tr('Charges'), 'charges', 3), numbers(tr('Rebonds'), 'bounces', 2)] : []),
    row('tabs moves', ...moves),
  ];
}

/** Arrivée existante à reprendre : celle qui a été cliquée, sinon la plus proche du clic si elle est masquée. */
function sameArrival(ab: string): Lineup | undefined {
  const draft = state.draft!;
  // Une arrivée d'un autre sort n'est pas reprise : les deux icônes seraient l'une sur l'autre
  const aimed = draft.aimed?.find((o) => o.ab === ab);
  if (aimed) return aimed;
  const gap = (o: Lineup) => distance(o.end, draft.end!);
  return lineups()
    .filter((o) => o.id !== draft.id && o.map === map().uuid && o.agent === agent().uuid && o.ab === ab)
    .filter((o) => gap(o) < (draft.snap || 0))
    .sort((a, b) => gap(a) - gap(b))[0];
}

/** Lineup à enregistrer, sans les champs qui ne servent que pendant la saisie. */
function fromForm(): Lineup {
  const draft = state.draft!;
  const ab = abilityField().value;
  const near = sameArrival(ab);
  if (near) draft.end = near.end;
  const l = {
    map: map().uuid,
    agent: agent().uuid,
    ...draft,
    id: draft.id || Date.now(),
    ab,
    desc: descField().value,
    side: sideField().value as Side,
    shots: +shotCount().value,
  };
  l.images = l.images!.filter((i) => i.url); // un seul screen, même à la place 2 : lineup à un screen
  l.techs = l.techs!.slice(0, l.shots);
  if (!goalsFor(ab, l.side).includes(l.goal!)) delete l.goal;
  if (!l.result) delete l.result;
  for (const k of ['auto', 'snap', 'aimed', 'taken', 'most', 'tech', 'title', 'image'] as const) delete l[k];
  return l as Lineup;
}

async function save(): Promise<void> {
  const draft = state.draft!;
  const l = fromForm();
  S.side = l.side;
  // La lineup enregistrée doit rester visible
  if (S.goal && (l.ab !== S.goal.ab || l.goal !== S.goal.name)) S.goal = null;
  (prefs.lastAb ||= {})[l.agent] = l.ab;
  const data = lineups();
  const i = data.findIndex((o) => o.id === l.id);
  if (i < 0) data.push(l);
  else data[i] = l;
  if (draft.id) state.cur = l;
  await api.save(data);
  remember();
  if (draft.taken) await api.consume(draft.taken); // un screen pris depuis l'ouverture du formulaire reste en attente
}

async function onClose(): Promise<void> {
  const draft = state.draft!;
  const action = $dialog('#dlg').returnValue;
  const editing = !!draft.id;
  if (action === 'move') {
    draft.start = draft.end = undefined;
    return close();
  }
  if (action === 'ok') await save();
  state.draft = null;
  unpin();
  if (editing) open(state.cur);
  else render();
}

export function initEditor(): void {
  const dialog = $dialog('#dlg');
  const form = $<HTMLFormElement>('#dlg form');
  dialog.onclose = onClose;
  dialog.onkeydown = (e) => {
    if (!e.ctrlKey || e.key !== 'Enter') return;
    e.preventDefault();
    form.requestSubmit($button('#dlg [value=ok]'));
  };
  form.onsubmit = (e) => {
    if ((e.submitter as HTMLButtonElement | null)?.value !== 'ok' || abilityField().value) return;
    // Il manque la compétence : on la montre
    e.preventDefault();
    $('#abPick').style.outline = '2px solid #ff4655';
    setTimeout(() => ($('#abPick').style.outline = ''), 1200);
  };
  sideField().onchange = drawChoices; // les filtres dépendent du côté
  shotCount().onchange = () => {
    syncDesc();
    drawChoices();
  };
  $('#edit').onclick = () => {
    state.draft = structuredClone(state.cur);
    openForm();
  };
  // Redessiner la trajectoire : on revient sur la map en gardant ce qui a été saisi
  $('#move').onclick = () => {
    Object.assign(state.draft!, {
      ab: abilityField().value,
      desc: descField().value,
      side: sideField().value,
      shots: +shotCount().value,
    });
    dialog.close('move');
  };
  $$('[data-pick]').forEach((b) => {
    b.onclick = async () => {
      const url = await api.pick(b.dataset.pick!);
      if (!url) return;
      if (b.dataset.pick === 'image') return addImage(url);
      state.draft!.video = url;
      b.classList.add('on');
    };
  });
}

// Intentions (filtres) de chaque sort : celles d'origine, puis celles de l'utilisateur (voir filters.ts).
import type { Goal, Lineup, Side } from '../shared/types';
import { agent, lineups, pool, S, state } from './state';

const MOLLY = ['Anti-rush', 'Post-plant'];
const INFO = ['Info', 'Retake'];
// Par agent et par sort ; tant qu'un sort n'a pas été modifié dans la fenêtre des filtres
const GOALS: Record<string, Record<string, string[]>> = {
  '320b2a48-4d9b-a075-30f1-1f93a9b638fa': { Ability1: ['Anti-trap', ...MOLLY], Ability2: INFO }, // Sova
  '9f0d8ba9-4140-b941-57d3-a7ad57c6b417': { Ability1: MOLLY }, // Brimstone : Incendiary
  '707eab51-4836-f488-046a-cda6bf494859': { Grenade: MOLLY, Ability1: ['Execute', 'Retake'] }, // Viper : Snake Bite, Poison Cloud
  '1e58de9c-4950-5125-93e9-a0aee9f98746': { Grenade: MOLLY }, // Killjoy : Nanoswarm
  '601dbbe7-43ce-be57-2a40-4abd24953621': { Grenade: MOLLY, Ability2: INFO }, // KAY/O : FRAG/ment, ZERO/point
  'e370fa57-4757-3604-3648-499e1f642d3f': { Grenade: MOLLY }, // Gekko : Mosh Pit
  'f94c3b30-42be-e959-889c-5aa313dba261': { Ability2: MOLLY }, // Raze : Paint Shells
  'dade69b4-4f5a-8528-247b-219e5a1facd6': { Ability2: INFO }, // Fade : Haunt
};
// Texte affiché quand il diffère de la valeur enregistrée dans les lineups
const GOAL_LABELS: Record<string, string> = { 'Anti-trap': 'Utility', 'Anti-rush': 'Damage' };
const asGoal = (name: string): Goal => ({ name, label: GOAL_LABELS[name] || name });

/**
 * Filtres d'un sort pour un côté. Une intention présente dans les lineups mais inconnue ici (import) est ajoutée à la suite.
 * Jusqu'à la 1.4.4, la liste était rangée sous le sort seul : elle sert aux deux côtés tant qu'ils n'ont pas la leur.
 */
export function goalSet(slot: string, side: Side = S.side): Goal[] {
  const { uuid } = agent();
  const mine = state.goals[uuid];
  const own = mine?.[slot + '|' + side] || mine?.[slot] || (GOALS[uuid]?.[slot] || []).map(asGoal);
  const used = new Set<string>();
  for (const l of lineups()) if (l.agent === uuid && l.ab === slot && l.side === side && l.goal) used.add(l.goal);
  return [...own, ...[...used].filter((name) => !own.some((g) => g.name === name)).map(asGoal)];
}
export const goalsFor = (slot: string, side?: Side): string[] => goalSet(slot, side).map((g) => g.name);
export const goalLabel = (slot: string, name: string): string =>
  goalSet(slot).find((g) => g.name === name)?.label || name;

/** Oublie l'intention choisie si elle n'existe pas (ou plus) pour le côté affiché. */
export function dropUnknownGoal(): void {
  if (S.goal && !goalsFor(S.goal.ab).includes(S.goal.name)) S.goal = null;
}

/** Lineups affichables dont le sort a des intentions, mais qui n'en ont aucune de connue. */
export function unsorted(): Lineup[] {
  const known = Object.fromEntries(agent().abilities.map((a) => [a.slot, goalsFor(a.slot)]));
  return pool().filter((l) => known[l.ab]?.length && !known[l.ab].includes(l.goal!));
}

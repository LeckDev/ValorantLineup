// État de l'interface, partagé par tous ses modules, et données qui en découlent.
import { mergeKeys, type Keys } from '../shared/keys';
import type { Colors, Goals, Lineup, Side } from '../shared/types';
import { $select } from './dom';

// Données de valorant-api.com, réduites à ce qui sert ici
export interface GameMap {
  uuid: string;
  displayName: string;
  displayIcon: string;
  listViewIcon: string;
  splash: string;
  tacticalDescription?: string;
  callouts?: { regionName: string; superRegionName: string; location: { x: number; y: number } }[];
  xMultiplier: number;
  yMultiplier: number;
  xScalarToAdd: number;
  yScalarToAdd: number;
}
export interface Ability {
  slot: string;
  displayName: string;
  displayIcon: string;
}
export interface Agent {
  uuid: string;
  displayName: string;
  displayIcon: string;
  abilities: Ability[];
}

/** Lineup en cours de création ou de modification. */
export interface Draft extends Partial<Lineup> {
  /** Partie de la description écrite par les boutons, par tir. */
  auto?: string[];
  /** Lineups dont l'icône d'arrivée était sous le clic. */
  aimed?: Lineup[];
  /** Distance sous laquelle une arrivée existante est reprise. */
  snap?: number;
  /** Screens pris en jeu dont elle est remplie. */
  taken?: string[];
  /** Plus grand nombre de screens de visée atteint : au-delà, un tir s'ajoute. */
  most?: number;
}

interface State {
  maps: GameMap[];
  agents: Agent[];
  /** Absent tant que la liste n'est pas chargée, ou si elle est illisible. */
  data?: Lineup[];
  /** Lineup ouverte en grand. */
  cur: Lineup;
  tab: 'image' | 'video';
  /** Groupe survolé, et groupe verrouillé par un clic. */
  hover: string | null;
  pin: string | null;
  draft: Draft | null;
  /** Screen affiché. */
  shot: number;
  /** Image modifiée dans le formulaire. */
  dest: 'aim' | 'pos' | 'result';
  /** Lineups qui restent à trier, pendant le tri rapide. */
  sorting: number[] | null;
  goals: Goals;
  colors: Colors;
  keys: Keys;
  /** Export, import ou restauration en cours. */
  busy: boolean;
}
export const state: State = {
  maps: [],
  agents: [],
  cur: undefined as unknown as Lineup,
  tab: 'image',
  hover: null,
  pin: null,
  draft: null,
  shot: 0,
  dest: 'aim',
  sorting: null,
  goals: {},
  colors: {},
  keys: mergeKeys(),
  busy: false,
};

// Choix retenus d'un lancement à l'autre
interface Prefs {
  map?: string;
  agent: Record<string, string>;
  abs: Record<string, string[]>;
  view?: 'start' | 'end';
  creation?: boolean;
  lastAb?: Record<string, string>;
}
export const prefs: Prefs = { agent: {}, abs: {} };
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem('prefs')!));
} catch {
  // Réglages abîmés : on repart de ceux d'origine
}

/** Filtres de la map. */
export const S = {
  side: 'attaque' as Side,
  abs: new Set<string>(),
  fav: false,
  goal: null as { ab: string; name: string } | null,
  view: (prefs.view === 'start' ? 'start' : 'end') as 'start' | 'end',
};

export const map = (): GameMap => state.maps.find((m) => m.uuid === $select('#mapSel').value)!;
export const agent = (): Agent => state.agents.find((a) => a.uuid === $select('#agSel').value)!;
export const ability = (slot: string): Ability | undefined => agent().abilities.find((a) => a.slot === slot);
/** Lineups chargées. */
export const lineups = (): Lineup[] => state.data ?? [];

const SOVA = '320b2a48-4d9b-a075-30f1-1f93a9b638fa';
/** Charges et rebonds n'existent que pour les deux flèches de Sova. */
export const isArrow = (slot: string): boolean => agent().uuid === SOVA && ['', 'Ability1', 'Ability2'].includes(slot);

const abilitiesKey = () => map().uuid + '|' + agent().uuid;
export function remember(): void {
  prefs.map = map().uuid;
  prefs.agent[map().uuid] = agent().uuid;
  localStorage.setItem('prefs', JSON.stringify(prefs));
}
/** Reprend les compétences choisies la dernière fois pour cette map et cet agent. */
export function restoreAbilities(): void {
  S.goal = null;
  S.abs = new Set(prefs.abs[abilitiesKey()] || []);
  remember();
}
export function toggleAbility(slot: string): void {
  S.goal = null;
  if (!S.abs.delete(slot)) S.abs.add(slot);
  prefs.abs[abilitiesKey()] = [...S.abs];
  remember();
}

/** Lineups de la map, de l'agent et du côté affichés. */
export const pool = (): Lineup[] =>
  lineups().filter((l) => l.map === map().uuid && l.agent === agent().uuid && l.side === S.side);

/** Lineups affichées. Une intention remplace le filtre de compétences : elle désigne déjà le sort. */
export function list(): Lineup[] {
  const { goal, abs, fav } = S;
  const matches = (l: Lineup) => (goal ? l.ab === goal.ab && l.goal === goal.name : !abs.size || abs.has(l.ab));
  return pool().filter((l) => matches(l) && (!fav || l.fav));
}

export const unpin = (): void => {
  state.pin = state.hover = null;
};

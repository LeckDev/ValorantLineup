// Types partagés entre le processus principal et l'interface.
import type { Keys } from './keys';

export type Point = [x: number, y: number];
export type Side = 'attaque' | 'défense';
export type Lang = 'fr' | 'en';

/** Repère sur un screen, en % de l'image : un rond, ou un trait horizontal (h) ou vertical (v). */
export interface CircleMark {
  t?: undefined;
  x: number;
  y: number;
  r: number;
  z?: number;
}
export interface LineMark {
  t: 'h' | 'v';
  x: number;
  y: number;
  len: number;
  z?: number;
}
export type Mark = CircleMark | LineMark;

export interface Shot {
  url: string;
  dots: Mark[];
}

/** Réglages d'un tir : charges et rebonds (flèches de Sova) et mouvements. */
export interface Tech {
  charges: number | null;
  bounces: number | null;
  moves: string[];
}

/** Lineup enregistrée. Coordonnées sur 1024, avant rotation de la map. */
export interface Lineup {
  id: number;
  map: string;
  agent: string;
  side: Side;
  ab: string;
  start: Point;
  via?: Point[];
  end: Point;
  images: Shot[];
  pos?: string;
  result?: string;
  video?: string;
  desc?: string;
  shots?: number;
  techs?: Tech[];
  goal?: string;
  fav?: boolean;
  // Champs des premières versions, convertis au chargement
  image?: string;
  tech?: Tech;
  title?: string;
}

/** Filtre : `name` est enregistré dans les lineups et ne change jamais, `label` est le texte affiché. */
export interface Goal {
  name: string;
  label: string;
}
/** Filtres modifiés : agent → « sort|côté » → filtres. Une clé sans côté (avant la 1.4.5) vaut pour les deux. */
export type Goals = Record<string, Record<string, Goal[]>>;

export interface Colors {
  ac?: string;
  ac2?: string;
  bg?: string;
}

export interface Settings {
  keys?: Partial<Keys>;
  lang?: Lang;
  colors?: Colors;
  goals?: Goals;
  backupDir?: string;
}

export type CaptureKind = 'pos' | 'aim' | 'result';
/** Screens de visée par lineup, au plus. */
export const MAX_AIMS = 2;
/** Screens de la lineup en cours de création, pris dans n'importe quel ordre. Une visée supprimée laisse sa place vide ('') dans `aim`. */
export interface Capture {
  pos: string;
  aim: string[];
  result?: string;
}
/** Choix du screen à supprimer : d'abord le type, puis la visée s'il y en a plusieurs. */
export type Ask = '' | 'kind' | 'aim';

export interface PanelContent {
  images: Shot[];
  desc?: string;
  pos?: string;
  result?: string;
  pageKey?: string;
  title: string;
}

export interface Chip {
  key?: string;
  label: string;
  on?: boolean;
  off?: boolean;
  icon?: string;
}
/** Copie de la map affichée en jeu. */
export interface MapView {
  svg: string;
  vars: Record<string, string>;
  name: string;
  sub: string;
  empty: boolean;
  help: string;
  modes: Chip[];
  goals: Chip[];
}

export type ProgressKind = 'update' | 'export' | 'import';
export type OnProgress = (done: number, total: number) => void;

export type BackupPlace = 'pc' | 'dir';
export interface BackupVersion {
  name: string;
  at: number;
  count: number;
}
export interface BackupInfo {
  dir: string;
  error: string;
  list: (BackupVersion & { place: BackupPlace })[];
}

export interface ExportResult {
  count: number;
  size: number;
  missing: number;
}
export interface ImportResult {
  all: Lineup[];
  added: number;
  skipped: number;
}
export interface RestoreResult {
  all: Lineup[];
  missing: number;
}
export interface SetKeyResult {
  keys: Keys;
  error: string;
}

// Couleurs du menu et des vignettes : celles d'origine sont dans style.css, seules les couleurs choisies les remplacent.
import type { Colors } from '../shared/types';

type Theme = Required<Colors>;
const DEFAULTS: Theme = { ac: '#7c83ff', ac2: '#a67cff', bg: '#090b11' };
export const PRESETS: Theme[] = [
  DEFAULTS,
  { ac: '#ff4655', ac2: '#ff7a59', bg: '#120a0d' },
  { ac: '#19c79a', ac2: '#2fa8e0', bg: '#07110f' },
  { ac: '#2f8bff', ac2: '#28c3e8', bg: '#080e18' },
  { ac: '#f59e2e', ac2: '#f2c14e', bg: '#120e08' },
  { ac: '#e056b0', ac2: '#9a63f0', bg: '#11091a' },
];

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Luminance relative (WCAG), de 0 à 1. */
export function luminance(hex: string): number {
  const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = rgb(hex).map((v) => linear(v / 255));
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}
/** Mélange de deux couleurs ; k : part de la seconde. */
function blend(a: string, b: string, k: number): string {
  const to = rgb(b);
  const hex = (v: number, i: number) =>
    Math.round(v + (to[i] - v) * k)
      .toString(16)
      .padStart(2, '0');
  return '#' + rgb(a).map(hex).join('');
}
/** Le texte est clair : un fond trop lumineux est assombri. */
function darken(hex: string): string {
  for (let i = 0; i < 40 && luminance(hex) > 0.035; i++) hex = blend(hex, '#000000', 0.1);
  return hex;
}

// Trajectoires affichées ensemble : teintes voisines de la couleur principale, de clarté différente pour rester distinctes
const LINES = [
  'var(--ac)',
  'oklch(from var(--ac) .94 .05 h)',
  'oklch(from var(--ac) .8 .16 calc(h + 60))',
  'oklch(from var(--ac) .72 .17 calc(h - 60))',
  'oklch(from var(--ac) .87 .11 calc(h + 25))',
  'oklch(from var(--ac) .8 .13 calc(h + 115))',
];

/** Teinte des maps : le filtre de style.css tourne de 185° pour la couleur d'origine (237°). Un gris donne une map grise. */
function mapTint(hex: string): { turn: string; tint: string } {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let hue = 0;
  if (d) hue = 60 * (max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d);
  return {
    turn: Math.round((hue - 237 + 185 + 720) % 360) + 'deg',
    tint: (1.3 * Math.min(1, d / 100)).toFixed(2),
  };
}

/** Variables CSS à remplacer pour ces couleurs ; celles qui gardent leur valeur d'origine sont absentes. */
function variables({ ac, ac2, bg }: Theme): Record<string, string> {
  const vars: Record<string, string> = {};
  const dark = darken(bg);
  if (ac !== DEFAULTS.ac) {
    Object.assign(vars, { ac, mark: ac, ...mapTint(ac) });
    LINES.forEach((v, i) => (vars['l' + i] = v));
  }
  if (ac2 !== DEFAULTS.ac2) Object.assign(vars, { ac2, from: ac2 });
  if (bg !== DEFAULTS.bg) {
    const shades = { s0: 0.02, s1: 0.035, s2: 0.07, s3: 0.115, line: 0.14 };
    vars.bg = dark;
    for (const [name, part] of Object.entries(shades)) vars[name] = blend(dark, '#ffffff', part);
  }
  // Contours des boutons et des cadres : discrets au repos, francs au survol
  if (ac !== DEFAULTS.ac || bg !== DEFAULTS.bg) {
    vars.edge = ac + '3d';
    vars['edge-on'] = ac + 'b0';
    vars.line = blend(blend(dark, '#ffffff', 0.12), ac, 0.22);
  }
  // Texte des boutons colorés : foncé sur une couleur claire
  if (luminance(blend(ac, ac2, 0.5)) > 0.4) vars.on = '#10131c';
  return vars;
}

let applied: string[] = [];
/** Applique les couleurs choisies et rend celles qui sont affichées. Une valeur absente ou invalide garde l'origine. */
export function applyColors(own?: Colors): Theme {
  const color = (k: keyof Colors) => (/^#[0-9a-f]{6}$/i.test(own?.[k] ?? '') ? own![k]!.toLowerCase() : DEFAULTS[k]);
  const theme = { ac: color('ac'), ac2: color('ac2'), bg: color('bg') };
  const vars = variables(theme);
  const { style } = document.documentElement;
  for (const name of applied) style.removeProperty('--' + name);
  for (const name in vars) style.setProperty('--' + name, vars[name]);
  applied = Object.keys(vars);
  return theme;
}

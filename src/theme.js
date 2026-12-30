// Couleurs du menu : celles d'origine sont dans style.css, seules les couleurs choisies les remplacent
const COLORS_SET = { ac: '#7c83ff', ac2: '#a67cff', bg: '#090b11' };
const PRESETS = [['#7c83ff', '#a67cff', '#090b11'], ['#ff4655', '#ff7a59', '#120a0d'], ['#19c79a', '#2fa8e0', '#07110f'], ['#2f8bff', '#28c3e8', '#080e18'], ['#f59e2e', '#f2c14e', '#120e08'], ['#e056b0', '#9a63f0', '#11091a']];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const luminance = hex => rgb(hex).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const blend = (a, b, k) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');
// Le texte est clair : un fond trop lumineux est assombri
function darken(hex) { for (let i = 0; i < 40 && luminance(hex) > .035; i++) hex = blend(hex, '#000000', .1); return hex; }
// Trajectoires affichées ensemble : teintes voisines de la couleur principale, de clarté différente pour rester distinctes
const LINES = ['var(--ac)', 'oklch(from var(--ac) .94 .05 h)', 'oklch(from var(--ac) .8 .16 calc(h + 60))', 'oklch(from var(--ac) .72 .17 calc(h - 60))', 'oklch(from var(--ac) .87 .11 calc(h + 25))', 'oklch(from var(--ac) .8 .13 calc(h + 115))'];
// Teinte des maps : le filtre de style.css tourne de 185° pour la couleur d'origine (237°). Une couleur grise donne une map grise
function mapTint(hex) {
  const [r, g, b] = rgb(hex), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const hue = !d ? 0 : 60 * (max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d);
  return { turn: Math.round((hue - 237 + 185 + 720) % 360) + 'deg', tint: (1.3 * Math.min(1, d / 100)).toFixed(2) };
}
function applyColors(own) {
  const c = {}, root = document.documentElement.style;
  for (const k in COLORS_SET) c[k] = /^#[0-9a-f]{6}$/i.test(own?.[k]) ? own[k].toLowerCase() : COLORS_SET[k];
  for (const k of ['ac', 'ac2', 'bg', 's0', 's1', 's2', 's3', 'line', 'on', 'mark', 'from', 'turn', 'tint', 'edge', 'edge-on', ...LINES.map((_, i) => 'l' + i)]) root.removeProperty('--' + k);
  if (c.ac !== COLORS_SET.ac) { root.setProperty('--ac', c.ac); root.setProperty('--mark', c.ac); const m = mapTint(c.ac); root.setProperty('--turn', m.turn); root.setProperty('--tint', m.tint); LINES.forEach((v, i) => root.setProperty('--l' + i, v)); }
  if (c.ac2 !== COLORS_SET.ac2) { root.setProperty('--ac2', c.ac2); root.setProperty('--from', c.ac2); }
  if (c.bg !== COLORS_SET.bg) {
    const bg = darken(c.bg); root.setProperty('--bg', bg);
    for (const [k, part] of [['s0', .02], ['s1', .035], ['s2', .07], ['s3', .115], ['line', .14]]) root.setProperty('--' + k, blend(bg, '#ffffff', part));
  }
  // Contours des boutons et des cadres : discrets au repos, francs au survol
  if (c.ac !== COLORS_SET.ac || c.bg !== COLORS_SET.bg) {
    root.setProperty('--edge', c.ac + '3d'); root.setProperty('--edge-on', c.ac + 'b0');
    root.setProperty('--line', blend(blend(darken(c.bg), '#ffffff', .12), c.ac, .22));
  }
  // Texte des boutons colorés : foncé sur une couleur claire
  if (luminance(blend(c.ac, c.ac2, .5)) > .4) root.setProperty('--on', '#10131c');
  return c;
}
// Dans les vignettes, les couleurs viennent de main.js
if (window.api?.onColors) api.onColors(applyColors);

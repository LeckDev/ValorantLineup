// Sauvegarde automatique et restauration des lineups, sans dépendre d'Electron.
// <dossier>/listes/lineups-AAAAMMJJ-HHMMSS.json : les dernières versions de la liste ; <dossier>/media : les images et vidéos.
const fs = require('fs'), path = require('path');
const { pathToFileURL, fileURLToPath } = require('url');
const { mapMedia, isLineup } = require('./share');
const NAME = /^lineups-(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)\.json$/, KEEP = 10;
const lists = dest => path.join(dest, 'listes');

// Versions présentes, de la plus récente à la plus ancienne
function versions(dest) {
  const names = fs.existsSync(lists(dest)) ? fs.readdirSync(lists(dest)).filter(n => NAME.test(n)) : [];
  return names.sort().reverse();
}
function parse(text) {
  const list = JSON.parse(text);
  if (!Array.isArray(list) || !list.every(isLineup)) throw new Error('la liste des lineups est illisible');
  return list;
}
function describe(dest) {
  return versions(dest).flatMap(name => {
    const [, y, mo, d, h, mi, s] = NAME.exec(name);
    try { return [{ name, at: +new Date(y, mo - 1, d, h, mi, s), count: parse(fs.readFileSync(path.join(lists(dest), name), 'utf8')).length }]; }
    catch { return []; } // version abîmée : jamais proposée
  });
}
function newName(dest, date = new Date()) {
  const p = n => String(n).padStart(2, '0');
  // Toujours après la plus récente : le nom d'une version retirée ne doit pas resservir
  const [, y, mo, da, h, mi, s] = NAME.exec(versions(dest)[0] || '') || [], last = y ? +new Date(y, mo - 1, da, h, mi, +s + 1) : 0;
  for (let d = new Date(Math.max(date, last)); ; d.setSeconds(d.getSeconds() + 1)) {
    const name = `lineups-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.json`;
    if (!fs.existsSync(path.join(lists(dest), name))) return name;
  }
}
// Écrit à côté puis renommé : une copie interrompue ne laisse jamais un fichier incomplet sous le bon nom
async function copy(from, to) {
  const tmp = to + '.partiel';
  try { await fs.promises.copyFile(from, tmp); await fs.promises.rename(tmp, to); }
  catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
}
const local = url => { try { return fileURLToPath(url); } catch { return ''; } };
async function copyMedia(dest, list) {
  const urls = new Set(); mapMedia(list, url => { urls.add(url); return url; });
  const dir = path.join(dest, 'media');
  fs.mkdirSync(dir, { recursive: true });
  for (const url of urls) {
    const from = local(url), size = from && fs.statSync(from, { throwIfNoEntry: false })?.size;
    if (size === undefined || !from) continue; // image déjà perdue : rien à copier
    const to = path.join(dir, path.basename(from));
    if (fs.statSync(to, { throwIfNoEntry: false })?.size !== size) await copy(from, to);
  }
}
// Copie la liste, et les médias si demandé. `name` : version de cette session à compléter, sinon une nouvelle est créée.
// Rend le nom de la version écrite, ou `name` si la liste n'a pas changé. Une liste vide n'est jamais sauvegardée
async function saveTo(dest, db, { name, media } = {}) {
  if (!fs.existsSync(db)) return name;
  const text = fs.readFileSync(db, 'utf8'), list = parse(text);
  if (!list.length) return name;
  let failed;
  if (media) try { await copyMedia(dest, list); } catch (e) { failed = e; } // la liste est sauvée même si le disque est plein d'images
  fs.mkdirSync(lists(dest), { recursive: true });
  const [newest] = versions(dest);
  if (!newest || fs.readFileSync(path.join(lists(dest), newest), 'utf8') !== text) {
    name = name || newName(dest);
    const to = path.join(lists(dest), name);
    fs.writeFileSync(to + '.partiel', text); fs.renameSync(to + '.partiel', to);
    for (const old of versions(dest).slice(KEEP)) fs.rmSync(path.join(lists(dest), old), { force: true });
  }
  if (failed) throw failed;
  return name;
}
// Relit une version. Les images absentes de ce PC sont reprises du dossier de sauvegarde
function open(dest, name) {
  if (!NAME.test(name)) throw new Error('sauvegarde introuvable');
  return parse(fs.readFileSync(path.join(lists(dest), name), 'utf8'));
}
async function bringMedia(dest, list, mediaDir) {
  const jobs = new Map(); let missing = 0;
  const out = mapMedia(list, url => {
    const from = local(url);
    if (!from || fs.existsSync(from)) return url;
    const base = path.basename(from), here = path.join(mediaDir, base), saved = path.join(dest, 'media', base);
    if (!fs.existsSync(here)) { if (!fs.existsSync(saved)) { missing++; return url; } jobs.set(saved, here); }
    return pathToFileURL(here).href;
  });
  fs.mkdirSync(mediaDir, { recursive: true });
  for (const [from, to] of jobs) await copy(from, to);
  return { list: out, missing };
}
module.exports = { saveTo, describe, open, bringMedia, KEEP };

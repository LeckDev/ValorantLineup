// Sauvegarde automatique et restauration des lineups, sans dépendre d'Electron.
// <dossier>/listes/lineups-AAAAMMJJ-HHMMSS.json : les dernières versions de la liste ; <dossier>/media : les images et vidéos.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { BackupVersion, Lineup } from '../shared/types';
import { isLineup, mapMedia } from './share';

const NAME = /^lineups-(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)\.json$/;
export const KEEP = 10;
const lists = (dest: string) => path.join(dest, 'listes');

// Versions présentes, de la plus récente à la plus ancienne
function versions(dest: string): string[] {
  const names = fs.existsSync(lists(dest)) ? fs.readdirSync(lists(dest)).filter((n) => NAME.test(n)) : [];
  return names.sort().reverse();
}
function parse(text: string): Lineup[] {
  const list: unknown = JSON.parse(text);
  if (!Array.isArray(list) || !list.every(isLineup)) throw new Error('la liste des lineups est illisible');
  return list;
}
/** Date d'une version, tirée de son nom ; `later` : secondes à ajouter. */
function dateOf(name: string, later = 0): number {
  const [y, mo, d, h, mi, s] = NAME.exec(name)!.slice(1).map(Number);
  return +new Date(y, mo - 1, d, h, mi, s + later);
}
export function describe(dest: string): BackupVersion[] {
  return versions(dest).flatMap((name) => {
    try {
      return [{ name, at: dateOf(name), count: parse(fs.readFileSync(path.join(lists(dest), name), 'utf8')).length }];
    } catch {
      return [];
    } // version abîmée : jamais proposée
  });
}
function newName(dest: string, date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  // Toujours après la plus récente : le nom d'une version retirée ne doit pas resservir
  const [newest] = versions(dest);
  const last = newest ? dateOf(newest, 1) : 0;
  for (const d = new Date(Math.max(+date, last)); ; d.setSeconds(d.getSeconds() + 1)) {
    const name = `lineups-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.json`;
    if (!fs.existsSync(path.join(lists(dest), name))) return name;
  }
}
// Écrit à côté puis renommé : une copie interrompue ne laisse jamais un fichier incomplet sous le bon nom
async function copy(from: string, to: string): Promise<void> {
  const tmp = to + '.partiel';
  try {
    await fs.promises.copyFile(from, tmp);
    await fs.promises.rename(tmp, to);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e;
  }
}
const local = (url: string): string => {
  try {
    return fileURLToPath(url);
  } catch {
    return '';
  }
};
async function copyMedia(dest: string, list: Lineup[]): Promise<void> {
  const urls = new Set<string>();
  mapMedia(list, (url) => {
    urls.add(url);
    return url;
  });
  const dir = path.join(dest, 'media');
  fs.mkdirSync(dir, { recursive: true });
  for (const url of urls) {
    const from = local(url),
      size = from && fs.statSync(from, { throwIfNoEntry: false })?.size;
    if (size === undefined || !from) continue; // image déjà perdue : rien à copier
    const to = path.join(dir, path.basename(from));
    if (fs.statSync(to, { throwIfNoEntry: false })?.size !== size) await copy(from, to);
  }
}
// Copie la liste, et les médias si demandé. `name` : version de cette session à compléter, sinon une nouvelle est créée.
// Rend le nom de la version écrite, ou `name` si la liste n'a pas changé. Une liste vide n'est jamais sauvegardée
export async function saveTo(
  dest: string,
  db: string,
  { name, media }: { name?: string; media?: boolean } = {},
): Promise<string | undefined> {
  if (!fs.existsSync(db)) return name;
  const text = fs.readFileSync(db, 'utf8'),
    list = parse(text);
  if (!list.length) return name;
  let failed: unknown;
  if (media)
    try {
      await copyMedia(dest, list);
    } catch (e) {
      failed = e;
    } // la liste est sauvée même si le disque est plein d'images
  fs.mkdirSync(lists(dest), { recursive: true });
  const [newest] = versions(dest);
  if (!newest || fs.readFileSync(path.join(lists(dest), newest), 'utf8') !== text) {
    name = name || newName(dest);
    const to = path.join(lists(dest), name);
    fs.writeFileSync(to + '.partiel', text);
    fs.renameSync(to + '.partiel', to);
    for (const old of versions(dest).slice(KEEP)) fs.rmSync(path.join(lists(dest), old), { force: true });
  }
  if (failed) throw failed;
  return name;
}
// Relit une version. Les images absentes de ce PC sont reprises du dossier de sauvegarde
export function open(dest: string, name: string): Lineup[] {
  if (!NAME.test(name)) throw new Error('sauvegarde introuvable');
  return parse(fs.readFileSync(path.join(lists(dest), name), 'utf8'));
}
export async function bringMedia(
  dest: string,
  list: Lineup[],
  mediaDir: string,
): Promise<{ list: Lineup[]; missing: number }> {
  const jobs = new Map<string, string>();
  let missing = 0;
  const out = mapMedia(list, (url) => {
    const from = local(url);
    if (!from || fs.existsSync(from)) return url;
    const base = path.basename(from),
      here = path.join(mediaDir, base),
      saved = path.join(dest, 'media', base);
    if (!fs.existsSync(here)) {
      if (!fs.existsSync(saved)) {
        missing++;
        return url;
      }
      jobs.set(saved, here);
    }
    return pathToFileURL(here).href;
  });
  fs.mkdirSync(mediaDir, { recursive: true });
  for (const [from, to] of jobs) await copy(from, to);
  return { list: out, missing };
}

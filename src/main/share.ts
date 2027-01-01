// Export et import des lineups dans un seul fichier, images et vidéos incluses.
// Format : MAGIC, taille de l'en-tête (uint32), en-tête JSON { lineups }, puis les médias bruts à la suite.
// Les médias sont copiés en flux : un seul gros JSON dépasserait la taille maximale d'un texte (512 Mo).
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { ExportResult, Lineup, OnProgress } from '../shared/types';

/** Emplacement d'un média dans le fichier exporté ; `b64` : contenu lui-même, dans les fichiers de la version 1. */
interface MediaRef {
  ext: string;
  at: number;
  size: number;
  b64: string;
}
/** Lineup dont chaque média est remplacé par autre chose : un emplacement, une autre adresse… */
type WithMedia<M> = Omit<Lineup, 'pos' | 'video' | 'result' | 'image' | 'images'> & {
  pos?: M | '';
  video?: M | '';
  result?: M | '';
  image?: M | '';
  images?: { url: M; dots: Lineup['images'][number]['dots'] }[];
};
type Packed = WithMedia<MediaRef>;

const MAGIC = Buffer.from('LINEUPS2\n');
const TYPES = /^\.(png|jpe?g|webp|mp4|webm)$/i;

// Remplace chaque média par fn(média) ; une image pour laquelle fn ne rend rien est retirée
export function mapMedia<A, B>(list: WithMedia<A>[], fn: (media: A) => B) {
  return list.map((l) => {
    const images = l.images || (l.image ? [{ url: l.image, dots: [] }] : []);
    return {
      ...l,
      pos: l.pos && fn(l.pos),
      video: l.video && fn(l.video),
      ...(l.result && { result: fn(l.result) }),
      images: images.map((i) => ({ ...i, url: fn(i.url) })).filter((i) => i.url),
    };
  });
}

// onProgress(fait, total), en octets de médias
export async function exportTo(
  file: string,
  lineups: Lineup[],
  onProgress: OnProgress = () => {},
): Promise<ExportResult> {
  let done = 0;
  const media = new Map<string, { from: string; ref: Omit<MediaRef, 'b64'> }>();
  let at = 0,
    missing = 0;
  const packed = mapMedia(lineups, (url) => {
    const known = media.get(url);
    if (known) return known.ref;
    const from = fileURLToPath(url),
      size = fs.statSync(from, { throwIfNoEntry: false })?.size;
    if (size === undefined) {
      missing++;
      return '';
    }
    const ref = { ext: path.extname(from), at, size };
    at += size;
    media.set(url, { from, ref });
    return ref;
  });
  const head = Buffer.from(JSON.stringify({ lineups: packed })),
    len = Buffer.alloc(4);
  len.writeUInt32LE(head.length);
  // Écrit à côté puis renommé : un export interrompu n'écrase pas une ancienne sauvegarde
  const tmp = file + '.partiel';
  try {
    await pipeline(async function* () {
      yield Buffer.concat([MAGIC, len, head]);
      for (const { from, ref } of media.values()) {
        let n = 0;
        for await (const chunk of fs.createReadStream(from, { highWaterMark: 1 << 20 })) {
          n += chunk.length;
          yield chunk;
          onProgress((done += chunk.length), at);
        }
        if (n !== ref.size) throw new Error('une image a changé pendant l’export');
      }
    }, fs.createWriteStream(tmp));
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e;
  }
  return { count: lineups.length, size: fs.statSync(file).size, missing };
}

const isPoint = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const isText = (v: unknown) => typeof v === 'string';
/** Vérifie les champs indispensables d'une lineup venue d'un fichier. */
export function isLineup(l: Partial<Record<keyof Lineup, unknown>> | null | undefined): boolean {
  return !!l?.id && isText(l.map) && isText(l.agent) && isText(l.ab) && isPoint(l.start) && isPoint(l.end);
}

// Lit l'en-tête ; les fichiers de la version 1 sont un simple tableau JSON avec les médias en base64
async function read(file: string): Promise<{ lineups: Packed[]; body?: number; size?: number }> {
  const fd = await fs.promises.open(file);
  try {
    const { size } = await fd.stat(),
      start = Buffer.alloc(MAGIC.length + 4);
    await fd.read(start, 0, start.length, 0);
    if (!start.subarray(0, MAGIC.length).equals(MAGIC))
      return { lineups: JSON.parse(await fs.promises.readFile(file, 'utf8')) };
    const len = start.readUInt32LE(MAGIC.length),
      body = start.length + len;
    if (body > size) throw new Error('fichier incomplet');
    const head = Buffer.alloc(len);
    await fd.read(head, 0, len, start.length);
    return { lineups: JSON.parse(head.toString('utf8')).lineups, body, size };
  } finally {
    await fd.close();
  }
}

// Extrait les lineups absentes de `known` (identifiants) ; en cas d'échec, retire les fichiers déjà extraits
export async function importFrom(file: string, mediaDir: string, known: number[], onProgress: OnProgress = () => {}) {
  const { lineups, body = 0, size = 0 } = await read(file);
  if (!Array.isArray(lineups) || !lineups.every(isLineup)) throw new Error('ce n’est pas un export de lineups');
  const seen = new Set(known),
    fresh = lineups.filter((l) => !seen.has(l.id) && seen.add(l.id));
  const jobs = new Map<number | MediaRef, { f: MediaRef; dest: string }>();
  const added = mapMedia(fresh, (f) => {
    if (!TYPES.test(f.ext)) throw new Error('type de fichier refusé');
    const key = body ? f.at : f;
    const inside =
      Number.isSafeInteger(f.at) &&
      Number.isSafeInteger(f.size) &&
      f.at >= 0 &&
      f.size >= 0 &&
      body + f.at + f.size <= size;
    if (body && !inside) throw new Error('fichier incomplet');
    const job = jobs.get(key) || { f, dest: path.join(mediaDir, randomUUID() + f.ext.toLowerCase()) };
    jobs.set(key, job);
    return pathToFileURL(job.dest).href;
  }) as Lineup[];
  fs.mkdirSync(mediaDir, { recursive: true });
  const undo = () => {
    for (const { dest } of jobs.values()) fs.rmSync(dest, { force: true });
  };
  const weigh = (f: MediaRef) => (body ? f.size : f.b64.length);
  let done = 0,
    total = 0;
  for (const { f } of jobs.values()) total += weigh(f);
  const count = async function* (source: AsyncIterable<Buffer>) {
    for await (const chunk of source) {
      yield chunk;
      onProgress((done += chunk.length), total);
    }
  };
  try {
    for (const { f, dest } of jobs.values()) {
      if (!body) {
        await fs.promises.writeFile(dest, Buffer.from(f.b64, 'base64'));
        onProgress((done += weigh(f)), total);
      } else if (!f.size) await fs.promises.writeFile(dest, '');
      else
        await pipeline(
          fs.createReadStream(file, { start: body + f.at, end: body + f.at + f.size - 1 }),
          count,
          fs.createWriteStream(dest),
        );
    }
  } catch (e) {
    undo();
    throw e;
  }
  return { added, skipped: lineups.length - fresh.length, undo };
}

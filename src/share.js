// Export et import des lineups dans un seul fichier, images et vidéos incluses.
// Format : MAGIC, taille de l'en-tête (uint32), en-tête JSON { lineups }, puis les médias bruts à la suite.
// Les médias sont copiés en flux : un seul gros JSON dépasserait la taille maximale d'un texte (512 Mo).
const fs = require('fs'), path = require('path'), { pipeline } = require('stream/promises');
const { pathToFileURL, fileURLToPath } = require('url'), { randomUUID } = require('crypto');
const MAGIC = Buffer.from('LINEUPS2\n');
const TYPES = /^\.(png|jpe?g|webp|mp4|webm)$/i;

// Remplace chaque média par fn(média) ; une image pour laquelle fn ne rend rien est retirée
const mapMedia = (list, fn) => list.map(l => ({ ...l, pos: l.pos && fn(l.pos), video: l.video && fn(l.video), ...(l.result && { result: fn(l.result) }),
  images: (l.images || (l.image ? [{ url: l.image, dots: [] }] : [])).map(i => ({ ...i, url: fn(i.url) })).filter(i => i.url) }));

// onProgress(fait, total), en octets de médias
async function exportTo(file, lineups, onProgress = () => {}) {
  let done = 0;
  const media = new Map();
  let at = 0, missing = 0;
  const packed = mapMedia(lineups, url => {
    if (media.has(url)) return media.get(url).ref;
    const from = fileURLToPath(url), size = fs.statSync(from, { throwIfNoEntry: false })?.size;
    if (size === undefined) { missing++; return ''; }
    const ref = { ext: path.extname(from), at, size };
    at += size;
    media.set(url, { from, ref });
    return ref;
  });
  const head = Buffer.from(JSON.stringify({ lineups: packed })), len = Buffer.alloc(4);
  len.writeUInt32LE(head.length);
  // Écrit à côté puis renommé : un export interrompu n'écrase pas une ancienne sauvegarde
  const tmp = file + '.partiel';
  try {
    await pipeline(async function* () {
      yield Buffer.concat([MAGIC, len, head]);
      for (const { from, ref } of media.values()) {
        let n = 0;
        for await (const chunk of fs.createReadStream(from, { highWaterMark: 1 << 20 })) { n += chunk.length; yield chunk; onProgress(done += chunk.length, at); }
        if (n !== ref.size) throw new Error('une image a changé pendant l’export');
      }
    }, fs.createWriteStream(tmp));
    fs.renameSync(tmp, file);
  } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
  return { count: lineups.length, size: fs.statSync(file).size, missing };
}

const isPoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const isLineup = l => l && l.id && typeof l.map === 'string' && typeof l.agent === 'string' && typeof l.ab === 'string' && isPoint(l.start) && isPoint(l.end);

// Lit l'en-tête ; les fichiers de la version 1 sont un simple tableau JSON avec les médias en base64
async function read(file) {
  const fd = await fs.promises.open(file);
  try {
    const { size } = await fd.stat(), start = Buffer.alloc(MAGIC.length + 4);
    await fd.read(start, 0, start.length, 0);
    if (!start.subarray(0, MAGIC.length).equals(MAGIC)) return { lineups: JSON.parse(await fs.promises.readFile(file, 'utf8')) };
    const len = start.readUInt32LE(MAGIC.length), body = start.length + len;
    if (body > size) throw new Error('fichier incomplet');
    const head = Buffer.alloc(len);
    await fd.read(head, 0, len, start.length);
    return { lineups: JSON.parse(head.toString('utf8')).lineups, body, size };
  } finally { await fd.close(); }
}

// Extrait les lineups absentes de `known` (identifiants) ; en cas d'échec, retire les fichiers déjà extraits
async function importFrom(file, mediaDir, known, onProgress = () => {}) {
  const { lineups, body, size } = await read(file);
  if (!Array.isArray(lineups) || !lineups.every(isLineup)) throw new Error('ce n’est pas un export de lineups');
  const seen = new Set(known), fresh = lineups.filter(l => !seen.has(l.id) && seen.add(l.id));
  const jobs = new Map();
  const added = mapMedia(fresh, f => {
    if (!TYPES.test(f.ext)) throw new Error('type de fichier refusé');
    const key = body ? f.at : f;
    if (body && !(Number.isSafeInteger(f.at) && Number.isSafeInteger(f.size) && f.at >= 0 && f.size >= 0 && body + f.at + f.size <= size)) throw new Error('fichier incomplet');
    if (!jobs.has(key)) jobs.set(key, { f, dest: path.join(mediaDir, randomUUID() + f.ext.toLowerCase()) });
    return pathToFileURL(jobs.get(key).dest).href;
  });
  fs.mkdirSync(mediaDir, { recursive: true });
  const undo = () => { for (const { dest } of jobs.values()) fs.rmSync(dest, { force: true }); };
  const weigh = f => (body ? f.size : f.b64.length);
  let done = 0, total = 0;
  for (const { f } of jobs.values()) total += weigh(f);
  const count = async function* (source) { for await (const chunk of source) { yield chunk; onProgress(done += chunk.length, total); } };
  try {
    for (const { f, dest } of jobs.values()) {
      if (!body) { await fs.promises.writeFile(dest, Buffer.from(f.b64, 'base64')); onProgress(done += weigh(f), total); }
      else if (!f.size) await fs.promises.writeFile(dest, '');
      else await pipeline(fs.createReadStream(file, { start: body + f.at, end: body + f.at + f.size - 1 }), count, fs.createWriteStream(dest));
    }
  } catch (e) { undo(); throw e; }
  return { added, skipped: lineups.length - fresh.length, undo };
}
module.exports = { exportTo, importFrom, mapMedia, isLineup };

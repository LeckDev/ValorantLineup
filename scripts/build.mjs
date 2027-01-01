// Assemble src/ dans out/ : processus principal, ponts et pages.
//   node scripts/build.mjs           fabrication
//   node scripts/build.mjs --watch   refait out/ à chaque changement
//   node scripts/build.mjs --test    variante dans out-test/, avec les accès utilisés par les tests
import { context } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import { watch } from 'node:fs';

const test = process.argv.includes('--test');
const watching = process.argv.includes('--watch');
const out = test ? 'out-test' : 'out';
const STATIC = ['index.html', 'panel.html', 'map.html', 'queue.html', 'capture.html', 'style.css', 'logo.png'];

const common = { bundle: true, outdir: out, logLevel: 'warning', sourcemap: test || watching ? 'inline' : false };
const node = {
  ...common,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  external: ['electron', 'electron-updater', 'koffi'],
  entryPoints: test
    ? ['src/main/share.ts', 'src/main/backup.ts', 'src/main/captures.ts', 'src/shared/keys.ts', 'src/shared/i18n.ts']
    : ['src/main/main.ts', 'src/preload/preload.ts', 'src/preload/capture-preload.ts'],
  entryNames: '[name]',
};
const browser = {
  ...common,
  platform: 'browser',
  target: 'chrome140',
  format: 'iife',
  entryPoints: {
    // Pages dont les tests lisent l'état
    index: test ? 'test/pages/index.ts' : 'src/ui/index.ts',
    queue: test ? 'test/pages/queue.ts' : 'src/ui/queue.ts',
    panel: 'src/ui/panel.ts',
    map: 'src/ui/map-panel.ts',
    capture: 'src/ui/capture.ts',
  },
};

const copyStatic = () => Promise.all(STATIC.map((f) => cp(`src/ui/${f}`, `${out}/${f}`)));

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const builds = await Promise.all([context(node), context(browser)]);
await Promise.all([copyStatic(), ...builds.map((b) => b.rebuild())]);

if (watching) {
  await Promise.all(builds.map((b) => b.watch()));
  watch('src/ui', (_, file) => {
    if (STATIC.includes(file)) copyStatic().catch((e) => console.error(e.message));
  });
  console.log('out/ est refait à chaque changement (Ctrl+C pour arrêter)');
} else {
  await Promise.all(builds.map((b) => b.dispose()));
}

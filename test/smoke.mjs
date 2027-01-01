// Démarre la vraie application (dossier dist/win-unpacked ou chemin donné) et vérifie qu'elle se charge.
import { _electron } from 'playwright';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
const executablePath = path.resolve(process.argv[2] || 'dist/win-unpacked/Lineup Overlay.exe');
const app = await _electron.launch({ executablePath });
const child = app.process();
child.stderr.on('data', (d) => process.stderr.write(d));
// Une erreur non gérée ouvrirait une boîte de dialogue invisible ici : on l'affiche et on échoue
await app.evaluate(() => {
  process.on('uncaughtException', (e) => {
    console.error('ERREUR NON GÉRÉE', e.stack);
    process.exit(3);
  });
});
let ok = false;
try {
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    page = app.windows().find((w) => w.url().includes('/index.html'));
    if (!page) await new Promise((r) => setTimeout(r, 500));
  }
  if (!page) throw new Error('fenêtre principale introuvable');
  await page.waitForFunction(
    () =>
      document.querySelectorAll('#mapSel option').length > 5 && document.querySelectorAll('#agSel option').length > 10,
    null,
    { timeout: 60000 },
  );
  await page.evaluate(() => {
    const s = document.querySelector('#agSel');
    s.value = [...s.options].find((o) => o.text === 'Sova').value;
    s.onchange();
  });
  await page.waitForTimeout(3000);
  const goals = await page.locator('#goalBar button').allInnerTexts();
  if (goals.length !== 5) throw new Error('intentions de Sova absentes : ' + goals);
  mkdirSync('test-results', { recursive: true });
  await page.screenshot({ path: 'test-results/accueil.png' });
  await page.click('#mapCard button');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'test-results/maps.png' });
  console.log(
    'Application démarrée, version',
    await app.evaluate(({ app }) => app.getVersion()),
    goals.join(' | ').replaceAll('\n', ' '),
  );
  ok = true;
} catch (e) {
  console.error('ÉCHEC :', e.message); // la sortie forcée plus bas masquerait l'erreur
} finally {
  // Même chemin que le bouton ✕ ; l'application doit se fermer seule en moins de 15 s
  const exited = new Promise((r) => child.once('exit', (code) => r(code ?? 'signal')));
  app
    .evaluate(({ app }) => {
      setTimeout(() => app.quit(), 100);
    })
    .catch(() => {});
  const code = await Promise.race([exited, new Promise((r) => setTimeout(r, 15000, 'bloquée'))]);
  console.log('Fermeture :', code);
  if (code === 'bloquée') child.kill();
  process.exit(ok && code === 0 ? 0 : 1);
}

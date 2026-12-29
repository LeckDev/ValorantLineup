// Démarre la vraie application (dossier dist/win-unpacked ou chemin donné) et vérifie qu'elle se charge.
import { _electron } from 'playwright';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
const executablePath = path.resolve(process.argv[2] || 'dist/win-unpacked/Lineup Overlay.exe');
const app = await _electron.launch({ executablePath });
try {
  let page;
  for (let i = 0; i < 60 && !page; i++) { page = app.windows().find(w => w.url().endsWith('index.html')); if (!page) await new Promise(r => setTimeout(r, 500)); }
  if (!page) throw new Error('fenêtre principale introuvable');
  await page.waitForFunction(() => document.querySelectorAll('#mapSel option').length > 5 && document.querySelectorAll('#agSel option').length > 10, null, { timeout: 60000 });
  await page.evaluate(() => { const s = document.querySelector('#agSel'); s.value = [...s.options].find(o => o.text === 'Sova').value; s.onchange(); });
  await page.waitForTimeout(3000);
  const goals = await page.locator('#goalBar button').allInnerTexts();
  if (goals.length !== 5) throw new Error('intentions de Sova absentes : ' + goals);
  mkdirSync('test-results', { recursive: true });
  await page.screenshot({ path: 'test-results/accueil.png' });
  await page.click('#mapCard button'); await page.waitForTimeout(2500);
  await page.screenshot({ path: 'test-results/maps.png' });
  console.log('Application démarrée, version', await app.evaluate(({ app }) => app.getVersion()), goals.join(' | '));
} finally { await app.close(); }

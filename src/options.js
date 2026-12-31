// Fenêtre d'options : couleurs, raccourcis et sauvegarde (boutons Importer et Exporter dans app.js)
let recording = null;
function drawKeys(error = '') {
  const groups = [...new Set(SHORTCUTS.map(s => s.group))];
  $('#keyList').replaceChildren(...groups.map(g => {
    const box = document.createElement('section'), h = document.createElement('h4'); h.textContent = tr(g);
    box.append(h, ...SHORTCUTS.filter(s => s.group === g).map(s => {
      const row = document.createElement('label'), b = document.createElement('button');
      row.textContent = shortcutLabel(s);
      if (s.id === 'mod') {
        const sel = document.createElement('select'); sel.dataset.key = s.id;
        sel.append(...MODS.map(m => new Option(m ? keyLabel(m) + ' + …' : tr('Aucune'), m, false, m === keys.mod)));
        sel.onchange = async () => { const r = await api.setKey('mod', sel.value); setKeys(r.keys); drawKeys(r.error); };
        row.append(sel);
        return row;
      }
      b.type = 'button'; b.dataset.key = s.id; b.className = recording === s.id ? 'on' : '';
      b.textContent = recording === s.id ? tr('Appuie…') : keyLabel(keys[s.id]);
      b.onclick = () => record(recording === s.id ? null : s.id);
      row.append(b);
      return row;
    }));
    return box;
  }));
  $('#keyError').textContent = error;
}
// Pendant la saisie, main.js libère les raccourcis en place pour qu'ils puissent être tapés ici
function record(id, error) { recording = id; api.recording(!!id); drawKeys(error); }
// Alt tapé seul est accepté pour la vignette de la map : il est pris en compte au relâchement
let altAlone = false;
window.addEventListener('keyup', async e => {
  if (recording !== 'map' || e.key !== 'Alt' || !altAlone) return;
  e.preventDefault(); altAlone = false;
  setKeys((await api.setKey('map', 'Alt')).keys); record(null);
}, true);
window.addEventListener('keydown', async e => {
  if (!recording) return;
  altAlone = e.key === 'Alt' && (altAlone || !e.repeat);
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.repeat || ['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return;
  if (e.key === 'Escape') return record(null);
  const id = recording, key = e.key === 'Backspace' ? '' : keyOf(e);
  if (!key && e.key !== 'Backspace') return drawKeys(tr('Cette touche n’est pas utilisable.'));
  const r = await api.setKey(id, key);
  setKeys(r.keys);
  // En cas de refus, on reste en saisie pour essayer une autre touche
  if (recording === id) record(r.error ? id : null, r.error);
}, true);
window.addEventListener('blur', () => { if (recording) record(null); });
$('#options').oncancel = e => { if (recording) e.preventDefault(); };
$('#options').onclose = () => { if (recording) record(null); };
function optTab(id) {
  if (recording) record(null);
  $$('[data-opt]').forEach(b => b.classList.toggle('on', b.dataset.opt === id));
  $$('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== id);
  if (id === 'backup') api.backup().then(drawBackup);
}
$$('[data-opt]').forEach(b => b.onclick = () => optTab(b.dataset.opt));
$('#opts').onclick = () => { drawKeys(); drawColors(); optTab('general'); $('#options').showModal(); };
$('#optClose').onclick = () => $('#options').close();
$('#keyReset').onclick = async () => { setKeys(await api.resetKeys()); record(null); };
// Langue, à côté de l'engrenage : main.js recharge les fenêtres dans l'autre langue
$('#lang').textContent = lang.toUpperCase();
$('#lang').title = tr('Passer en anglais');
$('#lang').onclick = () => api.setSettings({ lang: lang === 'fr' ? 'en' : 'fr' });
// Couleurs : visibles pendant le choix, enregistrées à la fin
function drawColors() {
  const c = applyColors(colors);
  $$('[data-color]').forEach(i => i.value = c[i.dataset.color]);
  $('#presets').replaceChildren(...PRESETS.map(([ac, ac2, bg]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.title = b.ariaLabel = ac; b.style.background = `linear-gradient(135deg,${ac} 0 40%,${ac2} 40% 70%,${bg} 70%)`;
    b.className = c.ac === ac && c.ac2 === ac2 && c.bg === bg ? 'on' : '';
    b.onclick = () => saveColors({ ac, ac2, bg });
    return b;
  }));
}
function saveColors(c) { colors = c; drawColors(); return api.setSettings({ colors }); }
const picked = () => Object.fromEntries($$('[data-color]').map(i => [i.dataset.color, i.value]));
$$('[data-color]').forEach(i => { i.oninput = () => applyColors(picked()); i.onchange = () => saveColors(picked()); });
$('#colorReset').onclick = () => saveColors({});
// Sauvegarde automatique et restauration (backup.js)
let sureRestore = null;
function drawBackup(b) {
  sureRestore = null;
  $('#bDir').textContent = b.dir ? tr('Liste et images copiées dans : {dir}', { dir: b.dir }) : tr('Aucun dossier choisi : tes images ne sont pas sauvegardées.');
  $('#bDir').classList.toggle('warn', !b.dir);
  $('#bError').textContent = b.error ? tr('Dernière sauvegarde impossible : {error}', { error: tr(b.error) }) : '';
  $('#bStop').hidden = !b.dir;
  const when = at => new Date(at).toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  $('#bList').replaceChildren(...b.list.map(v => new Option(`${when(v.at)} · ${plural(v.count, 'lineup')} · ${tr(v.place === 'pc' ? 'ce PC' : 'dossier')}`, v.place + '|' + v.name)));
  if (!b.list.length) $('#bList').append(new Option(tr('Aucune sauvegarde pour l’instant'), ''));
  $('#bRestore').disabled = !b.list.length; $('#bRestore').textContent = tr('Restaurer');
}
$('#bList').onchange = () => { sureRestore = null; $('#bRestore').textContent = tr('Restaurer'); };
$('#bChoose').onclick = async () => {
  const label = $('#bChoose').textContent;
  $('#bChoose').disabled = true; $('#bChoose').textContent = tr('Copie en cours…');
  try { drawBackup(await api.backupDir()); } catch (e) { popup(tr('Sauvegarde impossible'), cause(e), 'error'); }
  $('#bChoose').disabled = false; $('#bChoose').textContent = label;
};
$('#bStop').onclick = async () => drawBackup(await api.backupStop());
$('#bRestore').onclick = () => {
  const id = $('#bList').value;
  if (sureRestore !== id) { sureRestore = id; $('#bRestore').textContent = tr('Confirmer : remplacer mes lineups'); return; }
  sureRestore = null;
  $('#bRestore').textContent = tr('Restaurer');
  transfer($('#bRestore'), tr('Copie en cours…'), tr('Restauration impossible'), async () => {
    const r = await api.restore(...id.split('|'));
    if (!data) return location.reload(); // la liste était illisible au démarrage
    adopt(r.all); draft = null; $('#options').close(); close();
    return [tr('Restauration terminée'), tr('{what} dans ta liste.', { what: plural(r.all.length, 'lineup') }) + (r.missing ? '\n' + tr('{what} introuvable{s} sur le disque.', { what: plural(r.missing, 'image'), s: r.missing > 1 ? 's' : '' }) : '')];
  });
};

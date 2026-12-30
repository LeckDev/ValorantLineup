// Fenêtre d'options : raccourcis et sauvegarde des lineups (boutons Importer et Exporter dans app.js)
let recording = null;
function drawKeys(error = '') {
  const groups = [...new Set(SHORTCUTS.map(s => s.group))];
  $('#keyList').replaceChildren(...groups.map(g => {
    const box = document.createElement('section'), h = document.createElement('h4'); h.textContent = g;
    box.append(h, ...SHORTCUTS.filter(s => s.group === g).map(s => {
      const row = document.createElement('label'), b = document.createElement('button');
      row.textContent = s.label;
      b.type = 'button'; b.dataset.key = s.id; b.className = recording === s.id ? 'on' : '';
      b.textContent = recording === s.id ? 'Appuie…' : keyLabel(keys[s.id]);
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
window.addEventListener('keydown', async e => {
  if (!recording) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.repeat || ['Control', 'Alt', 'Shift', 'Meta', 'AltGraph'].includes(e.key)) return;
  if (e.key === 'Escape') return record(null);
  const id = recording, key = e.key === 'Backspace' ? '' : keyOf(e);
  if (!key && e.key !== 'Backspace') return drawKeys('Cette touche n’est pas utilisable.');
  const r = await api.setKey(id, key);
  setKeys(r.keys);
  // En cas de refus, on reste en saisie pour essayer une autre touche
  if (recording === id) record(r.error ? id : null, r.error);
}, true);
window.addEventListener('blur', () => { if (recording) record(null); });
$('#options').oncancel = e => { if (recording) e.preventDefault(); };
$('#options').onclose = () => { if (recording) record(null); };
$('#opts').onclick = () => { drawKeys(); $('#options').showModal(); };
$('#optClose').onclick = () => $('#options').close();
$('#keyReset').onclick = async () => { setKeys(await api.resetKeys()); record(null); };

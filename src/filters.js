// Fenêtre des filtres (intentions) de l'agent affiché : créer, renommer, supprimer, pour un côté à la fois. Chaque changement est enregistré aussitôt
let goalSide = 'attaque';
const goalUsers = (slot, side, name) => data.filter(l => l.agent === agent().uuid && l.ab === slot && l.side === side && l.goal === name);
async function setGoals(slot, side, list) {
  goals = { ...goals, [agent().uuid]: { ...goals[agent().uuid], [slot + '|' + side]: list } };
  await api.setSettings({ goals });
  if (!$('#filters').open) reset(); // fenêtre fermée pendant la saisie
}
function drawFilters(error = '') {
  $('#fTitle').textContent = tr('Filtres de {agent}', { agent: agent().displayName });
  $('#fError').textContent = error;
  const side = goalSide; // gardé : changer de côté termine d'abord la saisie en cours
  $$('[data-fside]').forEach(b => { b.classList.toggle('on', b.dataset.fside === side); b.onclick = () => { goalSide = b.dataset.fside; drawFilters(); }; });
  $('#fList').replaceChildren(...agent().abilities.map(a => {
    const box = document.createElement('section'), h = document.createElement('h4'), img = new Image(), list = goalSet(a.slot, side);
    img.src = a.displayIcon; h.append(img, a.displayName);
    const row = (g, i) => {
      const line = document.createElement('div'), input = document.createElement('input'), del = document.createElement('button');
      line.className = 'frow';
      Object.assign(input, { value: g?.label || '', maxLength: 16, placeholder: tr('Nom du filtre') });
      input.setAttribute('aria-label', tr('Nom du filtre'));
      input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } };
      input.onchange = async () => {
        const label = input.value.trim(), same = s => s.toLowerCase() === label.toLowerCase();
        if (!label) return drawFilters();
        if (list.some((o, j) => j !== i && same(o.label))) return drawFilters(tr('Ce filtre existe déjà pour cette compétence.'));
        // `name` est la valeur enregistrée dans les lineups : elle ne change jamais, seul le texte affiché change
        let name = label;
        for (let n = 2; !g && list.some(o => o.name === name); n++) name = `${label} ${n}`;
        await setGoals(a.slot, side, g ? list.map(o => o === g ? { ...o, label } : o) : [...list, { name, label }]);
        drawFilters();
      };
      line.append(input);
      if (!g) return line;
      const used = goalUsers(a.slot, side, g.name);
      del.type = 'button'; del.title = tr('Supprimer ce filtre'); del.textContent = '✕';
      del.onclick = async () => {
        // Un filtre vide se supprime tout de suite : il n'y a rien à perdre
        if (used.length && !await confirmGoal(g.label, side, used.length)) return;
        used.forEach(l => { delete l.goal; });
        if (used.length) await api.save(data);
        await setGoals(a.slot, side, list.filter(o => o !== g));
        drawFilters();
      };
      line.append(Object.assign(document.createElement('small'), { textContent: used.length }), del);
      return line;
    };
    const add = document.createElement('button');
    add.type = 'button'; add.textContent = tr('+ Ajouter');
    add.onclick = () => { const line = row(null, -1); add.replaceWith(line); line.querySelector('input').focus(); };
    box.dataset.slot = a.slot; box.append(h, ...list.map(row), add);
    return box;
  }));
}
function confirmGoal(name, side, n) {
  return popup(tr(side === 'défense' ? 'Supprimer le filtre « {name} » en défense ?' : 'Supprimer le filtre « {name} » en attaque ?', { name }),
    n > 1 ? tr('{n} lineups n’auront plus de filtre. Elles restent enregistrées.', { n }) : tr('1 lineup n’aura plus de filtre. Elle reste enregistrée.'), 'sure');
}
$('#goalEdit').onclick = () => { goalSide = S.side; drawFilters(); $('#filters').showModal(); };
$('#fClose').onclick = () => $('#filters').close();
$('#filters').onclose = () => { if (S.goal && !goalsFor(S.goal.ab).includes(S.goal.name)) S.goal = null; reset(); };

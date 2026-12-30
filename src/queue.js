// Screens en attente (mode création) : une pastille par type de screen de la lineup en cours
const KINDS = [['pos', 'Position'], ['aim', 'Visée'], ['result', 'Résultat']];
api.onQueue((q, keys) => {
  const last = q[q.length - 1], current = last && !last.done ? last : null; // après « Lineup suivante », la lineup en cours est vide
  const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
  const items = KINDS.flatMap(([kind, label]) => {
    const n = kind === 'aim' ? current?.aim.length : current?.[kind] ? 1 : 0;
    if (!n) return [];
    const s = document.createElement('span');
    if (keys[kind]) s.append(add('kbd', keyLabel(keys[kind])));
    s.append(label);
    if (n > 1) s.append(add('b', `×${n}`));
    return [s];
  });
  const ready = q.length - (current ? 1 : 0);
  if (ready) items.push(add('small', `${current ? '+ ' : ''}${ready} lineup${ready > 1 ? 's' : ''} en attente`));
  document.querySelector('#queue').replaceChildren(...items);
});

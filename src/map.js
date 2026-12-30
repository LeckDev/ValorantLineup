// Vignette de la map en jeu : copie de la map de l'overlay, filtrée au clavier (voir mapView dans app.js)
const $ = s => document.querySelector(s);
const chips = list => list.map(({ key, label, on, off }) => {
  const s = document.createElement('span'); s.className = on ? 'on' : off ? 'off' : '';
  if (key) s.append(Object.assign(document.createElement('kbd'), { textContent: key }));
  s.append(label);
  return s;
});
api.onMapView(v => {
  $('#box').hidden = false;
  $('#name').textContent = v.name; $('#sub').textContent = v.sub; $('#help').textContent = v.help;
  $('#modes').replaceChildren(...chips(v.modes)); $('#goals').replaceChildren(...chips(v.goals)); $('#goals').hidden = !v.goals.length;
  $('#none').hidden = !v.empty;
  $('#map').innerHTML = v.svg;
  api.mapReady();
});

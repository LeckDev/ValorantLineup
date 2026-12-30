// Vignette de la map en jeu : copie de la map de l'overlay, filtrée au clavier (voir mapView dans app.js)
const $ = s => document.querySelector(s);
const chips = list => list.map(({ key, label, on, off, icon }) => {
  const s = document.createElement('span'); s.className = on ? 'on' : off ? 'off' : '';
  if (key) s.append(Object.assign(document.createElement('kbd'), { textContent: key }));
  if (icon) s.append(Object.assign(new Image(), { src: icon }));
  s.append(label);
  return s;
});
api.onMapView(v => {
  $('#box').hidden = false;
  for (const name in v.vars) document.documentElement.style.setProperty(name, v.vars[name]); // couleurs utilisées par la map copiée ; vide : celle d'origine
  $('#name').textContent = v.name; $('#sub').textContent = v.sub; $('#help').textContent = v.help;
  $('#modes').replaceChildren(...chips(v.modes)); $('#goals').replaceChildren(...chips(v.goals)); $('#goals').hidden = !v.goals.length;
  $('#none').hidden = !v.empty;
  $('#map').innerHTML = v.svg;
  api.mapReady();
});

// Repère : rond, trait horizontal (h) ou vertical (v)
function mark(d) {
  const i = document.createElement('i');
  const z = d.z || 1;
  Object.assign(i.style, { left: d.x + '%', top: d.y + '%' });
  if (!d.t) Object.assign(i.style, { width: d.r * z + '%', transform: `translate(-50%,-50%) scale(${1 / z})` });
  else {
    i.className = 'l';
    Object.assign(i.style, d.t === 'h' ? { width: d.len + '%', height: '3px', transform: `translateY(-50%) scaleY(${1 / z})` }
      : { height: d.len + '%', width: '3px', transform: `translateX(-50%) scaleX(${1 / z})` });
  }
  return i;
}

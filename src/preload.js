const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('api', {
  load: () => r.invoke('load'), save: d => r.invoke('save', d), pick: t => r.invoke('pick', t),
  paste: b => r.invoke('paste', b), exportAll: d => r.invoke('export', d), importAll: () => r.invoke('import'), captures: () => r.invoke('captures'), consume: () => r.invoke('consume'), clearCaptures: () => r.invoke('clearCaptures'),
  onCaptures: fn => r.on('captures', (_, n) => fn(n)), setCreation: on => r.send('creation', on), onHide: fn => r.on('hidden', () => fn()), onUpdate: fn => r.on('update', (_, v) => fn(v)), installUpdate: () => r.send('installUpdate'), hide: () => r.send('hide'), quit: () => r.send('quit') });

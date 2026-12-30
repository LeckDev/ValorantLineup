const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('api', {
  load: () => r.invoke('load'), save: d => r.invoke('save', d), pick: t => r.invoke('pick', t),
  paste: b => r.invoke('paste', b), exportAll: d => r.invoke('export', d), importAll: () => r.invoke('import'), captures: () => r.invoke('captures'), consume: () => r.invoke('consume'), clearCaptures: () => r.invoke('clearCaptures'),
  onCaptures: fn => r.on('captures', (_, n) => fn(n)), setCreation: on => r.send('creation', on), onHide: fn => r.on('hidden', () => fn()), onUpdate: fn => r.on('update', (_, v) => fn(v)), installUpdate: () => r.send('installUpdate'), panel: l => r.invoke('panel', l), onPanel: fn => r.on('panel', (_, l) => fn(l)), panelReady: () => r.send('panelReady'), onQueue: fn => r.on('queue', (_, q, keys) => fn(q, keys)), onPage: fn => r.on('page', () => fn()),
  keys: () => r.invoke('keys'), setKey: (id, key) => r.invoke('setKey', id, key), resetKeys: () => r.invoke('resetKeys'), recording: on => r.send('recording', on), hide: () => r.send('hide'), quit: () => r.send('quit') });

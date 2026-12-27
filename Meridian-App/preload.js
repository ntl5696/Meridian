const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  onMenuAction: (callback) => ipcRenderer.on('menu-action', (_event, value) => callback(value)),
  setTheme: (theme) => ipcRenderer.send('set-theme', theme),
  printToPDF: (options) => ipcRenderer.invoke('print-to-pdf', options),

  updates: {
    version: () => ipcRenderer.invoke('app-version'),
    check: () => ipcRenderer.invoke('update-check'),
    open: () => ipcRenderer.invoke('update-open')
  },

  // Project files. Everything answers { ok, value } or { ok: false, error }.
  store: {
    list: () => ipcRenderer.sendSync('store-list'),
    load: (id) => ipcRenderer.sendSync('store-load', id),
    saveSync: (id, change) => ipcRenderer.sendSync('store-save-sync', id, change),
    backup: (id, label) => ipcRenderer.sendSync('store-backup', id, label),
    confirmClose: () => ipcRenderer.sendSync('store-confirm-close').value,
    save: (id, change) => ipcRenderer.invoke('store-save', id, change),
    autoBackup: (id) => ipcRenderer.invoke('store-auto-backup', id),
    snapshots: (id, docId) => ipcRenderer.invoke('store-snapshots', id, docId),
    putSnapshots: (id, snaps) => ipcRenderer.invoke('store-put-snapshots', id, snaps),
    removeSnapshots: (id, snaps) => ipcRenderer.invoke('store-remove-snapshots', id, snaps),
    remove: (id) => ipcRenderer.invoke('store-remove', id),
    reveal: (id) => ipcRenderer.invoke('store-reveal', id || null),
    chooseRoot: () => ipcRenderer.invoke('store-choose-root')
  }
});

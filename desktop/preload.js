'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const arg = process.argv.find(a => a.startsWith('--baja-version='));
const version = arg ? arg.split('=')[1] : '1.0.0';
const customBar = process.argv.includes('--baja-bar=custom');
contextBridge.exposeInMainWorld('bajaHost', {
  version,
  customBar,
  platform: process.platform,
  saveFile: (name, desc, exts, bytes) => ipcRenderer.invoke('baja:save-file', name, desc, exts, bytes),
  saveToFolder: (files) => ipcRenderer.invoke('baja:save-folder', files),
  setTitleBarColors: (bg, fg) => ipcRenderer.send('baja:titlebar', bg, fg),
  onOpenFiles: (cb) => ipcRenderer.on('baja:open-files', (_e, list) => cb(list.map(f => ({ name: f.name, bytes: new Uint8Array(f.bytes) })))),
});

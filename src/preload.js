const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('noctis', {
  load: () => ipcRenderer.invoke('data:load'),
  save: (data) => ipcRenderer.invoke('data:save', data),
  exportBackup: (data) => ipcRenderer.invoke('data:export', data),
  importBackup: () => ipcRenderer.invoke('data:import'),
  minimize: () => ipcRenderer.send('win:minimize'),
  maximize: () => ipcRenderer.send('win:maximize'),
  close: () => ipcRenderer.send('win:close'),
  fetchText: (url) => ipcRenderer.invoke('net:fetch', url),
  toggleWhatsApp: (open) => ipcRenderer.invoke('wa:toggle', open),
  onWaLogin: (cb) => ipcRenderer.on('wa:loggedin', () => cb()),
  openWhatsAppChat: (phone) => ipcRenderer.invoke('wa:chat', phone),
  sendWhatsAppWeb: (opts) => ipcRenderer.invoke('wa:sendViaWeb', opts),
  exportPdf: (opts) => ipcRenderer.invoke('pdf:export', opts),
  sendWhatsAppPdf: (opts) => ipcRenderer.invoke('wa:sendPdf', opts),
  platform: process.platform
});

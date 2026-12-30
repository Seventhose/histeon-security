const { contextBridge, ipcRenderer } = require('electron')

// Nessun canale generico, percorso, comando, URL o accesso ai moduli Node.
contextBridge.exposeInMainWorld('security', Object.freeze({
  linux: process.platform === 'linux',
  avvia: () => ipcRenderer.invoke('hs:avvia'),
  apri: tipo => ipcRenderer.invoke('hs:apri', tipo),
  ferma: () => ipcRenderer.invoke('hs:ferma'),
  sito: id => ipcRenderer.invoke('hs:sito', id),
  esporta: id => ipcRenderer.invoke('hs:esporta', id),
  rapporto: id => ipcRenderer.invoke('hs:rapporto', id),
  confronta: (id, origine) => ipcRenderer.invoke('hs:confronta', { id, origine }),
  variazioni: (azione, id) => ipcRenderer.invoke('hs:variazioni', { azione, id }),
  cerca: testo => ipcRenderer.invoke('hs:cerca', testo),
  avanzamento: ricevi => {
    if (typeof ricevi !== 'function') return
    ipcRenderer.removeAllListeners('hs:avanzamento')
    ipcRenderer.on('hs:avanzamento', (_evento, dati) => ricevi(dati))
  },
  fonte: id => ipcRenderer.invoke('hs:fonte', id)
}))

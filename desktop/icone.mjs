// Pittogrammi lineari alla scala di Carta.
const tratti = {
  rapporto: 'M6 2h9l5 5v15H4V2Zm8 0v6h6M8 12h8m-8 5h5',
  confronto: 'M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4',
  su: 'M5 18 18 5M6 5h12v12',
  giu: 'M5 5 18 18M6 18h12V6',
  lucchetto: 'M6 10V7a6 6 0 0 1 12 0v3M5 10h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM12 14v3',
  aiuto: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 5 2.2c-1.6 1-2 1.4-2 2.8m0 3v.1',
  apri: 'M3 18V5a1 1 0 0 1 1-1h5l2 2h8a2 2 0 0 1 2 2v1M3 19l2.5-8h17L20 19a1.4 1.4 0 0 1-1.4 1H4.4A1.4 1.4 0 0 1 3 19Z',
  salva: 'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  rileggi: 'M20 5v5h-5M4 19v-5h5m11-4a8 8 0 0 0-15-2m-1 6a8 8 0 0 0 15 2',
  strati: 'm12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
  allerta: 'M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3ZM12 9v5m0 3v.1',
  cerca: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Zm-2 5.5 5 5',
  verifica: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM10.5 7v4m0 3v.1M16 16l5 5',
  pausa: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9.5 8v8m5-8v8',
  freccia: 'M4 12h16m-6-6 6 6-6 6',
  destra: 'm9 6 6 6-6 6',
  chiudi: 'm6 6 12 12M6 18 18 6',
  scudo: 'M12 2c3 2 5.5 3 9 3.5V11c0 5-4 9-9 11-5-2-9-6-9-11V5.5C6.5 5 9 4 12 2Zm0 7v3.5m0 3v.1',
  dati: 'M20 6c0 4-16 4-16 0s16-4 16 0Zm0 0v12c0 4-16 4-16 0V6m0 6c0 4 16 4 16 0',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M10 12l-2 2 2 2m4-4 2 2-2 2',
  copia: 'M8 8h13v13H8ZM16 5V3H3v13h2',
  orologio: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
  sito: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20Z',
  codice: 'm8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18'
}
export function svg(nome) { return document.createElementNS('http://www.w3.org/2000/svg', nome) }
export function icona(nome) {
  const img = svg('svg')
  img.setAttribute('viewBox', '0 0 24 24')
  img.setAttribute('aria-hidden', 'true')
  img.classList.add('hs-svg')
  const path = svg('path')
  path.setAttribute('d', tratti[nome])
  img.append(path)
  return img
}

import { icona } from './icone.mjs'

export const categorie = { core: 'WordPress', plugin: 'Plugin', tema: 'Tema' }
export const nomi = {
  interessata: 'Corrispondenza', incerta: 'Da verificare', inattiva: 'Inattivo',
  condizionale: 'Requisito assente', esclusa: 'Fuori intervallo', assente: 'Assente'
}
export const lista = arr => arr.filter(Boolean).join('  ·  ')
export const plurale = (n, uno, molti) => n + ' ' + (n === 1 ? uno : molti)
const formatoData = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium', timeStyle: 'short' })
export const data = n => n ? formatoData.format(n * 1000) : 'data sconosciuta'
export const statoAttivo = v => v === null ? 'Stato ignoto' : v ? 'Attivo' : 'Inattivo'
export const scritto = (tag, classe = '', testo) => {
  const el = document.createElement(tag)
  if (classe) el.className = classe
  if (testo != null) el.textContent = testo
  return el
}
export const blocco = (classe, ...figli) => {
  const n = scritto('div', classe)
  n.append(...figli)
  return n
}
export const span = (testo, classe) => scritto('span', classe, testo)
export const p = (testo, classe) => scritto('p', classe, testo)
export const pillola = (testo, tono = '') => span(testo, 'xb-pill ' + tono)
export const titolo = testo => scritto('h2', '', testo)
export function bottone(testo, classe, azione, simbolo) {
  const b = scritto('button', classe, testo)
  b.type = 'button'
  b.addEventListener('click', azione)
  if (simbolo) b.prepend(icona(simbolo))
  return b
}
export function link(testo, azione) {
  const b = bottone(testo, 'hs-link', azione)
  b.append(icona('freccia'))
  return b
}
export function numero(ic, valore, nome, tono, azione) {
  const b = bottone('', 'hs-numero hs-numero--' + tono, azione)
  b.append(blocco('hs-segno', icona(ic)), blocco('hs-numero__dati', span(valore, 'hs-cifra'), span(nome, 'hs-numero__nome')))
  return b
}
export function pannello(testo, azione, ...nodi) {
  const capo = blocco('xb-panel-head', titolo(testo))
  if (azione) capo.append(azione)
  return blocco('xb-panel hs-pannello', capo, ...nodi)
}

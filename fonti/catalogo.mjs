import { readFileSync } from 'node:fs'
import { daMainWP, normalizza, oggetto, conteggi } from '../motore/inventario.mjs'
import { cartella } from './cartella.mjs'
import { copia, daMainWPLinux } from './mainwp.mjs'
import { json, primiByte, MiB } from './lettura.mjs'

export { daMainWPLinux }

function singolo(tipo, nome, inventario, dati = {}) {
  return { tipo, creato: null, siti: [{
    nome, id: 1, inventario, prova: false, sospeso: false, errore: false,
    sincronizzato: null, saltati: 0, listeMancanti: false, ...dati
  }] }
}

export function daEsempio() {
  const campione = json(readFileSync(new URL('../dati/mainwp-esempio.json', import.meta.url)))
  return singolo('esempio', 'Negozio di esempio', daMainWP(campione, true))
}

export async function daCartella(dir, avanzamento) {
  const { inventario, saltati } = await cartella(dir, avanzamento)
  return singolo('cartella', 'Cartella WordPress', inventario, { saltati })
}

export async function daFile(nome, avanzamento, verifica) {
  if (/\.sql\.gz$/i.test(nome)) return copia(nome, null, avanzamento, verifica)
  if (!/\.json$/i.test(nome)) throw new TypeError('Estensione inattesa.')
  const dati = json(await primiByte(nome, MiB))
  if (!oggetto(dati)) throw new TypeError('Formato inatteso.')
  if (Object.hasOwn(dati, 'componenti')) return singolo('json', 'Inventario importato', normalizza(dati))
  const inv = daMainWP(dati)
  const liste = [dati.plugins, dati.themes]
  const n = liste.reduce((a, v) => a + (Array.isArray(v) ? v.length : 0), 0)
  return singolo('mainwp-json', 'Inventario MainWP', inv, {
    saltati: n + 1 - inv.componenti.length,
    listeMancanti: !liste.every(Array.isArray)
  })
}

export const esporta = inventario => JSON.stringify(normalizza(inventario), null, 2) + '\n'

// Il confronto riguarda un solo inventario scelto esplicitamente, mai il primo sito di una copia.
export async function daRiferimento(nome) {
  if (typeof nome !== 'string' || !/\.json$/i.test(nome)) throw new TypeError('Selezionare un inventario JSON.')
  return (await daFile(nome)).siti[0].inventario
}

export function epoca(data, ora = Date.now() / 1000) {
  return !data ? 'ignota' : data > ora + 300 ? 'futura' : ora - data > 86400 ? 'storica' : 'recente'
}

export function qualita(sito, ora = Date.now() / 1000) {
  let nonLette = 0, senzaStato = 0
  for (const v of sito.inventario.componenti) {
    if (!v.versione) nonLette++
    if (v.attivo === null) senzaStato++
  }
  return { nonLette, senzaStato, epoca: epoca(sito.sincronizzato, ora) }
}

// Ogni conteggio riguarda schede relative a componenti osservati. Le assenze in liste parziali restano ignote.
export function descriviSito(sito, ora, osserva) {
  const { inventario, ...meta } = sito
  return {
    ...meta, ...qualita(sito, ora), completo: inventario.completo,
    componenti: inventario.componenti.length,
    wordpress: inventario.componenti.find(v => v.tipo === 'core')?.versione ?? null,
    ...conteggi(inventario, osserva)
  }
}

export function riepiloghi(catalogo, ora = Date.now() / 1000) {
  return catalogo.siti.map(s => {
    const aperti = {}
    const meta = descriviSito(s, ora, (id, stato) => { aperti[id] = stato })
    return { ...meta, aperti }
  })
}

export function sintesi(catalogo) {
  const siti = catalogo.siti.map(s => descriviSito(s))
  const somma = campo => siti.reduce((n, s) => n + Number(s[campo]), 0)
  return {
    fonte: catalogo.tipo, data_copia: catalogo.creato, siti: siti.length,
    errori_sincronizzazione: somma('errore'), dati_storici: siti.filter(s => s.epoca === 'storica').length,
    liste_mancanti: somma('listeMancanti'), componenti: somma('componenti'), saltati: somma('saltati'),
    versioni_non_lette: somma('nonLette'), attivazione_ignota: somma('senzaStato'),
    avvisi_storici_per_sito: 20, corrispondenze_attive: somma('interessate'), casi_incerti_osservati: somma('incerte')
  }
}

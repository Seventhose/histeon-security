import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { versione, inFascia, descrivi } from './versioni.mjs'

function campione(nome, attesa) {
  const dati = readFileSync(new URL('../' + nome, import.meta.url))
  if (createHash('sha256').update(dati).digest('hex') !== attesa) throw new Error('Dati del laboratorio non riconosciuti.')
  return JSON.parse(dati)
}
const avvisi = campione('dati/avvisi.json', '17f3a716df248ecb53b56dc969d847c70c2805d3b30a5a56deccd7d95fbb15ec')
const azioni = campione('dati/azioni.json', 'd506e143234a92eed3f11ffaa7e8ad127816fa2ff4922f5887f4b9c7a574090f')
const risposte = campione('risultati/consulto.json', '2bbaf85b1d170108e960f1a1460d72b03b2870a8c92756bdef0eb4f1a2c5c05a').storico.risposte
export const limiteComponenti = 2000
export const oggetto = x => x !== null && typeof x === 'object' && !Array.isArray(x)
export const identificativo = s => typeof s === 'string' && /^[a-z0-9][a-z0-9_-]{0,99}$/.test(s)
const bool = v => typeof v === 'boolean' ? v : null
const attivazione = v => [1, '1'].includes(v) ? true : [0, '0'].includes(v) ? false : bool(v)
const coincide = (a, v) => a.tipo === v.tipo && a.slug === v.slug
const perSlug = new Map()
for (const [i, a] of avvisi.entries()) {
  if (a.fascia.rami) Object.freeze(a.fascia.rami)
  if (!perSlug.has(a.slug)) perSlug.set(a.slug, [])
  perSlug.get(a.slug).push(i)
}

export function slugMainWP(id, tipo) {
  if (typeof id !== 'string' || id.length > 190) return null
  if (tipo === 'tema') return identificativo(id) ? id : null
  return /^([a-z0-9][a-z0-9_-]{0,99})(?:\/[A-Za-z0-9_][A-Za-z0-9_.-]*)?\.php$/.exec(id)?.[1] ?? null
}

export function daMainWP(dati, listeComplete = false) {
  return converti(dati, listeComplete)
}

// Ogni importazione ha un dizionario proprio. Si riusano soltanto voci normalizzate e immutabili.
// Il limite evita una seconda copia dell'intero indice quando ogni sito ha estensioni diverse.
export function lettoreMainWP() {
  const prodotti = { plugin: new Map(), tema: new Map(), voci: 0 }
  return dati => converti(dati, false, prodotti)
}

function converti(dati, listeComplete, prodotti) {
  if (!oggetto(dati) || !('wpversion' in dati || Array.isArray(dati.plugins) || Array.isArray(dati.themes))) {
    throw new TypeError('Dati MainWP insufficienti.')
  }
  let completo = listeComplete === true
  const componenti = [{ tipo: 'core', slug: 'wordpress', attivo: true, versione: versione(dati.wpversion) }]
  for (const [campo, tipo] of [['plugins', 'plugin'], ['themes', 'tema']]) {
    const lista = dati[campo]
    if (!Array.isArray(lista)) { completo = false; continue }
    if (lista.length + componenti.length > limiteComponenti) throw new RangeError('Troppi componenti.')
    const noti = prodotti?.[tipo]
    for (const p of lista) {
      const id = p?.slug
      let prodotto = noti?.get(id)
      const slug = prodotto?.slug ?? slugMainWP(id, tipo)
      if (!slug) { completo = false; continue }
      let attivo = attivazione(p.active)
      if (tipo === 'tema' && p.parent_active != null) {
        const padre = attivazione(p.parent_active)
        if (padre === true) attivo = true
        if (padre === null && attivo !== true) attivo = null
      }
      const v = versione(p.version)
      const stato = attivo === null ? 2 : Number(attivo)
      const nota = prodotto?.varianti[stato]?.get(v)
      if (nota) { componenti.push(nota); continue }
      const voce = { tipo, slug, attivo, versione: v }
      if (noti && prodotti.voci < 2048) {
        if (!prodotto) {
          prodotto = { slug, varianti: [] }
          noti.set(id, prodotto)
        }
        const varianti = prodotto.varianti[stato] ??= new Map()
        varianti.set(v, Object.freeze(voce))
        prodotti.voci++
      }
      componenti.push(voce)
    }
  }
  return { completo, componenti }
}

// Si ricostruiscono solo i campi usati dal laboratorio. Nessun campo libero viene restituito.
export function normalizza(dati) {
  if (!oggetto(dati) || typeof dati.completo !== 'boolean' || !Array.isArray(dati.componenti) ||
      dati.componenti.length > limiteComponenti) throw new TypeError('Inventario non valido.')
  const componenti = dati.componenti.map(v => {
    if (!oggetto(v) || !['core', 'plugin', 'tema'].includes(v.tipo) || !identificativo(v.slug) ||
        (v.tipo === 'core' && v.slug !== 'wordpress')) throw new TypeError('Identificativo non valido.')
    const voce = { tipo: v.tipo, slug: v.slug, versione: versione(v.versione), attivo: bool(v.attivo) }
    if (['free', 'premium'].includes(v.edizione)) voce.edizione = v.edizione
    if (typeof v.secondo_fattore === 'boolean') voce.secondo_fattore = v.secondo_fattore
    return voce
  })
  return { completo: dati.completo, componenti }
}

export function stato(a, inventario, completo = false) {
  if (!Array.isArray(inventario) || !a?.tipo || !a.slug || !a.fascia) return 'incerta'
  let unico = null
  for (const v of inventario) {
    if (typeof v?.tipo !== 'string' || typeof v.slug !== 'string') return 'incerta'
    if (a.tipo === 'core' && v.tipo === 'core' && (v.slug !== 'wordpress' || v.attivo !== true)) return 'incerta'
    if (coincide(a, v)) {
      if (unico) return 'incerta'
      unico = v
    }
  }
  if (!unico) return completo === true ? 'assente' : 'incerta'
  if (typeof unico.attivo !== 'boolean') return 'incerta'
  return classifica(a, unico, inFascia(a, unico))
}

function classifica(a, unico, dentro) {
  if (typeof unico.attivo !== 'boolean' || dentro === null) return 'incerta'
  if (!dentro) return 'esclusa'
  if (!unico.attivo) return 'inattiva'
  if (a.requisito != null) {
    if (a.requisito !== 'secondo_fattore' || typeof unico.secondo_fattore !== 'boolean') return 'incerta'
    if (!unico.secondo_fattore) return 'condizionale'
  }
  return 'interessata'
}

const istruzioni = {
  interessata: 'Verificare subito il bollettino e aggiornare alla versione supportata.',
  inattiva: 'Componente inattivo nel ramo interessato. Aggiornarlo o valutarne la rimozione.',
  condizionale: 'Requisito non attivo. Aggiornare comunque il componente interessato.',
  incerta: 'Verificare identificatore, versione, stato e requisiti prima di decidere.',
  esclusa: 'Fuori intervallo per questo singolo avviso.',
  assente: 'Componente non presente nell’inventario dichiarato completo.'
}

// Un passaggio sui componenti. Due avvisi dello stesso prodotto restano distinti.
function valuta({ componenti, completo }, soloPresenti, ricevi) {
  const occorrenze = new Uint16Array(avvisi.length)
  const voci = new Array(avvisi.length)
  let valido = true, coreValido = true
  for (const v of componenti) {
    if (typeof v?.tipo !== 'string' || typeof v.slug !== 'string') { valido = false; continue }
    if (v.tipo === 'core' && (v.slug !== 'wordpress' || v.attivo !== true)) coreValido = false
    const candidati = perSlug.get(v.slug)
    if (!candidati) continue
    for (const i of candidati) {
      if (avvisi[i].tipo !== v.tipo) continue
      occorrenze[i]++
      voci[i] = v
    }
  }
  for (let i = 0; i < avvisi.length; i++) {
    const n = occorrenze[i]
    if (!n && soloPresenti) continue
    const a = avvisi[i]
    const voce = n === 1 ? voci[i] : null
    const dentro = voce ? inFascia(a, voce) : null
    let esito = 'incerta'
    if (valido && (a.tipo !== 'core' || coreValido)) {
      if (voce) esito = classifica(a, voce, dentro)
      else if (!n && completo === true && a.tipo !== 'core') esito = 'assente'
    }
    ricevi(a, esito, n, voce, dentro)
  }
}

export function conteggi(inventario, osserva) {
  const numeri = { interessate: 0, incerte: 0, inattive: 0 }
  valuta(inventario, true, (avviso, esito) => {
    if (esito !== 'esclusa' && esito !== 'assente') osserva?.(avviso.id, esito)
    if (esito === 'interessata') numeri.interessate++
    if (esito === 'incerta') numeri.incerte++
    if (esito === 'inattiva' || esito === 'condizionale') numeri.inattive++
  })
  return numeri
}

export function analizza(inventario) {
  const schede = []
  valuta(inventario, false, (a, esito, occorrenze, voce, dentro) => {
    const proposta = esito === 'interessata' ? risposte.consulto[a.id] : null
    const origine = !proposta || proposta === 'astieni' ? null :
      (risposte.regole[a.id] === proposta ? 'regole' : 'consulto')
    schede.push({
      id: a.id, nome: a.nome, tipo: a.tipo, slug: a.slug, stato: esito,
      passo: istruzioni[esito], proposta_da_rivedere: proposta, origine, fonte: a.fonte,
      testoProposta: origine ? azioni[proposta] : null, sintesi: a.sintesi,
      occorrenze, versione: voce?.versione ?? null, attivo: voce?.attivo ?? null,
      inFascia: dentro, intervallo: descrivi(a.fascia, voce?.versione),
      requisito: a.requisito, edizioni: Boolean(a.fascia.edizioni)
    })
  })
  return schede
}

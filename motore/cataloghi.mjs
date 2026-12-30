// Confronto di due inventari MainWP già normalizzati. Il risultato contiene solo identificativi, conteggi e stati.
import { confrontoTraIndici } from './strumenti.mjs'

const confrontabili = new Set(['variato', 'uguale', 'incerto'])
export const abbinato = riga => confrontabili.has(riga.stato)
const idValido = n => Number.isSafeInteger(n) && n > 0 && n < 1e15

function posizioni(c) {
  if (!['copia', 'pannello'].includes(c.tipo) || !c.siti.length || c.siti.length > 1000 ||
      c.origini.length !== c.siti.length || c.indice.elenco.length !== c.siti.length) throw new TypeError('Catalogo non valido.')
  const mappa = new Map()
  for (const [i, s] of c.siti.entries()) {
    if (!idValido(s.id) || s.id !== c.indice.elenco[i].id || mappa.has(s.id)) throw new TypeError('Sito non identificabile.')
    mappa.set(s.id, i)
  }
  return mappa
}

function dataIncerta(a, b, modifiche) {
  // Qui la data precedente, se nota, non supera quella attuale. Conta l'epoca appena ricalcolata.
  return !a.sincronizzato || !b.sincronizzato || b.epoca === 'futura' ||
    (modifiche && a.sincronizzato === b.sincronizzato)
}

function variazione(id, prima, i, dopo, j, confronta) {
  if (i === undefined) return { id, stato: 'solo_ora' }
  if (j === undefined) return { id, stato: 'solo_prima' }
  const origine = prima.origini[i]
  if (!origine || origine !== dopo.origini[j]) return { id, stato: 'identita' }
  const a = prima.siti[i], b = dopo.siti[j]
  if (a.sincronizzato && b.sincronizzato && a.sincronizzato > b.sincronizzato) return { id, stato: 'piu_vecchio' }

  const { voci, avvisi, parziali } = confronta(i, j)
  const quanti = k => voci.filter(v => v.cambiamenti.includes(k)).length
  const nuovi = voci.filter(v => v.stato === 'rilevato' || v.stato === 'aggiunto').length
  const mancanti = voci.filter(v => v.stato === 'non_rilevato' || v.stato === 'rimosso').length
  const modifiche = voci.filter(v => v.stato !== 'incerto').length
  const note = []
  if (a.errore || b.errore) note.push('errore')
  if (a.listeMancanti || b.listeMancanti || a.saltati || b.saltati) note.push('liste')
  if (a.prova !== b.prova || a.sospeso !== b.sospeso) note.push('ambiente')
  if (nuovi || mancanti) note.push('copertura')
  if (parziali || modifiche !== voci.length || voci.some(v => v.cambiamenti.includes('requisiti'))) note.push('dati')
  if (dataIncerta(a, b, modifiche)) note.push('date')
  return {
    id, stato: modifiche ? 'variato' : note.length ? 'incerto' : 'uguale', modifiche,
    superiori: quanti('versione_superiore'), inferiori: quanti('versione_inferiore'),
    attivati: quanti('attivato'), disattivati: quanti('disattivato'), nuovi, mancanti,
    nuoveCorrispondenze: avvisi.filter(v => v.dopo === 'interessata').length, note
  }
}

function conta(righe) {
  const quanti = stato => righe.filter(v => v.stato === stato).length
  return {
    siti: righe.length, confrontati: righe.filter(abbinato).length,
    variati: quanti('variato'), inferiori: righe.filter(r => r.inferiori > 0).length,
    nuoveCorrispondenze: righe.filter(r => r.nuoveCorrispondenze > 0).length,
    daVerificare: righe.filter(r => !abbinato(r) || r.note.length).length,
    soloPrima: quanti('solo_prima'), soloOra: quanti('solo_ora'), identita: quanti('identita'), piuVecchi: quanti('piu_vecchio')
  }
}

export function confrontaCataloghi(prima, dopo, avanza) {
  const a = posizioni(prima), b = posizioni(dopo)
  const confronta = confrontoTraIndici(prima.indice, dopo.indice)
  const ids = [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => x - y)
  const righe = []
  for (const id of ids) {
    righe.push(variazione(id, prima, a.get(id), dopo, b.get(id), confronta))
    if (righe.length === 1 || righe.length % 20 === 0 || righe.length === ids.length) {
      avanza?.({ fase: 'confronto', letti: righe.length, totale: ids.length })
    }
  }
  return { totali: conta(righe), righe }
}

// Una rilettura identica può attraversare la soglia per una sincronizzazione inizialmente futura.
export function aggiornaDate(prima, dopo, esito) {
  const a = posizioni(prima), b = posizioni(dopo)
  const righe = esito.righe.map(r => {
    if (!abbinato(r)) return r
    const note = r.note.filter(n => n !== 'date')
    if (dataIncerta(prima.siti[a.get(r.id)], dopo.siti[b.get(r.id)], r.modifiche)) note.push('date')
    return { ...r, note, stato: r.modifiche ? 'variato' : note.length ? 'incerto' : 'uguale' }
  })
  return { totali: conta(righe), righe }
}

const esiti = {
  variato: 'Variazioni rilevate', uguale: 'Nessuna variazione osservata', incerto: 'Dati da verificare',
  identita: 'Origine diversa o non verificabile', piu_vecchio: 'Sincronizzazione attuale più vecchia del riferimento',
  solo_prima: 'Solo nel riferimento', solo_ora: 'Solo nel catalogo attuale'
}
const condizioni = {
  errore: 'errore di sincronizzazione', liste: 'liste mancanti o voci saltate',
  ambiente: 'ambiente o sospensione differenti', copertura: 'presenza diversa fra elenchi parziali',
  dati: 'dati incompleti o duplicati', date: 'ordine temporale da verificare'
}
function selezione(righe, ids) {
  if (ids === undefined) return righe
  if (!Array.isArray(ids) || !ids.length || ids.length > righe.length || new Set(ids).size !== ids.length) {
    throw new TypeError('Selezione non valida.')
  }
  const disponibili = new Map(righe.map(r => [r.id, r]))
  return ids.map(id => {
    if (!idValido(id) || !disponibili.has(id)) throw new TypeError('Sito non presente nel confronto.')
    return disponibili.get(id)
  })
}

export function rapportoVariazioni(confronto, ids) {
  const righe = selezione(confronto.righe, ids), t = conta(righe)
  const testo = [
    'Histeon Security · Confronto dei siti MainWP', 'Rapporto del ' + new Date().toISOString(),
    'Dal riferimento al catalogo attuale. Inventari parziali, 20 avvisi storici. Nessuna modifica applicata.',
    'Un componente rilevato in una sola copia non dimostra un’installazione o una rimozione.',
    'Le nuove corrispondenze riguardano componenti osservati in entrambe le letture. Verificare i bollettini attuali.',
    '', 'Siti inclusi ' + t.siti + ' di ' + confronto.righe.length + ' · confrontati ' + t.confrontati + ' · variati ' + t.variati,
    'Con versioni inferiori ' + t.inferiori + ' · con nuove corrispondenze ' + t.nuoveCorrispondenze + ' · da verificare ' + t.daVerificare
  ]
  for (const r of righe) {
    testo.push('', 'Sito ' + r.id + ' · ' + esiti[r.stato])
    if (!abbinato(r)) continue
    testo.push('Voci variate ' + r.modifiche + ' · versioni superiori ' + r.superiori + ' · inferiori ' + r.inferiori,
      'Attivati ' + r.attivati + ' · disattivati ' + r.disattivati + ' · ora rilevati ' + r.nuovi + ' · non rilevati ora ' + r.mancanti,
      'Nuove corrispondenze ' + r.nuoveCorrispondenze)
    if (r.note.length) testo.push('Da verificare · ' + r.note.map(k => condizioni[k]).join(', '))
  }
  return testo.join('\n') + '\n'
}

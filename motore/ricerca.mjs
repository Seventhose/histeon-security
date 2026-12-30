// Condiviso tra l'indice dell'intero catalogo e l'elenco del singolo sito.
import { versione } from './versioni.mjs'

export function criteri(testo) {
  if (typeof testo !== 'string' || testo.length > 160) throw new TypeError('Ricerca non valida.')
  const q = testo.toLowerCase().trim()
  if (!q) return null
  const parole = [...new Set(q.split(/\s+/))]
  if (parole.length > 12) throw new RangeError('Troppi termini di ricerca.')
  let tipo, numero, stato, impossibile = false
  const termini = []
  for (const p of parole) {
    if (['plugin', 'tema', 'core'].includes(p)) {
      if (tipo) impossibile = true
      tipo = p
    } else if (versione(p)) {
      if (numero) impossibile = true
      numero = p
    } else if (['attivo', 'inattivo', 'ignoto'].includes(p)) {
      if (stato) impossibile = true
      stato = p
    } else {
      if (!/^[a-z0-9_-]{1,100}$/.test(p)) impossibile = true
      termini.push(p)
    }
  }
  termini.sort((a, b) => b.length - a.length)
  return {
    tipo, numero, stato, termini, impossibile,
    verifica(t, slug, v, s) {
      return !impossibile && (!tipo || tipo === t) && (!numero || numero === v) && (!stato || stato === s) &&
        termini.every(p => slug.includes(p))
    }
  }
}

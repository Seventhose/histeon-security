// Condiviso tra l'indice dell'intero catalogo e l'elenco del singolo sito.
import { versione } from './versioni.mjs'

export function criteri(testo) {
  if (typeof testo !== 'string' || testo.length > 160) throw new TypeError('Ricerca non valida.')
  const q = testo.toLowerCase().trim()
  if (!q) return null
  const parole = [...new Set(q.split(/\s+/))]
  if (parole.length > 12) throw new RangeError('Troppi termini di ricerca.')
  const tipi = [], versioni = [], stati = [], termini = []
  for (const p of parole) {
    if (['plugin', 'tema', 'core'].includes(p)) tipi.push(p)
    else if (versione(p)) versioni.push(p)
    else if (['attivo', 'inattivo', 'ignoto'].includes(p)) stati.push(p)
    else termini.push(p)
  }
  return {
    parola: parole.sort((a, b) => b.length - a.length)[0],
    verifica(tipo, slug, v, stato) {
      return tipi.every(t => t === tipo) && versioni.every(t => t === v) && stati.every(t => t === stato) &&
        termini.every(t => slug.includes(t))
    }
  }
}

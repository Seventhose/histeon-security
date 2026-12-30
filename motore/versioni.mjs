// Stesse versioni stabili di Inventario.php, senza dipendenze native.
const numero = /^(?:0|[1-9][0-9]{0,5})(?:\.(?:0|[1-9][0-9]{0,5})){1,3}$/
export const versione = v => typeof v === 'string' && v.length <= 27 && numero.test(v) ? v : null

// Solo versioni stabili. I valori sono interni e il numero di chiavi rimane limitato.
const recenti = new Map()
function parti(v) {
  const note = recenti.get(v)
  if (note) return note
  if (versione(v) === null) throw new RangeError('Versione non stabile.')
  const numeri = v.split('.').map(Number)
  while (numeri.length < 4) numeri.push(0)
  if (recenti.size >= 256) recenti.clear()
  recenti.set(v, numeri)
  return numeri
}
export function confronta(a, b) {
  const x = parti(a)
  const y = parti(b)
  for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return Math.sign(x[i] - y[i])
  return 0
}

function intervallo(v, f) {
  const min = f.da === null ? '0.0' : f.da
  if (typeof f.incluso !== 'boolean' || confronta(min, f.limite) > (f.incluso ? 0 : -1)) {
    throw new RangeError('Intervallo incoerente.')
  }
  return confronta(v, min) >= 0 && confronta(v, f.limite) <= (f.incluso ? 0 : -1)
}

function ramo(v) {
  const [a, b] = parti(v)
  return a * 1000000 + b
}
const indici = new WeakMap()
function indicizza(rami) {
  if (!Array.isArray(rami) || !rami.length) throw new RangeError('Rami assenti.')
  if (indici.has(rami)) return indici.get(rami)
  const indice = new Map(rami.map(r => [ramo(r), r]))
  if (indice.size !== rami.length) throw new RangeError('Ramo ambiguo.')
  const dati = { indice, minimo: Math.min(...indice.keys()), massimo: Math.max(...indice.keys()) }
  if (Object.isFrozen(rami)) indici.set(rami, dati)
  return dati
}
function neiRami(v, rami) {
  const { indice, minimo, massimo } = indicizza(rami)
  const n = ramo(v)
  if (indice.has(n)) return confronta(v, indice.get(n)) < 0
  return n < minimo || n > massimo ? false : null
}

// Un dubbio sui limiti storici sospende il giudizio anche se la versione è leggibile.
export function inFascia({ id, fascia: f }, { versione: v, edizione: ed }) {
  if (!versione(v)) return null
  if ((id === 'CVE-2022-0633' && ed === 'free' && confronta(v, '1.16.7') < 0) ||
      (id === 'CVE-2020-25213' && confronta(v, '6.0') < 0) ||
      (id === 'CVE-2024-28000' && confronta(v, '6.3.0.1') > 0 && confronta(v, '6.4') < 0)) return null
  if (f.rami) return neiRami(v, f.rami)
  if (f.edizioni) {
    if (!Object.hasOwn(f.edizioni, ed) || (ed === 'free' && parti(v)[0] !== 1) ||
        (ed === 'premium' && parti(v)[0] !== 2)) return null
    return intervallo(v, f.edizioni[ed])
  }
  const intervalli = f.intervalli ?? [f]
  if (!intervalli.length) throw new RangeError('Intervalli mancanti.')
  return intervalli.map(i => intervallo(v, i)).includes(true)
}

function limite(f) {
  return (f.da ? 'da ' + f.da + ' ' : '') + (f.incluso ? 'fino a ' : 'prima di ') + f.limite
}
export function descrivi(f, v) {
  if (f.rami) {
    const corretta = versione(v) && indicizza(f.rami).indice.get(ramo(v))
    return corretta ? 'prima di ' + corretta + ' in questo ramo' : 'correzioni distinte per ' + f.rami.length + ' rami'
  }
  if (f.edizioni) return 'Free ' + limite(f.edizioni.free) + ' · Premium ' + limite(f.edizioni.premium)
  return (f.intervalli ?? [f]).map(limite).join(' oppure ')
}

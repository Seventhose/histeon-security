// Misura il solo calcolo su due indici già in memoria. I componenti e gli ID sono fittizi.
import assert from 'node:assert/strict'
import { indiceComponenti } from '../motore/strumenti.mjs'
import { confrontaCataloghi } from '../motore/cataloghi.mjs'

const siti = 1000, perSito = 100
function catalogo(alterati, tutti) {
  const elenco = Array.from({ length: siti }, (_, i) => {
    const cambia = i < alterati
    const componenti = Array.from({ length: perSito }, (_, k) => k === 0 ?
      { tipo: 'core', slug: 'wordpress', versione: cambia ? '6.4.1' : '6.4.3', attivo: true } :
      { tipo: 'plugin', slug: 'modulo-' + (tutti ? i + '-' : '') + k, versione: cambia && tutti ? '2.0' : '2.1', attivo: true })
    return { id: i + 1, inventario: { completo: false, componenti } }
  })
  return { tipo: 'copia', indice: indiceComponenti(elenco), origini: elenco.map(s => 'origine-' + s.id),
    siti: elenco.map(({ id }) => ({ id, sincronizzato: alterati < 0 ? 1700000000 : 1700000100, epoca: 'storica' })) }
}

const esiti = []
for (const tutti of [false, true]) {
  const prima = catalogo(-1, tutti)
  for (const n of [0, 100, 1000]) {
    const dopo = catalogo(n, tutti)
    const modifiche = n * (tutti ? perSito : 1)
    const tempi = []
    for (let giro = 0; giro < 8; giro++) {
      const inizio = performance.now()
      const { righe, totali: t } = confrontaCataloghi(prima, dopo)
      const ms = performance.now() - inizio
      assert.equal(t.confrontati, siti)
      assert.equal(t.variati, n)
      assert.equal(t.inferiori, n)
      assert.equal(t.nuoveCorrispondenze, n)
      assert.equal(t.daVerificare, 0)
      for (const r of righe) {
        assert.equal(r.inferiori, r.id > n ? 0 : tutti ? perSito : 1)
        assert.equal(r.modifiche, r.inferiori)
        assert.equal(r.nuoveCorrispondenze, r.id > n ? 0 : 1)
      }
      if (giro) tempi.push(Math.round(ms * 10) / 10)
    }
    const mediana_ms = [...tempi].sort((a, b) => a - b)[3]
    esiti.push({ plugin: tutti ? 'distinti' : 'ripetuti', siti, componenti: siti * perSito,
      variati: n, modifiche, mediana_ms, prove_ms: tempi })
  }
}
process.stdout.write(JSON.stringify(esiti, null, 2) + '\n')

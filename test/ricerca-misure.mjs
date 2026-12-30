// Processi nuovi, interrogazioni variate, prima e dopo in ordine alternato. Solo componenti inventati.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { performance } from 'node:perf_hooks'
import { serialize } from 'node:v8'
import { createHash } from 'node:crypto'

const [azione, caso] = process.argv.slice(2)
const tipi = ['ripetute', 'distinte']
const famiglie = ['identificativo', 'versione', 'composta', 'estesa', 'assente']
const arrotonda = n => Math.round(n * 1000) / 1000
const mediana = v => {
  const x = [...v].sort((a, b) => a - b)
  return arrotonda((x[Math.floor((x.length - 1) / 2)] + x[Math.floor(x.length / 2)]) / 2)
}

function componente(n, distinte) {
  const i = distinte ? n : n % 400
  const slug = 'estensione-' + i + '-prova'
  return { tipo: i % 10 ? 'plugin' : 'tema', slug: distinte ? slug.padEnd(100, 'x') : slug,
    versione: distinte ? '123456.234567.345678.' + (500000 + i) : '1.' + (i % 23) + '.3',
    attivo: [true, false, null][i % 3] }
}

function inventari(distinte) {
  return Array.from({ length: 1000 }, (_, i) => ({
    id: i + 1,
    inventario: { completo: false, componenti: Array.from({ length: 100 }, (_, j) => componente(i * 100 + j, distinte)) }
  }))
}

function domande(distinte) {
  const serie = []
  for (let k = 0; k < 24; k++) {
    const v = componente((k * 7919 + 173) % 100000, distinte)
    const nome = v.slug.split('-')[1]
    const stato = v.attivo === null ? 'ignoto' : v.attivo ? 'attivo' : 'inattivo'
    const estese = ['attivo', 'inattivo', 'ignoto', 'tema', 'plugin', 'estensione', 'prova', 'sione']
    const q = ['estensione-' + nome + '-', v.versione, [v.tipo, stato, '-' + nome + '-', 'prova', v.versione].join(' '),
      k < estese.length ? estese[k] : 'estensione-' + (k - estese.length), 'inesistente-' + k]
    for (let j = 0; j < q.length; j++) {
      const i = (j + k) % q.length
      serie.push([famiglie[i], q[i]])
    }
  }
  return serie
}

async function processo() {
  assert.ok(['prima', 'hs'].includes(azione) && tipi.includes(caso))
  const { indiceComponenti, cercaComponenti, inventarioDaIndice } = await import('/' + azione + '/motore/strumenti.mjs')
  const distinte = caso === 'distinte'
  const siti = inventari(distinte), serie = domande(distinte)
  global.gc()
  const t = performance.now()
  const originale = indiceComponenti(siti)
  const costruzione = performance.now() - t
  const byte = serialize(originale).length
  const indice = structuredClone(originale)
  const picco = process.resourceUsage().maxRSS / 1024
  const hash = createHash('sha256')
  for (let i = 0; i < siti.length; i++) assert.deepEqual(inventarioDaIndice(indice, i), siti[i].inventario)
  global.gc()
  const tempi = [], cpu = [], gruppi = {}
  for (const [famiglia, q] of serie) {
    const spesa = process.cpuUsage(), inizio = performance.now()
    const risultato = cercaComponenti(indice, q)
    const ms = performance.now() - inizio, uso = process.cpuUsage(spesa)
    tempi.push(ms)
    cpu.push((uso.user + uso.system) / 1000)
    ;(gruppi[famiglia] ??= []).push(ms)
    if (famiglia === 'assente') assert.equal(risultato.length, 0)
    if (famiglia === 'composta') assert.ok(risultato.length)
    hash.update(JSON.stringify(risultato))
  }
  const somma = v => v.reduce((a, b) => a + b, 0)
  return { domande: serie.length, uniche: new Set(serie.map(v => v[1])).size,
    byte, costruzione_ms: arrotonda(costruzione), picco_MiB: arrotonda(picco),
    tutte_ms: arrotonda(somma(tempi)), cpu_ms: arrotonda(somma(cpu)), mediana_ms: mediana(tempi),
    ...Object.fromEntries(famiglie.map(k => [k + '_ms', mediana(gruppi[k])])),
    esiti: hash.digest('hex') }
}

if (azione !== 'serie') {
  console.log(JSON.stringify(await processo()))
} else {
  assert.match(caso, /^[1-9]$/)
  const dati = {}
  for (const nome of tipi) {
    const misure = { prima: [], hs: [] }
    let esiti
    for (let i = 0; i < Number(caso); i++) {
      for (const rev of i % 2 ? ['hs', 'prima'] : ['prima', 'hs']) {
        const r = JSON.parse(execFileSync(process.execPath, ['--expose-gc', '--max-old-space-size=384',
          'test/ricerca-misure.mjs', rev, nome], { timeout: 90000, encoding: 'utf8' }))
        esiti ??= r.esiti
        assert.equal(r.esiti, esiti)
        delete r.esiti
        misure[rev].push(r)
      }
    }
    const mediane = {}
    for (const [k,v] of Object.entries(misure)) {
      mediane[k] = Object.fromEntries(Object.keys(v[0]).map(c => [c, mediana(v.map(r => r[c]))]))
    }
    dati[nome] = { mediane, misure }
  }
  console.log(JSON.stringify(dati, null, 2))
}

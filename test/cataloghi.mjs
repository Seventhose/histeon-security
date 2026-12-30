// Copie sintetiche, compreso il caso di riuso dell'identificativo da parte di un altro sito.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { prepara, perConfronto } from '../desktop/dati.mjs'
import { daFile } from '../fonti/catalogo.mjs'
import { abbinato, aggiornaDate, confrontaCataloghi, rapportoVariazioni } from '../motore/cataloghi.mjs'
import { confrontaInventari, indiceComponenti } from '../motore/strumenti.mjs'
import { esempi } from '../scripts/pc-esempi.mjs'
import { creaCopia, schema } from './carico-dati.mjs'

const dir = mkdtempSync(join(tmpdir(), 'hs-cataloghi-'))
const percorso = nome => join(dir, nome + '.sql.gz')
const scrivi = (p, b) => writeFileSync(p, b, { flag: 'wx', mode: 0o600 })
const carica = async nome => prepara(await daFile(percorso(nome)))
for (const [nome, dati] of esempi) scrivi(join(dir, basename(nome)), dati)
const prima = await carica('catalogo-prima')
const dopo = await carica('catalogo-di-prova')
const demo = confrontaCataloghi(prima, dopo)
assert.deepEqual(perConfronto(prima), perConfronto(await daFile(percorso('catalogo-prima'))))
assert.deepEqual(confrontaCataloghi(perConfronto(prima), perConfronto(dopo)), demo)
assert.equal(perConfronto(dopo).indice, dopo.indice)
assert.ok(perConfronto(prima).siti.every(s => !('nome' in s || 'aperti' in s || 'inventario' in s)))
const vociDemo = (await daFile(percorso('catalogo-di-prova'))).siti
assert.deepEqual(indiceComponenti(vociDemo), dopo.indice)
assert.deepEqual(indiceComponenti(vociDemo, { condivisi: true }), dopo.indice)
assert.deepEqual(demo.totali, { siti: 5, confrontati: 3, variati: 2, inferiori: 1, nuoveCorrispondenze: 0,
  daVerificare: 3, soloPrima: 1, soloOra: 1, identita: 0, piuVecchi: 0 })
assert.deepEqual(demo.righe.filter(abbinato).map(r => r.id), [12, 13, 14])
assert.equal(demo.righe[0].superiori, 1)
assert.equal(demo.righe[0].disattivati, 1)
assert.equal(demo.righe[1].inferiori, 2)
assert.deepEqual(demo.righe[2].note, ['errore'])
assert.equal(demo.righe[2].stato, 'incerto')
assert.deepEqual(confrontaCataloghi(prima, { ...dopo, tipo: 'pannello' }), demo)
assert.equal(confrontaCataloghi(dopo, prima).totali.piuVecchi, 3)
for (const ids of [null, [], [12, 12], ['12'], [13.5], [Infinity], [-1], [1e15], [1], {}, true]) {
  assert.throws(() => rapportoVariazioni(demo, ids))
}
for (const alterazione of [{ tipo: 'esempio' }, { origini: [] }, { siti: prima.siti.slice(1) },
  { siti: [...prima.siti].reverse() }, { siti: [] }]) {
  assert.throws(() => confrontaCataloghi({ ...prima, ...alterazione }, dopo))
}
const testo = rapportoVariazioni(demo, [16, 13])
assert.match(testo, /Siti inclusi 2 di 5 · confrontati 1 · variati 1/)
assert.match(testo, /Sito 16\b[\s\S]+Sito 13\b/)
assert.doesNotMatch(testo, /Sito 1[245]\b/)
const riservati = /negozio|rivista|vetrina|riservato|\.invalid|https?:|[a-f0-9]{64}/i
assert.doesNotMatch(testo + JSON.stringify(demo), riservati)
const cli = (...args) => spawnSync(process.execPath, ['bin/catalogo.mjs', ...args], { encoding: 'utf8', timeout: 10000 })
const ora = percorso('catalogo-di-prova'), base = percorso('catalogo-prima')
assert.deepEqual(JSON.parse(cli('--file', ora, '--variazioni', base).stdout), demo)
assert.match(cli('--file', ora, '--rapporto-variazioni', base).stdout, /Siti inclusi 5 di 5/)
for (const args of [['--file', ora, '--variazioni'], ['--file', ora, '--variazioni', base, 'altro'],
  ['--esempio', '--variazioni', base], ['--cartella', dir, '--variazioni', base],
  ['--file', ora, '--rapporto-variazioni', 'riservato.json'], ['--file', 'riservato.json', '--variazioni', base],
  ['--file', ora, '--variazioni', percorso('riservato')]]) {
  const esito = cli(...args)
  assert.equal(esito.status, 2)
  assert.equal(esito.stdout, '')
  assert.doesNotMatch(esito.stderr, riservati)
}

const host = 'esempio.invalid'
const normale = 'https://' + host + '/wp/'
const primaData = 1700000000
const cf = { slug: 'contact-form-7/avvio.php', version: '5.3.1', active: 1 }
const siti = [
  [{}, { url: 'https://ESEMPIO.invalid:443/wp?q=riservato#frammento' }],
  ...['https://altro.invalid/wp/', 'https://' + host + '/WP/', 'http://' + host + '/wp/',
    'https://' + host + ':8001/wp/', 'https://nome@' + host + '/wp/'].map(url => [{}, { url }]),
  ...['senza-indirizzo', 'https:///' + host, 'https://@' + host, 'file:///locale'].map(url => [{ url }, { url }]),
  [{}, { data: primaData - 1, wp: '6.4.1' }],
  [{}, { wp: '6.4.1', plugins: [cf] }],
  [{ plugins: [cf] }, {}],
  [{ plugins: [cf, cf] }, { plugins: [cf, cf] }],
  [{ plugins: [{ ...cf, active: 0 }] }, { plugins: [cf] }],
  [{}, { data: primaData, wp: '6.4.1', prova: 1, errore: 'riservato' }],
  [{}, { data: 0, plugins: [{}] }],
  [{}, { data: 9999999999 }],
  [{}, { wp: null }]
]
function genera(pos, nome) {
  const voci = siti.map((x, i) => ({ id: i + 1, url: normale, wp: '6.4.3', plugins: [], data: primaData + pos, ...x[pos] }))
  const tabella = (tipo, campi) => schema(tipo) + voci.map(s => '(' + campi(s).join(',') + ')').join(',\n') + ';\n'
  const contenuto = tabella('', s => [s.id, "'" + s.url + "'", "'" + JSON.stringify(s.plugins) + "'", "'[]'", 0, s.prova || 0, "''"]) +
    tabella('_sync', s => [s.id, s.data, "'" + (s.errore || '') + "'"]) +
    tabella('_options', s => [s.id, "'site_info'", "'" + JSON.stringify({ wpversion: s.wp }) + "'"])
  scrivi(percorso(nome), gzipSync(contenuto))
  return carica(nome)
}
const primaProva = await genera(0, 'inizio')
const dopoProva = await genera(1, 'fine')
const prova = confrontaCataloghi(primaProva, dopoProva)
const voce = id => prova.righe[id - 1]
assert.equal(voce(1).stato, 'uguale')
for (let i = 2; i <= 10; i++) assert.deepEqual(voce(i), { id: i, stato: 'identita' })
assert.equal(voce(11).stato, 'piu_vecchio')
assert.equal(voce(12).inferiori, 1)
assert.equal(voce(12).nuoveCorrispondenze, 1)
assert.equal(voce(12).nuovi, 1)
assert.deepEqual(voce(12).note, ['copertura'])
assert.equal(voce(13).mancanti, 1)
assert.equal(voce(13).nuoveCorrispondenze, 0)
assert.equal(voce(14).stato, 'incerto')
assert.deepEqual(voce(14).note, ['dati'])
assert.equal(voce(15).attivati, 1)
assert.equal(voce(15).nuoveCorrispondenze, 1)
assert.deepEqual(voce(16).note, ['errore', 'ambiente', 'date'])
assert.deepEqual(voce(17).note, ['liste', 'date'])
assert.deepEqual(voce(18).note, ['date'])
assert.deepEqual(voce(19).note, ['dati'])
const piuTardi = { ...dopoProva, siti: dopoProva.siti.map(s => s.id === 18 ? { ...s, epoca: 'recente' } : s) }
const riletto = aggiornaDate(primaProva, piuTardi, prova)
assert.deepEqual(riletto, confrontaCataloghi(primaProva, piuTardi))
assert.equal(riletto.righe[17].stato, 'uguale')
assert.equal(voce(18).stato, 'incerto')
assert.doesNotMatch(JSON.stringify(prova) + rapportoVariazioni(prova), riservati)
console.log('OK confronto cataloghi, identità, sincronizzazione, dati parziali, terminale e rapporti')

// Il codice numerico interno non identifica la stessa voce in due indici. Proviamo anche
// stessi byte concatenati con confini diversi, temi e plugin omonimi e voci in altro ordine.
const v = { tipo: 'plugin', slug: 'x', versione: '11.0', attivo: true }
const tema = { ...v, tipo: 'tema' }, beta = { ...v, versione: null }
const casi = [
  [[v], [{ ...v, slug: 'x1', versione: '1.0' }]], [[v], [tema]], [[tema, v], [tema, v]],
  [[v], [{ ...v, attivo: false }]], [[v], [v]], [[v, tema], [tema, v]], [[v, beta], [v, beta]],
  [[v], [{ ...v, versione: '11.0.0' }]], [[beta], [beta]], [[v], [{ ...v, attivo: null }]],
  [[v], [{ ...v, edizione: 'free' }]], [[v], [{ ...v, secondo_fattore: true }]]
]
function serie(pos) {
  const siti = casi.map((c, i) => ({ id: i + 1, sincronizzato: primaData + pos,
    inventario: { completo: false, componenti: c[pos] } }))
  if (pos) siti.reverse()
  return { tipo: 'copia', siti, origini: siti.map(s => 'origine' + s.id), indice: indiceComponenti(siti) }
}
const righe = confrontaCataloghi(serie(0), serie(1)).righe
for (const [i, coppia] of casi.entries()) {
  const { voci, parziali } = confrontaInventari(...coppia.map(componenti => ({ completo: false, componenti })))
  const modifiche = voci.filter(v => v.stato !== 'incerto').length
  assert.equal(righe[i].modifiche, modifiche)
  assert.equal(righe[i].stato, modifiche ? 'variato' : voci.length || parziali ? 'incerto' : 'uguale')
}

if (process.argv[2] === '--grande') {
  const porta = async nome => {
    await creaCopia(percorso(nome), { zavorra: 0 })
    return carica(nome)
  }
  const a = await porta('grande-a'), b = await porta('grande-b')
  assert.equal(a.indice.codici.length, 100000)
  assert.equal(b.indice.codici.length, 100000)
  const passaggi = [], inizio = performance.now()
  const esito = confrontaCataloghi(a, b, p => passaggi.push(p))
  const ms = Math.round(performance.now() - inizio)
  assert.equal(esito.totali.confrontati, 1000)
  assert.equal(esito.totali.variati, 0)
  assert.equal(esito.totali.daVerificare, 1000)
  assert.deepEqual(passaggi[0], { fase: 'confronto', letti: 1, totale: 1000 })
  assert.deepEqual(passaggi.at(-1), { fase: 'confronto', letti: 1000, totale: 1000 })
  assert.equal(passaggi.length, 51)
  assert.doesNotMatch(rapportoVariazioni(esito), riservati)
  const altri = c => c.map(s => ({ ...s, id: s.id + 1000 }))
  const distinti = confrontaCataloghi(a, { ...b, siti: altri(b.siti), indice: { ...b.indice, elenco: altri(b.indice.elenco) } })
  assert.equal(distinti.totali.siti, 2000)
  assert.equal(distinti.totali.confrontati, 0)
  assert.match(rapportoVariazioni(distinti, distinti.righe.map(r => r.id)), /Siti inclusi 2000 di 2000/)
  console.log('OK 2 × 100.000 voci, confronto ' + ms + ' ms, picco ' + process.resourceUsage().maxRSS + ' KiB, fino a 2.000 ID')
}

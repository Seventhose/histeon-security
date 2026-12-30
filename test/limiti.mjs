import assert from 'node:assert/strict'
import { writeFileSync, readFileSync, truncateSync, mkdirSync, symlinkSync, linkSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { creaCopia, righe } from './carico-dati.mjs'
import { daFile, daCartella, esporta } from '../fonti/catalogo.mjs'
import { MiB } from '../fonti/lettura.mjs'
import { analizza, conteggi, stato } from '../motore/inventario.mjs'

const root = mkdtempSync(join(tmpdir(), 'hs-grande-'))
const nuovo = (n, contenuto) => {
  const p = join(root, n)
  writeFileSync(p, contenuto, { flag: 'wx' })
  return p
}
let numero = 0
const zip = contenuto => nuovo(++numero + '.sql.gz', gzipSync(contenuto))
const file = async opzioni => {
  const p = join(root, ++numero + '.sql.gz')
  await creaCopia(p, { zavorra: 0, ...opzioni })
  return p
}

const originale = [...righe({ siti: 2, voci: 19, zavorra: 0 })].join('')
const catalogo = await daFile(zip(originale))
const passi = []
const massimo = await daFile(await file({ zavorra: 4 }), v => passi.push(v))
assert.equal(massimo.siti.length, 1000)
assert.equal(massimo.siti.reduce((n, s) => n + s.inventario.componenti.length, 0), 100000)
assert.ok(passi.length > 1 && passi.length <= 101)
for (const [i, p] of passi.entries()) {
  assert.equal(p.fase, 'copia')
  assert.ok(p.letti >= (passi[i - 1]?.letti || 0) && p.letti <= p.totale)
  assert.deepEqual(Object.keys(p).sort(), ['fase', 'letti', 'totale'])
}
assert.equal(passi.at(-1).letti, passi.at(-1).totale)
assert.equal((await daFile(await file({ siti: 1, voci: 2000 }))).siti[0].inventario.componenti.length, 2000)
await assert.rejects(daFile(await file({ siti: 1, voci: 2001 })), RangeError)
await assert.rejects(daFile(await file({ siti: 1001, voci: 1 })), RangeError)
await assert.rejects(daFile(await file({ extra: 1 })), RangeError)
await assert.rejects(daFile(await file({ siti: 2, duplicato: true })), { code: 'HS_DUPLICATO' })
const invalide = [originale.trimEnd().slice(0, -1), originale.replace('m_mainwp_wp_sync', 'x_mainwp_wp_sync'),
  originale.replace('1700000000', 'invalido'), originale.replace('https://sito', "x'sito"), originale + originale]
for (const sql of invalide) await assert.rejects(daFile(zip(sql)))
const compresso = gzipSync(originale)
for (const n of [1, 8, 19, Math.floor(compresso.length / 2)]) {
  await assert.rejects(daFile(nuovo(++numero + '.sql.gz', compresso.subarray(0, -n))))
}
const eccessivo = creaFileGrande()
function creaFileGrande() {
  const f = nuovo('limite.sql.gz', '')
  truncateSync(f, 200 * MiB + 1)
  return f
}
await assert.rejects(daFile(eccessivo), RangeError)
await assert.rejects(daFile(nuovo('limite.json', Buffer.alloc(MiB + 1))), RangeError)
await assert.rejects(daFile(zip('A'.repeat(8 * MiB + 1) + '\n' + originale)), RangeError)
await assert.rejects(daFile(zip('à'.repeat(4 * MiB + 1) + '\n' + originale)), RangeError)
const prefisso = 'z'.repeat(8 * MiB) + '\n'
assert.deepEqual(await daFile(zip(prefisso + originale)), catalogo)
for (const obiettivo of ['CREATE TABLE', 'INSERT INTO', 'wpversion', 'woocommerce', 'città', 'arte', 'sito0002']) {
  const indice = originale.indexOf(obiettivo)
  assert.ok(indice >= 0)
  const lunghezza = Buffer.byteLength(originale.slice(0, indice + obiettivo.length)) - 1
  const prima = 'z'.repeat(MiB - lunghezza - 1) + '\n'
  assert.deepEqual(await daFile(zip(prima + originale)), catalogo)
}
assert.deepEqual(await daFile(zip(originale.replaceAll('\n', '\r\n').trimEnd())), catalogo)
assert.deepEqual(await daFile(zip(originale.replaceAll('VALUES\n', 'VALUES ').replaceAll('),\n(', '),('))), catalogo)
assert.deepEqual(await daFile(zip(originale.replaceAll('città', 'città\u2028di prova'))), catalogo)
assert.doesNotMatch(JSON.stringify(catalogo), /riservato|città/)
const v = massimo.siti[0].inventario
assert.deepEqual((await daFile(nuovo('ritorno.json', esporta(v)))).siti[0].inventario, v)
console.log('OK Estremi dei cataloghi e dei file, avanzamento monotono, codifica, righe e interruzioni.')

const wp = join(root, 'wp')
const plugin = join(wp, 'wp-content/plugins')
mkdirSync(plugin, { recursive: true })
mkdirSync(join(wp, 'wp-content/themes'))
mkdirSync(join(wp, 'wp-includes'))
writeFileSync(join(wp, 'wp-includes/version.php'), "<?php\n$wp_version = '6.3.1';")
const fuori = nuovo('fuori.php', '<?php\nPlugin Name: Esterno\nVersion: 2.0')
symlinkSync(fuori, join(plugin, 'collegamento.php'))
linkSync(fuori, join(plugin, 'alias.php'))
writeFileSync(join(plugin, 'wp-config.php'), '<?php\nPlugin Name: Ignorato\nVersion: 1.0')
writeFileSync(join(plugin, 'a.php'), '<?php\nPlugin Name: Primo\nVersion: 2.0')
writeFileSync(join(plugin, 'b.php'), '<?php')
writeFileSync(join(plugin, 'c.php'), ' '.repeat(8192) + '\nPlugin Name: Oltre')
const prima = readdirSync(plugin)
const segnali = []
const cartella = await daCartella(wp, p => segnali.push(p))
assert.deepEqual(readdirSync(plugin), prima)
assert.equal(cartella.siti[0].saltati, 2)
assert.deepEqual(cartella.siti[0].inventario.componenti.map(x => x.slug), ['wordpress', 'a'])
assert.deepEqual(segnali.at(-1), { fase: 'file', letti: 4 })
const indiretto = join(root, 'indiretto')
symlinkSync(wp, indiretto)
await assert.rejects(daCartella(indiretto))
console.log('OK Intestazioni, fine del buffer, vincoli sui percorsi e collegamenti.')

const avvisi = JSON.parse(readFileSync('dati/avvisi.json'))
const casi = JSON.parse(readFileSync('test/casi.json')).map(c => c.voce).filter(Boolean)
let seme = 401
const casuale = n => ((seme = Math.imul(1664525, seme) + 1013904223 >>> 0) % n)
for (let i = 0; i < 1000; i++) {
  const componenti = Array.from({ length: casuale(30) }, () => casi[casuale(casi.length)])
  const completo = Boolean(i % 2)
  const schede = analizza({ componenti, completo })
  const conteggio = { interessate: 0, incerte: 0, inattive: 0 }
  for (const [j, a] of avvisi.entries()) {
    const s = stato(a, componenti, completo && a.tipo !== 'core')
    assert.equal(schede[j].stato, s)
    if (!schede[j].occorrenze) continue
    if (s === 'interessata') conteggio.interessate++
    if (s === 'incerta') conteggio.incerte++
    if (s === 'inattiva' || s === 'condizionale') conteggio.inattive++
  }
  assert.deepEqual(conteggi({ componenti, completo }), conteggio)
}
console.log('OK 20.000 esiti confrontati con la valutazione singola e i conteggi.')

if (process.argv[2] === '--estesa') {
  const membro = gzipSync('y'.repeat(MiB - 1) + '\n', { level: 1 })
  await assert.rejects(daFile(nuovo('espansione.sql.gz', Buffer.concat(Array(769).fill(membro)))), RangeError)
  const esercizio = originale.replace("(1,'estranea','riservato'),", "(1,'estranea','riservato'),\n".repeat(100001))
  await assert.rejects(daFile(zip(esercizio)), RangeError)
  console.log('OK Arresto oltre 768 MiB decompressi e oltre 100.000 righe MainWP.')
}

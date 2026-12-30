import assert from 'node:assert/strict'
import { writeFileSync, readFileSync, truncateSync, mkdirSync, symlinkSync, linkSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { creaCopia, righe, schema } from './carico-dati.mjs'
import { daFile, daCartella, esporta } from '../fonti/catalogo.mjs'
import { MiB } from '../fonti/lettura.mjs'
import { analizza, conteggi, stato, daMainWP, lettoreMainWP } from '../motore/inventario.mjs'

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
  const controllo = {}
  const p = nuovo('rilettura.sql.gz', gzipSync(originale, { level: 0 }))
  const aFile = await daFile(p, undefined, controllo)
  const verifica = { precedente: controllo.impronta }
  const fasi = []
  assert.equal((await daFile(p, r => fasi.push(r.fase), verifica)).identica, true)
  assert.deepEqual(fasi, ['verifica'])
  assert.deepEqual(aFile, catalogo)
  assert.ok(!JSON.stringify(aFile).includes(controllo.impronta.sha256))
  const corrotto = Buffer.from(readFileSync(p))
  corrotto[corrotto.length - 6] ^= 1
  writeFileSync(p, corrotto)
  await assert.rejects(daFile(p, undefined, verifica))
  assert.ok(!verifica.impronta)
  const grande = nuovo('cambio.sql.gz', gzipSync(prefisso + originale, { level: 0 }))
  await daFile(grande, undefined, controllo)
  const durante = { precedente: controllo.impronta }
  await assert.rejects(daFile(grande, stato => {
    if (stato.fase === 'verifica' && stato.letti < stato.totale) truncateSync(grande, 0)
  }, durante))
  assert.ok(!durante.impronta)
  const alias = join(root, 'copia-indiretta.sql.gz')
  linkSync(p, alias)
  await assert.rejects(daFile(alias, undefined, verifica))
  console.log('OK Rilettura identica, corruzione a parità di lunghezza, interruzione e collegamenti.')
  // La classe di una riga si decide dal prefisso, che può cominciare alla fine di un blocco.
  const estranea = 'INSERT INTO ' + String.fromCharCode(96) + 'x_mainwp_wp_extra' + String.fromCharCode(96) + ' VALUES '
  const lunga = estranea.padEnd(8 * MiB, 'a')
  assert.deepEqual(await daFile(zip(lunga + '\n' + originale)), catalogo)
  await assert.rejects(daFile(zip(lunga + 'a\n' + originale)), RangeError)
  const massimoPrefisso = originale.replaceAll('m_mainwp_wp', 'p'.repeat(40) + 'mainwp_wp')
  for (const n of [1, 6, 12, 49, 63, 95, 96]) {
    const bordo = 'x'.repeat(MiB - n - 1) + '\n'
    assert.deepEqual(await daFile(zip(bordo + massimoPrefisso)), catalogo)
    assert.deepEqual(await daFile(zip(bordo + lunga + '\n' + originale + estranea)), catalogo)
  }
  const converti = lettoreMainWP()
  const lista = JSON.stringify([{ slug: 'x/p.php', version: '1.2', active: 1 }, { slug: '../scartato' }])
  const condivise = schema('') +
    "(1,'','" + lista + "','[]',0,0,''),(2,'','" + lista + "','[]',1,1,'')," +
    "(3,'','" + lista + "',NULL,0,0,''),(4,'','" + lista + "','[{}]',0,0,'');\n" +
    schema('_sync') + "(2,1700000002,'errore'),(1,1700000001,'');\n" +
    schema('_options') + "(1,'site_info','{\"wpversion\":\"6.4\"}'),(2,'site_info','{\"wpversion\":\"6.5\"}');\n"
  const { siti } = await daFile(zip(condivise))
  assert.deepEqual(siti.map(s => [s.id, s.inventario.componenti[0].versione, s.saltati, s.listeMancanti]),
    [[1, '6.4', 1, false], [2, '6.5', 1, false], [3, null, 1, true], [4, null, 2, false]])
  assert.deepEqual(siti.slice(0, 2).map(s => [s.sincronizzato, s.errore, s.prova, s.sospeso]),
    [[1700000001, false, false, false], [1700000002, true, true, true]])
  const [a, b] = siti.map(s => s.inventario.componenti)
  assert.notEqual(a, b)
  assert.notEqual(a[0], b[0])
  assert.equal(a[1], b[1])
  assert.ok(Object.isFrozen(a[1]))
  a.pop()
  assert.equal(b.length, 2)
  const stati = [0, 1, '1', '0', false, true, null, '', '2', [], {}]
  const versioni = ['1.2', '1.2.0', 'beta', 1.2, false, null, [], {}, '9'.repeat(1024)]
  for (const active of stati) for (const parent_active of stati) {
    const plugins = versioni.map(version => ({ slug: 'x/p.php', active, version }))
    const themes = plugins.map(v => ({ ...v, slug: 'x', parent_active }))
    const dati = { wpversion: '6.5', plugins, themes }
    assert.deepEqual(converti(dati), daMainWP(dati))
  }
  const imposta = (i, n) => ({
    plugins: Array.from({ length: n }, (_, j) => ({ slug: 'm' + (i + j) + '.php', active: 1, version: '1.1' })),
    themes: []
  })
  for (const i of [0, 1500, 3000, 0]) {
    const dati = imposta(i, 1500)
    const a = converti(dati), b = converti(dati)
    assert.deepEqual(a, daMainWP(dati))
    for (const [j,v] of a.componenti.entries()) {
      if (v === b.componenti[j]) assert.ok(Object.isFrozen(v))
    }
    if (i >= 3000) assert.ok(a.componenti.every((v,j) => v !== b.componenti[j]))
  }
  console.log('OK Righe esterne, prefissi a cavallo dei blocchi, stati dei temi e dizionario limitato.')
  const membro = gzipSync('y'.repeat(MiB - 1) + '\n', { level: 1 })
  await assert.rejects(daFile(nuovo('espansione.sql.gz', Buffer.concat(Array(769).fill(membro)))), RangeError)
  const esercizio = originale.replace("(1,'estranea','riservato'),", "(1,'estranea','riservato'),\n".repeat(100001))
  await assert.rejects(daFile(zip(esercizio)), RangeError)
  console.log('OK Arresto oltre 768 MiB decompressi e oltre 100.000 righe MainWP.')
}

import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, mkdirSync, symlinkSync, linkSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { gzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { daCartella, daFile, daMainWPLinux, daEsempio, qualita, esporta, sintesi } from '../fonti/catalogo.mjs'
const root = mkdtempSync(join(tmpdir(), 'hs-casi-'))
const scrivi = (nome, contenuto) => { const p = join(root, nome); writeFileSync(p, contenuto); return p }
const esterno = path => execFileSync(process.env.HS_PHP_CLI || 'php', ['-n', 'connettore/rileva.php', path], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
const sito = daEsempio().siti[0]
const e = x => qualita({ ...sito, sincronizzato: x }, 1800000000).epoca
assert.equal(e(null), 'ignota')
assert.equal(e(1800000400), 'futura')
assert.equal(e(1799913600), 'recente')
assert.equal(e(1799913599), 'storica')
const v = daEsempio().siti[0].inventario
const originale = { ...v, nome: 'privato', componenti: v.componenti.map(c => ({ ...c, altro: 'privato' })) }
assert.deepEqual(JSON.parse(esporta(originale)), v)
for (const x of [null, [], { plugins: 'meno' }, { completo: 1, componenti: [] },
  { completo: false, componenti: [{ tipo: 'plugin', slug: '<html>' }] },
  { completo: true, componenti: Array(2001).fill({ tipo: 'plugin', slug: 'x' }) }]) {
  await assert.rejects(daFile(scrivi('rotto.json', JSON.stringify(x))))
}
for (const s of [Buffer.alloc(1048577), Buffer.from([255]), '{"incompleto":']) {
  await assert.rejects(daFile(scrivi('rotto.json', s)))
}
const file = scrivi('file.json', JSON.stringify(originale))
const indiretto = join(root, 'indiretto.json')
symlinkSync(file, indiretto)
await assert.rejects(daFile(indiretto))
linkSync(file, join(root, 'copia.json'))
await assert.rejects(daFile(file))
const radice = join(root, 'wordpress')
const plugins = join(radice, 'wp-content/plugins')
mkdirSync(plugins, { recursive: true })
mkdirSync(join(radice, 'wp-includes'))
const codice = "<?php exit(1);\n$wp_version='6.6-beta1';"
const altro = scrivi('esterno.php', codice)
symlinkSync(altro, join(radice, 'wp-includes/version.php'))
await assert.rejects(daCartella(radice))
assert.throws(() => esterno(radice))
const pulita = join(root, 'pulita')
mkdirSync(join(pulita, 'wp-includes'), { recursive: true })
writeFileSync(join(pulita, 'wp-includes/version.php'), codice)
const dir = join(pulita, 'wp-content/plugins')
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, 'semplice.php'), "<?php exit(14);\rPlugin Name: <div>privato</div>\r* Version: 2.5 */")
writeFileSync(join(dir, 'lungo.php'), ' '.repeat(8192) + '\nPlugin Name: Oltre\nVersion: 1.0')
writeFileSync(join(dir, 'wp-config.php'), 'Plugin Name: Da ignorare\nVersion: 1.0')
symlinkSync(altro, join(dir, 'link.php'))
const prima = readdirSync(dir)
const n = (await daCartella(pulita)).siti[0]
assert.equal(n.inventario.componenti.length, 2)
assert.equal(n.inventario.componenti[0].versione, null)
assert.equal(n.inventario.componenti[1].versione, '2.5')
assert.doesNotMatch(JSON.stringify(n), /privato|esterno/)
assert.deepEqual(n.inventario, JSON.parse(esterno(pulita)))
assert.deepEqual(prima, readdirSync(dir))
const gzip = s => scrivi('guasto.sql.gz', gzipSync(s))
await assert.rejects(daFile(gzip('X'.repeat(8 * 1024 * 1024 + 1))))
await assert.rejects(daFile(scrivi('taglio.sql.gz', gzipSync('dati').subarray(0, -2))))
if (process.argv[2] === '--pannello') {
  const pannello = await daMainWPLinux()
  assert.equal(pannello.tipo, 'pannello')
  const dump = readFileSync('/scratch/prova.sql', 'utf8')
  const daCopia = await daFile(gzip(dump))
  assert.deepEqual(pannello.siti, daCopia.siti)
  assert.equal(pannello.siti.length, 2)
  const [primo, secondo] = pannello.siti
  assert.equal(primo.nome, 'esempio.invalid')
  assert.equal(primo.inventario.componenti[0].versione, '6.5.1')
  assert.equal(primo.inventario.componenti[1].slug, 'woocommerce')
  assert.equal(primo.inventario.componenti[2].attivo, true)
  assert.equal(primo.sincronizzato, 1700000000)
  assert.equal(secondo.errore, true)
  assert.equal(secondo.listeMancanti, true)
  assert.equal(secondo.sospeso, true)
  assert.equal(secondo.prova, true)
  assert.equal(sintesi(daCopia).componenti, 4)
  assert.doesNotMatch(JSON.stringify(pannello), /privato|riservato/)
  await assert.rejects(daFile(gzip(dump + '\n' + dump)))
  await assert.rejects(daFile(gzip(dump.replaceAll('m_mainwp_wp_sync', 'b_mainwp_wp_sync'))))
  await assert.rejects(daFile(gzip(dump + '\nINSERT INTO ' + String.fromCharCode(96) + 'm_mainwp_wp' + String.fromCharCode(96) + " VALUES (1,'incompleto")))
  console.log('Sorgente su socket e copia MariaDB equivalenti. Tabelle ambigue e troncamenti rifiutati.')
}
console.log('Stato, limiti, elenco parziale, collegamenti, intestazioni e dati privati verificati.')

// I controlli senza argomento verificano i materiali. Con una cartella si controllano gli eseguibili reali.
import assert from 'node:assert/strict'
import { join, resolve } from 'node:path'
import { esempi } from '../scripts/pc-esempi.mjs'
import { prepara } from '../desktop/dati.mjs'
import { confrontaCataloghi } from '../motore/cataloghi.mjs'
import { daFile, daRiferimento } from '../fonti/catalogo.mjs'
import { indiceComponenti, cercaComponenti, confrontaInventari } from '../motore/strumenti.mjs'
import { tmpdir } from 'node:os'
import { existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { app, asar, configurazione, esegui, file, fuses, immagine, impronta, integrita, licenza, nome, pe, repo, runtime, sha, windows, zip } from '../scripts/pc-base.mjs'

const attesa = JSON.parse(readFileSync(join(repo, 'assets/telaio/impronta.json')))
assert.equal(attesa.tutto, '6c5b101878a5fe6551bb3edd7eb501ade3b13786f49afce48e36a80d4767383d')
assert.equal(sha(Object.entries(attesa.file).map(([nome, h]) => nome + ' ' + h).join('\n')), attesa.tutto)
for (const [k, h] of Object.entries(attesa.file)) {
  assert.match(k, /^(?:(?:caratteri|segni)\/)?[\w.-]+$/)
  assert.equal(await impronta(join(repo, 'assets/telaio', k)), h)
}
assert.equal(file.length, new Set(file).size)
for (const cartella of ['desktop', 'motore', 'fonti']) {
  for (const nome of readdirSync(join(repo, cartella))) {
    if (/\.(?:cjs|mjs|css|html)$/.test(nome)) assert.ok(file.includes(cartella + '/' + nome), 'Manca ' + nome)
  }
}
for (const p of file) {
  assert.ok(lstatSync(join(repo, p)).isFile())
  assert.doesNotMatch(p, /(?:^|\/)\.|sql|\.php$|\.log|\.db$|^test|^note|^scripts|^bin/)
}
assert.equal(file.filter(p => p.endsWith('.json')).length, 4)
assert.equal(file.filter(p => p.includes('LICENSE-')).length, 2)
assert.equal(file.filter(p => p.endsWith('.woff2')).length, 4)
assert.equal(app.private, true)
assert.equal(app.license, 'GPL-3.0-or-later')
const gpl = '3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986'
assert.equal(await impronta(licenza), gpl)
assert.ok(file.includes(app.main))
assert.doesNotMatch(readFileSync(join(repo, 'scripts/pc-pacchetti.mjs'), 'utf8'), /--no-sandbox|--disable-setuid-sandbox|curl |wget /)
console.log('OK Materiali di Carta, elenco esplicito di ' + file.length + ' file, licenze e versioni degli strumenti.')
if (!process.argv[2]) process.exit(0)

const base = resolve(process.argv[2])
const win = join(base, windows)
const exe = join(win, 'Histeon Security.exe')
const pacchetto = join(base, immagine)
const verifica = mkdtempSync(join(tmpdir(), 'verifica-histeon-'))
const impronte = readFileSync(join(base, 'SHA256SUMS'), 'utf8').trimEnd().split('\n')
const previsti = [immagine, zip, windows + '/Histeon Security.exe', windows + '/resources/app.asar',
  'Guida.txt', 'LICENSE-Histeon.txt', 'connettore/rileva.php', 'Esempi/catalogo-di-prova.sql.gz', 'Esempi/catalogo-prima.sql.gz', 'Esempi/negozio-prima.json']
assert.deepEqual(impronte.map(r => r.slice(66)).sort(), previsti.sort())
for (const riga of impronte) {
  const [hash, p] = riga.split('  ')
  assert.ok(p && !p.includes('..') && !p.startsWith('/'))
  assert.equal(await impronta(join(base, p)), hash)
}
function verificaAsar(cartella) {
  assert.ok(!existsSync(join(cartella, 'resources/default_app.asar')))
  const a = join(cartella, 'resources/app.asar')
  const voci = asar.listPackage(a).map(p => p.slice(1)).filter(p => !asar.statFile(a, p).files)
  assert.deepEqual(voci.sort(), [...file, 'package.json'].sort())
  assert.deepEqual(JSON.parse(asar.extractFile(a, 'package.json')), app)
  for (const p of file) {
    const s = asar.statFile(a, p)
    assert.ok(!s.unpacked && !s.link)
    assert.equal(s.integrity.hash, sha(readFileSync(join(repo, p))))
    assert.equal(s.integrity.hash, sha(asar.extractFile(a, p)))
  }
  return a
}
async function controllaOpzioni(p, win) {
  const stato = await fuses.getCurrentFuseWire(p)
  for (const [k, valore] of Object.entries(configurazione(win))) {
    assert.equal(stato[k], k === 'version' ? valore : valore ? fuses.FuseState.ENABLE : fuses.FuseState.DISABLE, k)
  }
}
const a = verificaAsar(win)
await controllaOpzioni(exe, true)
assert.ok(!existsSync(join(win, 'electron.exe')))
const bytes = readFileSync(exe)
assert.equal(bytes.subarray(0, 2).toString(), 'MZ')
const inizio = bytes.readUInt32LE(60)
assert.equal(bytes.readUInt32LE(inizio), 0x4550)
assert.equal(bytes.readUInt16LE(inizio + 4), 0x8664)
assert.equal(bytes.readUInt16LE(inizio + 24), 0x20b)
assert.equal(bytes.readUInt16LE(inizio + 24 + 68), 2)
const binario = pe.NtExecutable.from(bytes)
const risorse = pe.NtExecutableResource.from(binario)
const voce = risorse.entries.filter(v => v.type === 'INTEGRITY' && v.id === 'ELECTRONASAR')
assert.equal(voce.length, 1)
assert.deepEqual(JSON.parse(Buffer.from(voce[0].bin).toString()), integrita(a))
const [versione] = pe.Resource.VersionInfo.fromEntries(risorse.entries)
const info = versione.getStringValues(versione.getAvailableLanguages()[0])
assert.equal(info.ProductName, nome)
assert.equal(info.ProductVersion, app.version)
assert.equal(info.FileVersion, app.version.replace('-locale.', '.'))
assert.equal(info.OriginalFilename, 'Histeon Security.exe')
const icone = pe.Resource.IconGroupEntry.fromEntries(risorse.entries)
assert.ok(icone.length > 0 && icone.every(g => g.getIconItemsFromEntries(risorse.entries).length === 7))
esegui('/usr/bin/unzip', ['-tq', join(base, zip)], verifica)
const estrazione = join(verifica, 'windows')
esegui('/usr/bin/unzip', ['-qq', '-n', join(base, zip), '-d', estrazione], verifica)
esegui('/usr/bin/diff', ['-qr', win, join(estrazione, nome)], verifica)
for (const dir of [win, base]) {
  assert.equal(await impronta(join(dir, 'LICENSE-Histeon.txt')), gpl)
  assert.equal(await impronta(join(dir, 'Guida.txt')), await impronta(join(repo, 'docs/Guida-pc.md')))
  assert.equal(await impronta(join(dir, 'connettore/rileva.php')), await impronta(join(repo, 'connettore/rileva.php')))
  for (const [p, dati] of esempi) assert.deepEqual(readFileSync(join(dir, p)), dati)
  const attuale = await daFile(join(dir, 'Esempi/catalogo-di-prova.sql.gz'))
  const { siti } = attuale
  const precedente = await daFile(join(dir, 'Esempi/catalogo-prima.sql.gz'))
  const { totali } = confrontaCataloghi(prepara(precedente), prepara(attuale))
  assert.deepEqual([totali.siti, totali.confrontati, totali.variati, totali.inferiori], [5, 3, 2, 1])
  assert.equal(siti.length, 4)
  assert.ok(siti.every(s => s.nome.endsWith('.invalid')))
  const indice = indiceComponenti(siti)
  const trova = q => cercaComponenti(indice, 'woocommerce 9.8.5 ' + q).map(s => s.id)
  assert.deepEqual(trova('attivo'), [12])
  assert.deepEqual(trova('inattivo'), [13])
  const prima = await daRiferimento(join(dir, 'Esempi/negozio-prima.json'))
  const cmp = confrontaInventari(prima, siti.find(s => s.id === 12).inventario)
  assert.deepEqual(cmp.voci.map(v => [v.slug, ...v.cambiamenti]),
    [['woocommerce', 'versione_superiore'], ['contact-form-7', 'disattivato']])
}
console.log('OK Esempi di entrambe le copie, quattro siti fittizi, due filtri e due variazioni attese.')
console.log('OK ZIP estratto identico. PE32+ x64 grafico, icone, metadati, integrità ASAR e opzioni di Electron.')
if (process.argv[3]) {
  const originale = resolve(process.argv[3])
  console.log(esegui('/usr/bin/python3', ['-B', join(repo, 'test/pacchetto-win.py'), originale, win], verifica).trim())
}
const offset = statSync(join(runtime, 'runtime-x86_64')).size
assert.ok(statSync(pacchetto).mode & 0o111)
const linux = join(verifica, 'linux')
esegui('/usr/bin/unsquashfs', ['-no-progress', '-processors', '2', '-offset', String(offset), '-dest', linux, pacchetto], verifica)
const bin = join(linux, 'usr/bin')
assert.equal(await impronta(join(linux, 'usr/share/doc', app.name, 'LICENSE-Histeon.txt')), gpl)
const eseguibile = join(bin, app.name)
assert.ok(statSync(eseguibile).mode & 0o111)
assert.ok(statSync(join(linux, 'AppRun')).mode & 0o111)
assert.doesNotMatch(readFileSync(join(linux, 'AppRun'), 'utf8'), /--no-sandbox|--disable-setuid-sandbox/)
const elf = esegui('/usr/bin/readelf', ['-h', eseguibile], verifica)
assert.match(elf, /ELF64/)
assert.match(elf, /X86-64/)
await controllaOpzioni(eseguibile, false)
const b = verificaAsar(bin)
assert.equal(await impronta(a), await impronta(b))
console.log('OK AppImage estratta, ELF x86-64 eseguibile, opzioni e contenuto applicativo identico su Linux e Windows.')

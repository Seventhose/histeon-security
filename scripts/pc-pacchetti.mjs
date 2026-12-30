// Due programmi portabili a partire dai soli archivi locali di Electron.
import { join, resolve, dirname } from 'node:path'
import { copyFileSync, mkdirSync, mkdtempSync, chmodSync, renameSync, writeFileSync, readFileSync, symlinkSync, constants, lstatSync } from 'node:fs'
import assert from 'node:assert/strict'
import { app, asar, configurazione, esegui, file, fuses, immagine, impronta, integrita, licenza, nome, pe, repo, runtime, windows, zip } from './pc-base.mjs'
import { percorso } from '../fonti/lettura.mjs'
import { esempi } from './pc-esempi.mjs'

const [linux, win, destinazione] = process.argv.slice(2).map(p => resolve(p))
assert.ok(linux && win && destinazione, 'Indicare gli ZIP Linux e Windows, poi una cartella nuova.')
const appimagetool = join(runtime, 'appimagetool-x86_64.AppImage')
const caricatore = join(runtime, 'runtime-x86_64')
for (const [p, attesa] of [
  [licenza, '3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986'],
  [linux, '36b44cd0c3d355ee74557bea2353e4539f96e1a09733a52a052bd093134a6142'],
  [win, '20155c8b8aa5b1f575f3757bdf21490e0bac2f19a65a26ce9ba99bcf9f2c69bd'],
  [appimagetool, 'ed4ce84f0d9caff66f50bcca6ff6f35aae54ce8135408b3fa33abfc3cb384eb0'],
  [caricatore, '617aa77314d57c8b8e4fae9c3f0b35af7b30d5529cb69e98f64f92510ed98a46']
]) assert.equal(await impronta(p), attesa, 'Impronta del motore non valida')
console.log('Motori e strumenti locali verificati.')
await percorso(dirname(destinazione), 'isDirectory')
mkdirSync(destinazione, { mode: 0o700 })
const lavoro = mkdtempSync(join(dirname(destinazione), 'costruzione-'))
const sorgenti = join(lavoro, 'app')
const cartellaLinux = join(lavoro, 'Histeon.AppDir')
const cartellaWin = join(destinazione, windows)
const scrivi = (p, dati, mode = 0o644) => writeFileSync(p, dati, { flag: 'wx', mode })
function copia(da, a) {
  assert.ok(lstatSync(da).isFile())
  mkdirSync(dirname(a), { recursive: true })
  copyFileSync(da, a, constants.COPYFILE_EXCL)
}
for (const p of file) copia(join(repo, p), join(sorgenti, p))
scrivi(join(sorgenti, 'package.json'), JSON.stringify(app, null, 2) + '\n')
const archivio = join(lavoro, 'app.asar')
await asar.createPackage(sorgenti, archivio)

function estrai(origine, cartella) {
  const elenco = esegui('/usr/bin/unzip', ['-Z', '-1', origine], lavoro).trimEnd().split('\n')
  assert.ok(elenco.length < 400 && new Set(elenco).size === elenco.length)
  for (const voce of elenco) assert.ok(/^(?:(?:resources|locales)\/)?[A-Za-z0-9_.-]+$/.test(voce) && !voce.includes('..'))
  mkdirSync(cartella, { recursive: true })
  esegui('/usr/bin/unzip', ['-q', '-n', origine, '-x', 'resources/default_app.asar', '-d', cartella], lavoro)
  copia(archivio, join(cartella, 'resources/app.asar'))
}

function personalizzaWindows() {
  const nuovo = join(cartellaWin, 'Histeon Security.exe')
  const binario = pe.NtExecutable.from(readFileSync(join(cartellaWin, 'electron.exe')))
  const risorse = pe.NtExecutableResource.from(binario)
  const gruppi = pe.Resource.IconGroupEntry.fromEntries(risorse.entries)
  assert.ok(gruppi.length)
  const icone = [16, 24, 32, 48, 64, 128, 256].map(n => {
    const png = join(lavoro, 'segno-' + n + '.png')
    esegui('/usr/bin/ksvgtopng', [String(n), String(n), join(repo, 'assets/segno-security.svg'), png], lavoro, { QT_QPA_PLATFORM: 'offscreen' })
    return pe.Data.RawIconItem.from(readFileSync(png), n, n, 32)
  })
  for (const g of gruppi) pe.Resource.IconGroupEntry.replaceIconsForResource(risorse.entries, g.id, g.lang, icone)
  const [versione] = pe.Resource.VersionInfo.fromEntries(risorse.entries)
  const lingue = versione.getAvailableLanguages()
  assert.ok(lingue.length)
  const numerica = app.version.replace('-locale.', '.')
  assert.match(numerica, /^\d+\.\d+\.\d+\.\d+$/)
  for (const lingua of lingue) {
    versione.setFileVersion(numerica, lingua.lang)
    versione.setProductVersion(numerica, lingua.lang)
    versione.setStringValues(lingua, {
      ProductName: nome, FileDescription: nome, InternalName: app.name, CompanyName: 'Histeon',
      OriginalFilename: 'Histeon Security.exe', ProductVersion: app.version
    })
  }
  versione.outputToResourceEntries(risorse.entries)
  const dati = Buffer.from(JSON.stringify(integrita(archivio)))
  risorse.replaceResourceEntry({
    type: 'INTEGRITY', id: 'ELECTRONASAR', lang: lingue[0].lang, codepage: lingue[0].codepage,
    bin: dati.buffer.slice(dati.byteOffset, dati.byteOffset + dati.byteLength)
  })
  // Ridimensiona anche i dati allineati su disco se le nuove icone sono più piccole.
  risorse.outputResource(binario, false, true)
  renameSync(join(cartellaWin, 'electron.exe'), join(lavoro, 'electron-originale.exe'))
  scrivi(nuovo, Buffer.from(binario.generate()))
  return nuovo
}

for (const dir of [destinazione, cartellaWin]) {
  copia(licenza, join(dir, 'LICENSE-Histeon.txt'))
  copia(join(repo, 'connettore/rileva.php'), join(dir, 'connettore/rileva.php'))
  copia(join(repo, 'docs/Guida-pc.md'), join(dir, 'Guida.txt'))
  mkdirSync(join(dir, 'Esempi'))
  for (const [nome, dati] of esempi) scrivi(join(dir, nome), dati)
}
estrai(win, cartellaWin)
const exe = personalizzaWindows()
await fuses.flipFuses(exe, configurazione(true))
esegui('/usr/bin/zip', ['-q', '-X', '-r', '-6', join(destinazione, zip), nome], dirname(cartellaWin))
console.log('Archivio Windows x64 creato.')

const bin = join(cartellaLinux, 'usr/bin')
const documenti = join(cartellaLinux, 'usr/share/doc', app.name)
copia(licenza, join(documenti, 'LICENSE-Histeon.txt'))
estrai(linux, bin)
const eseguibile = join(bin, app.name)
renameSync(join(bin, 'electron'), eseguibile)
await fuses.flipFuses(eseguibile, configurazione(false))
chmodSync(eseguibile, 0o755)
copia(join(repo, 'assets/segno-security.png'), join(cartellaLinux, app.name + '.png'))
symlinkSync(app.name + '.png', join(cartellaLinux, '.DirIcon'))
scrivi(join(cartellaLinux, 'AppRun'), '#!/bin/sh\nset -eu\nqui="$(dirname "$(readlink -f "$0")")"\nexec "$qui/usr/bin/histeon-security"\n', 0o755)
scrivi(join(cartellaLinux, app.name + '.desktop'), [
  '[Desktop Entry]', 'Type=Application', 'Name=' + nome, 'Comment=Inventario locale di WordPress',
  'Exec=' + app.name, 'Icon=' + app.name, 'Terminal=false', 'Categories=Utility;Security;', 'StartupNotify=true', ''
].join('\n'))
const pacchetto = join(destinazione, immagine)
esegui(appimagetool, ['--no-appstream', '--runtime-file', caricatore, '--comp', 'zstd', cartellaLinux, pacchetto],
  lavoro, { ARCH: 'x86_64', APPIMAGE_EXTRACT_AND_RUN: '1' })
chmodSync(pacchetto, 0o755)
console.log('AppImage Linux x64 creata.')
const impronte = []
for (const p of [immagine, zip, windows + '/Histeon Security.exe', windows + '/resources/app.asar',
  'Guida.txt', 'LICENSE-Histeon.txt', 'connettore/rileva.php', ...esempi.keys()]) {
  impronte.push(await impronta(join(destinazione, p)) + '  ' + p)
}
scrivi(join(destinazione, 'SHA256SUMS'), impronte.join('\n') + '\n')
console.log('Impronte scritte. Eseguire la verifica dei pacchetti prima della consegna.')

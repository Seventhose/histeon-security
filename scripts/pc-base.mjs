// Dipendenze di compilazione locali e già disponibili. Nessuna risoluzione dalla rete.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { readFileSync, lstatSync, createReadStream } from 'node:fs'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

export const repo = fileURLToPath(new URL('../', import.meta.url))
export const runtime = join(repo, 'strumenti/runtime')
const radice = repo
const richiedi = createRequire(join(radice, 'package.json'))
for (const [nome, attesa] of Object.entries({
  '@electron/asar': '4.3.2', '@electron/fuses': '2.1.3', resedit: '1.7.2', 'pe-library': '0.4.1', electron: '45.5.0'
})) {
  const configurazione = JSON.parse(readFileSync(join(radice, 'node_modules', nome, 'package.json')))
  assert.equal(configurazione.version, attesa, nome)
}
export const asar = richiedi('@electron/asar')
export const fuses = richiedi('@electron/fuses')
export const pe = richiedi('resedit')
export const nome = 'Histeon Security'
export const licenza = join(repo, 'LICENSE')
export const app = {
  name: 'histeon-security', productName: nome, version: '0.5.0-locale.1',
  private: true, license: 'GPL-3.0-or-later', description: 'Inventario locale di WordPress', main: 'desktop/main.mjs'
}
export const immagine = 'Histeon-Security-linux-x64.AppImage'
export const zip = 'Histeon-Security-windows-x64.zip'
export const windows = 'Windows/' + nome
export const file = [
  'assets/segno-security.png', 'assets/segno-security.svg',
  'assets/telaio/variabili.css', 'assets/telaio/telaio.css',
  ...['bricolage-grotesque', 'inter'].flatMap(f => ['LICENSE-' + f + '.txt', f + '-latin-wght-normal.woff2',
    f + '-latin-ext-wght-normal.woff2'].map(n => 'assets/telaio/caratteri/' + n)),
  'desktop/index.html', 'desktop/main.mjs', 'desktop/ponte.cjs', 'desktop/vista.mjs',
  'desktop/icone.mjs', 'desktop/lettore.mjs', 'desktop/security.css', 'desktop/dati.mjs',
  'desktop/elementi.mjs', 'desktop/elenchi.mjs', 'desktop/confronto.mjs', 'desktop/variazioni.mjs',
  'motore/inventario.mjs', 'motore/versioni.mjs', 'motore/ricerca.mjs', 'motore/strumenti.mjs', 'motore/cataloghi.mjs',
  'fonti/cartella.mjs', 'fonti/catalogo.mjs', 'fonti/mainwp.mjs', 'fonti/copia.mjs', 'fonti/lettura.mjs',
  'dati/avvisi.json', 'dati/azioni.json', 'dati/mainwp-esempio.json', 'risultati/consulto.json'
]
export const sha = dati => createHash('sha256').update(dati).digest('hex')
export async function impronta(percorso) {
  assert.ok(lstatSync(percorso).isFile())
  const hash = createHash('sha256')
  for await (const parte of createReadStream(percorso)) hash.update(parte)
  return hash.digest('hex')
}
export const integrita = percorso => [{
  file: 'resources\\app.asar', alg: 'SHA256', value: sha(asar.getRawHeader(percorso).headerString)
}]
export function esegui(bin, argomenti, dir, ambiente = {}) {
  const env = { PATH: '/usr/bin:/bin', LC_ALL: 'C.UTF-8', HOME: dir, TMPDIR: dir, ...ambiente }
  return execFileSync(bin, argomenti, { env, cwd: dir, timeout: 240000, maxBuffer: 8 * 1024 * 1024,
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: false })
}
export function configurazione(win) {
  const k = fuses.FuseV1Options
  return {
    version: fuses.FuseVersion.V1,
    [k.RunAsNode]: false,
    [k.EnableNodeOptionsEnvironmentVariable]: false,
    [k.EnableNodeCliInspectArguments]: false,
    [k.EnableEmbeddedAsarIntegrityValidation]: win,
    [k.OnlyLoadAppFromAsar]: true,
    [k.GrantFileProtocolExtraPrivileges]: false
  }
}

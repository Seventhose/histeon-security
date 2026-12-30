// Riletture con riferimento fisso, eseguite su un display privato. Solo dati sintetici.
import { app, dialog } from 'electron'
import assert from 'node:assert/strict'
import { copyFileSync, createWriteStream, readFileSync } from 'node:fs'
import { createGzip } from 'node:zlib'
import { pipeline } from 'node:stream/promises'
import { setTimeout as pausa } from 'node:timers/promises'
import { schema } from './carico-dati.mjs'

const file = '/scratch/oggi.sql.gz'
const giri = 6
let finestra, rapporto, errori = 0

// 99.000 plugin diversi e il nucleo di WordPress per 1.000 siti.
function* tabelle(caso) {
  const scese = caso === 'inferiori', offset = caso === 'separati' ? 1000 : 0
  for (const nome of ['', '_sync', '_options']) {
    yield schema(nome)
    for (let n = 1; n <= 1000; n++) {
      const id = n + offset
      if (nome === '') {
        const voci = Array.from({ length: 99 }, (_, j) => ({
          slug: ('modulo-' + id + '-' + j + '-').padEnd(100, 'x') + '/p.php',
          version: (scese ? '1.' : '2.') + (id * 100 + j), active: 1
        }))
        yield '(' + id + ",'https://sito" + id + ".invalid/?q=riservato','" + JSON.stringify(voci) + "','[]',0,0,'')"
      } else if (nome === '_sync') yield '(' + id + ',' + (scese ? 1700000200 : 1700000100) + ",'')"
      else yield '(' + id + ",'site_info','" + JSON.stringify({ wpversion: scese ? '6.4.1' : '6.4.3' }) + "')"
      yield n === 1000 ? ';\n' : ',\n'
    }
  }
}

const esegui = codice => finestra.webContents.executeJavaScript(codice)
const clic = s => esegui('document.querySelector(' + JSON.stringify(s) + ').click()')
async function attendi(criterio, fase) {
  for (let i = 0; i < 1000; i++) {
    if (await criterio()) return
    await pausa(20)
  }
  throw new Error('Tempo superato durante ' + fase)
}
async function fine() {
  await attendi(() => esegui("!document.querySelector('dialog[open]')"), 'la lettura')
  await esegui('new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok(true))))')
}
const decimo = ms => Math.round(ms * 10) / 10

async function controlla(caso, giro, identica) {
  const separati = caso === 'separati', scese = caso === 'inferiori'
  const totale = separati ? 2000 : 1000
  const origine = await esegui("document.querySelector('#origine').textContent")
  assert.equal(origine.includes('Copia invariata'), identica)
  assert.ok(origine.startsWith((separati ? 0 : 1000) + ' siti abbinati su ' + totale))
  assert.equal(await esegui("document.querySelector('#titolo').textContent"), 'Variazioni')
  assert.equal(await esegui("document.querySelectorAll('.hs-variazione').length"), 30)
  assert.equal(await esegui("document.querySelectorAll('button.hs-variazione').length"), separati ? 0 : 30)
  const prima = await esegui("document.querySelector('.hs-variazione').textContent")
  assert.match(prima, separati ? /Solo prima/ : scese ? /100 versioni inferiori.*1 nuova corrispondenza/s : /Invariato/)
  assert.equal(await esegui("document.body.innerText.includes('riservato')"), false)
  await attendi(() => !app.getAppMetrics().some(p => p.name === 'Lettura inventario'), 'la chiusura del lettore')

  rapporto = '/scratch/rapporto-' + giro + '.txt'
  assert.equal(await esegui("security.rapporto('variazioni').then(r => r.valore)"), true)
  const testo = readFileSync(rapporto, 'utf8')
  assert.doesNotMatch(testo, /riservato|\.invalid|modulo-|https?:|[0-9a-f]{64}/i)
  const ids = [...testo.matchAll(/^Sito (\d+) · /gm)].map(x => Number(x[1]))
  assert.deepEqual(ids, Array.from({ length: totale }, (_, i) => i + 1))
  assert.equal(testo.match(/^Sito \d+ · Solo nel riferimento$/gm)?.length ?? 0, separati ? 1000 : 0)
  assert.equal(testo.match(/^Sito \d+ · Solo nel catalogo attuale$/gm)?.length ?? 0, separati ? 1000 : 0)
  assert.equal(testo.match(/^Voci variate 100 · versioni superiori 0 · inferiori 100$/gm)?.length ?? 0, scese ? 1000 : 0)
  assert.equal(testo.match(/^Nuove corrispondenze 1$/gm)?.length ?? 0, scese ? 1000 : 0)
  assert.equal(testo.match(/^Sito \d+ · Nessuna variazione osservata$/gm)?.length ?? 0, caso === 'iniziale' ? 1000 : 0)
  assert.equal(errori, 0)
}

async function prova() {
  assert.equal(process.env.HS_PROVA, 'variazioni')
  app.on('browser-window-created', (_e, f) => { finestra = f })
  app.on('web-contents-created', (_e, wc) => {
    wc.on('console-message', m => { if (m.level === 'error') errori++ })
    wc.on('render-process-gone', () => { errori++ })
  })
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] })
  dialog.showSaveDialog = async () => ({ canceled: false, filePath: rapporto })
  await import('../desktop/main.mjs')
  const copia = caso => '/scratch/' + caso + '.sql.gz'
  for (const caso of ['iniziale', 'inferiori', 'separati']) {
    await pipeline(tabelle(caso), createGzip({ level: 2 }), createWriteStream(copia(caso), { flags: 'wx' }))
  }
  await attendi(() => finestra?.isVisible() && esegui("!!document.querySelector('.hs-statistiche')"), 'l’avvio')
  copyFileSync(copia('iniziale'), file)
  await clic('#apri')
  await clic('.hs-opzione:nth-child(3)')
  await fine()
  await clic('#confronta-copie')
  await clic('#fissa-catalogo')
  await fine()
  await controlla('iniziale', 0, false)

  let giro = 0
  for (let i = 0; i < giri; i++) {
    for (const caso of ['inferiori', 'identica', 'separati', 'iniziale']) {
      const identica = caso === 'identica'
      if (!identica) copyFileSync(copia(caso), file)
      const inizio = performance.now()
      await clic('#rileggi')
      await fine()
      const ms = decimo(performance.now() - inizio)
      await controlla(identica ? 'inferiori' : caso, ++giro, identica)
      const processi = app.getAppMetrics()
      const memoria = tipo => decimo(processi.find(p => p.type === tipo).memory.workingSetSize / 1024)
      console.log('OK ' + JSON.stringify({ giro, caso, ms, principale_MiB: memoria('Browser'), vista_MiB: memoria('Tab') }))
    }
  }
  await clic('#chiudi-copie')
  await attendi(() => esegui("document.querySelector('#titolo').textContent === 'Siti'"), 'la chiusura del confronto')
  assert.equal(await esegui("security.rapporto('variazioni').then(r => r.errore)"), true)
  assert.equal(errori, 0)
  console.log('OK ' + giro + ' riletture, ' + (giro + 1) + ' rapporti, nessun errore della vista.')
}

prova().then(() => app.exit(0)).catch(e => { console.error(e); app.exit(1) })

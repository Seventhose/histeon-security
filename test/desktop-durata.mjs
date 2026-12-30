// Serie più lunga nella stessa finestra. Si alternano voci ripetute e combinazioni quasi tutte distinte.
import { app, dialog } from 'electron'
import { createWriteStream } from 'node:fs'
import { createGzip } from 'node:zlib'
import { pipeline } from 'node:stream/promises'
import { setTimeout as pausa } from 'node:timers/promises'
import { performance } from 'node:perf_hooks'
import assert from 'node:assert/strict'
import { creaCopia, schema } from './carico-dati.mjs'

const normale = '/scratch/ordinaria.sql.gz', estremo = '/scratch/distinte.sql.gz'
const conteggio = Number(process.env.HS_GIRI || 30)
assert.ok([30, 60, 90, 120].includes(conteggio))
let f, sorgente = normale, errori = 0
app.on('browser-window-created', (_e, finestra) => { f = finestra })
app.on('web-contents-created', (_e, wc) => {
  wc.on('console-message', m => { if (m.level === 'error') errori++ })
  wc.on('render-process-gone', () => { errori++ })
})
dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [sorgente] })
const esegui = codice => f.webContents.executeJavaScript(codice)
const clic = s => esegui('document.querySelector(' + JSON.stringify(s) + ').click()')
async function attendi(criterio) {
  for (let t = 0; t < 600; t++) {
    if (await criterio()) return
    await pausa(20)
  }
  throw new Error('Tempo superato nella serie di aperture.')
}
const fine = () => attendi(() => esegui("!document.querySelector('dialog').open"))
const nessunLettore = () => attendi(() => !app.getAppMetrics().some(p => p.name === 'Lettura inventario'))
const cifra = n => Math.round(n * 10) / 10

function* distinte() {
  yield schema('')
  for (let i = 1; i <= 1000; i++) {
    const elenco = Array.from({ length: 99 }, (_, j) => ({
      slug: ('modulo-' + i + '-' + j + '-').padEnd(100, 'x') + '/principale.php',
      version: '123456.234567.345678.' + (500000 + i * 100 + j), active: j % 2
    }))
    yield '(' + i + ",'https://sito" + String(i).padStart(4, '0') + ".invalid/?q=riservato','" + JSON.stringify(elenco) +
      "','[]',0,0,'riservato')" + (i === 1000 ? ';\n' : ',\n')
  }
  yield schema('_sync')
  for (let i = 1; i <= 1000; i++) yield '(' + i + ",1700000000,'')" + (i === 1000 ? ';\n' : ',\n')
  yield schema('_options')
  for (let i = 1; i <= 1000; i++) yield '(' + i + ",'site_info','" + JSON.stringify({ wpversion: '6.5' }) +
    "')" + (i === 1000 ? ';\n' : ',\n')
}

async function serie() {
  await import('../desktop/main.mjs')
  await creaCopia(normale)
  await pipeline(distinte(), createGzip({ level: 2 }), createWriteStream(estremo, { flags: 'wx' }))
  await attendi(() => f?.isVisible() && esegui("!!document.querySelector('.hs-statistiche')"))
  let annullamenti = 0, richieste = 0
  for (let giro = 1; giro <= conteggio; giro++) {
    sorgente = giro % 3 === 0 ? estremo : normale
    const inizio = performance.now()
    const apri = async () => {
      await clic('#apri')
      await clic('.hs-opzione:nth-child(3)')
    }
    await apri()
    await fine()
    await nessunLettore()
    assert.equal(await esegui("document.querySelectorAll('.hs-riga--sito').length"), 30)
    assert.equal(await esegui("document.querySelector('#titolo').textContent"), 'Siti')
    assert.equal(await esegui("document.body.innerText.includes('riservato')"), false)
    const tempo = performance.now() - inizio
    const durata = await esegui('(' + (async estremi => {
      const t = performance.now()
      for (let i = 0; i < 10; i++) {
        const q = estremi ? (i % 2 ? 'modulo-1000-98-' : 'plugin attivo') : (i % 2 ? 'woo 5.4.0 attivo' : 'bricks')
        const r = await window.security.cerca(q)
        const attesi = i % 2 ? (estremi ? 1 : 533) : 1000
        if (!r.valore || r.valore.length !== attesi) throw new Error('Ricerca incoerente')
      }
      return (performance.now() - t) / 10
    }).toString() + ')(' + (sorgente === estremo) + ')')
    richieste += 10
    await clic('.hs-riga--sito')
    await attendi(() => esegui("!!document.querySelector('.hs-statistiche') && document.querySelector('#titolo').textContent === 'sito0001.invalid'"))
    await clic('[data-vista="inventario"]')
    if (sorgente === estremo) {
      assert.equal(await esegui("document.querySelectorAll('.hs-riga--voce').length"), 30)
      assert.equal(await esegui("document.documentElement.scrollWidth <= window.innerWidth"), true)
    }
    if (giro % 5 === 0) {
      await apri()
      await attendi(() => esegui("!!document.querySelector('progress:not([hidden])')"))
      await clic('#annulla')
      await fine()
      await nessunLettore()
      assert.equal(await esegui("document.querySelector('#titolo').textContent"), 'sito0001.invalid')
      annullamenti++
    }
    const principale = app.getAppMetrics().find(p => p.type === 'Browser')
    const grafico = app.getAppMetrics().find(p => p.type === 'Tab')
    const m = process.memoryUsage()
    console.log('OK ' + JSON.stringify({ giro, caso: sorgente === estremo ? 'distinte' : 'ordinario', ms: cifra(tempo),
      ricerca_ms: cifra(durata), principale_MiB: cifra(principale.memory.workingSetSize / 1024),
      vista_MiB: cifra(grafico.memory.workingSetSize / 1024), heap_MiB: cifra(m.heapUsed / 1048576),
      esterna_MiB: cifra(m.external / 1048576), buffer_MiB: cifra(m.arrayBuffers / 1048576) }))
    assert.equal(errori, 0)
  }
  console.log('OK ' + conteggio + ' aperture, ' + richieste + ' ricerche, ' + annullamenti + ' interruzioni con recupero, nessun errore della vista.')
}

serie().then(() => app.exit(0)).catch(e => { console.error(e); app.exit(1) })

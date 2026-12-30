// Avvio a freddo e quattro riletture. Misura fino a due fotogrammi dopo la comparsa delle righe.
import { app, dialog } from 'electron'
import { setTimeout as pausa } from 'node:timers/promises'
import { performance } from 'node:perf_hooks'
import assert from 'node:assert/strict'
import { creaCopia } from './carico-dati.mjs'

let finestra
const esegui = codice => finestra.webContents.executeJavaScript(codice)
const arrotonda = n => Math.round(n * 10) / 10
const archivio = '/scratch/copia.sql.gz'
const revisione = process.env.HS_PRIMA ? 'prima' : 'hs'
app.on('browser-window-created', (_e, f) => { finestra = f })
dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [archivio] })

async function prova() {
  await import('/' + revisione + '/desktop/main.mjs')
  await creaCopia(archivio)
  for (let i = 0; i < 250; i++) {
    if (finestra?.isVisible() && await esegui("!!document.querySelector('.hs-statistiche')")) break
    await pausa(30)
  }
  for (let giro = 1; giro <= 5; giro++) {
    if (giro === 1) await esegui("document.querySelector('#apri').click()")
    const pulsante = giro === 1 ? '.hs-opzione:nth-child(3)' : '#rileggi'
    let tick = performance.now(), ritardo = 0
    const sonda = setInterval(() => {
      const ora = performance.now()
      ritardo = Math.max(ritardo, ora - tick - 16)
      tick = ora
    }, 16)
    const tempo = await esegui('(' + (selettore => new Promise((ok, ko) => {
      const inizio = performance.now()
      const fine = setTimeout(() => ko(new Error('Elenco non disponibile')), 20000)
      const guarda = new MutationObserver(() => {
        if (document.querySelector('dialog[open]') || document.querySelectorAll('.hs-riga--sito').length !== 30) return
        guarda.disconnect()
        clearTimeout(fine)
        requestAnimationFrame(() => requestAnimationFrame(() => ok(performance.now() - inizio)))
      })
      guarda.observe(document.body, { childList: true, attributes: true, subtree: true })
      document.querySelector(selettore).click()
    })).toString() + ')(' + JSON.stringify(pulsante) + ')')
    clearInterval(sonda)
    assert.equal(await esegui("document.querySelectorAll('.hs-riga--sito').length"), 30)
    await pausa(150)
    const memoria = app.getAppMetrics().find(p => p.type === 'Browser').memory.workingSetSize
    console.log('OK ' + JSON.stringify({ revisione, giro, elenco_ms: arrotonda(tempo), ritardo_ms: arrotonda(ritardo),
      principale_MiB: arrotonda(memoria / 1024) }))
  }
}

prova().then(() => app.exit(0)).catch(e => { console.error(e); app.exit(1) })

// Solo in prova-desktop.sh. La copia è montata in sola lettura, senza rete, fotografie o stampe di dati.
import { app, dialog } from 'electron'
import { setTimeout as pausa } from 'node:timers/promises'
import assert from 'node:assert/strict'

const revisione = process.env.HS_PRIMA ? 'prima' : 'hs'
const soloAperture = process.env.HS_APERTURE === '1'
const misura = n => Math.round(n * 10) / 10
let finestra, errori = 0
app.on('browser-window-created', (_e, f) => { finestra = f })
app.on('web-contents-created', (_e, wc) => {
  wc.on('console-message', m => { if (m.level === 'error') errori++ })
  wc.on('render-process-gone', () => { errori++ })
})
const esegui = s => finestra.webContents.executeJavaScript(s)

async function prova() {
  assert.equal(process.env.HS_PROVA, 'tempi-copia')
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: ['/scratch/copia.sql.gz'] })
  await import('/' + revisione + '/desktop/main.mjs')
  for (let i = 0; i < 250; i++) {
    if (finestra?.isVisible() && await esegui("!!document.querySelector('.hs-statistiche')")) break
    await pausa(30)
  }
  const misure = []
  for (let giro = 1; giro <= 5; giro++) {
    const apri = giro === 1 || soloAperture
    if (apri) await esegui("document.querySelector('#apri').click()")
    const pulsante = apri ? '.hs-opzione:nth-child(3)' : '#rileggi'
    let tick = performance.now(), ritardo = 0
    const sonda = setInterval(() => {
      const ora = performance.now()
      ritardo = Math.max(ritardo, ora - tick - 16)
      tick = ora
    }, 16)
    const tempo = await esegui('(' + (selettore => new Promise((ok, ko) => {
      const inizio = performance.now()
      const fine = setTimeout(() => ko(new Error('Attesa terminata')), 20000)
      const guarda = new MutationObserver(() => {
        if (document.querySelector('dialog[open]') || !document.querySelector('.hs-riga--sito')) return
        guarda.disconnect()
        clearTimeout(fine)
        requestAnimationFrame(() => requestAnimationFrame(() => ok(performance.now() - inizio)))
      })
      guarda.observe(document.body, { childList: true, attributes: true, subtree: true })
      document.querySelector(selettore).click()
    })).toString() + ')(' + JSON.stringify(pulsante) + ')')
    clearInterval(sonda)
    assert.ok(await esegui("document.querySelector('#titolo').textContent === 'Siti'"))
    assert.equal(await esegui("document.querySelector('#origine').textContent.includes('Copia invariata')"), revisione === 'hs' && !apri)
    await pausa(150)
    const memoria = app.getAppMetrics().find(p => p.type === 'Browser').memory.workingSetSize
    misure.push({ revisione, giro, elenco_ms: misura(tempo), ritardo_ms: misura(ritardo), principale_MiB: misura(memoria / 1024) })
  }
  assert.equal(errori, 0)
  for (const r of misure) console.log('OK ' + JSON.stringify(r))
}

prova().then(() => app.exit(0)).catch(() => app.exit(1))

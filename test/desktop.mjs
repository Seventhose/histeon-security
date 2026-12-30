import { app, BrowserWindow, dialog, clipboard } from 'electron'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { setTimeout as pausa } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import { daEsempio } from '../fonti/catalogo.mjs'
import { caricoFinestra } from './desktop-carico.mjs'

let f
const errori = []
app.on('web-contents-created', (_e, wc) => {
  wc.on('console-message', msg => {
    if (msg.level === 'error') { errori.push(msg.message); console.error(msg.message.slice(0, 250)) }
  })
  wc.on('did-fail-load', (_e, n, s) => console.error('Caricamento', n, s))
})
app.on('browser-window-created', (_e, finestra) => { f = finestra })
const esegui = codice => f.webContents.executeJavaScript(codice)
const clic = selettore => esegui('document.querySelector(' + JSON.stringify(selettore) + ').click()')
async function attendi(condizione, nome = condizione) {
  for (let t = 0; t < 140; t++) {
    if (await condizione()) return
    await pausa(55)
  }
  throw new Error('Tempo superato per ' + nome)
}
const vede = s => attendi(() => esegui('Boolean(document.querySelector(' + JSON.stringify(s) + '))'), s)
const testo = s => esegui('document.querySelector(' + JSON.stringify(s) + ').innerText')
async function salva(selettore, percorso) {
  // Il file può essere già visibile mentre la finestra attende ancora la risposta del processo principale.
  const conferma = () => esegui("document.querySelector('#messaggio:not([hidden])')?.textContent")
  const attesa = selettore === '#esporta' ? 'Inventario salvato senza nome del sito o indirizzo.' : 'Rapporto salvato senza indirizzi.'
  assert.equal(existsSync(percorso), false)
  assert.equal(await conferma(), undefined, 'Una conferma precedente è ancora visibile')
  await clic(selettore)
  await attendi(async () => (await conferma()) === attesa, 'conferma del salvataggio ' + selettore)
  const dati = readFileSync(percorso, 'utf8')
  assert.ok(dati.length > 0)
  return dati
}
const mostra = async nome => {
  await esegui('document.fonts.ready.then(() => true)')
  await pausa(180)
  assert.ok(await esegui('document.documentElement.scrollWidth <= window.innerWidth'), 'Larghezza ' + nome)
  if (existsSync('/foto')) writeFileSync('/foto/' + nome + '.png', (await f.webContents.capturePage()).toPNG())
}
const chiudi = () => clic('#chiudi')
function premi(keyCode) {
  f.focus()
  f.webContents.focus()
  f.webContents.sendInputEvent({ type: 'keyDown', keyCode })
  if (keyCode === 'Enter') f.webContents.sendInputEvent({ type: 'char', keyCode: '\r' })
  f.webContents.sendInputEvent({ type: 'keyUp', keyCode })
}
async function accessibilita(nome) {
  const errori = await esegui("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}).then(r=>r.violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)]))")
  assert.deepEqual(errori, [], nome + ' ' + JSON.stringify(errori))
}

function sitiDiProva() {
  const q = s => String.fromCharCode(96) + s + String.fromCharCode(96)
  const tabella = (nome, campi, righe) => 'CREATE TABLE ' + q('m_mainwp_wp' + nome) + ' (\n' +
    campi.split(' ').map(c => '  ' + q(c) + ' text').join(',\n') + '\n) ENGINE=InnoDB;\nINSERT INTO ' +
    q('m_mainwp_wp' + nome) + ' VALUES\n' + righe.join(',\n') + ';\n'
  const elenco = Array.from({ length: 34 }, (_, i) => i + 1)
  const sql = tabella('', 'id url plugins themes suspended is_staging',
    elenco.map(i => "(" + i + ",'https://sito" + i + ".invalid/?q=riservato','[]','[]',0,0)")) +
    tabella('_sync', 'wpid dtsSync sync_errors', elenco.map(i => '(' + i + ",1700000000,'" + (i % 3 ? '' : 'riservato') + "')")) +
    tabella('_options', 'wpid name value', elenco.map(i => '(' + i + ",'site_info','" + JSON.stringify({wpversion:'6.4.2'}) + "')"))
  writeFileSync('/scratch/copia.sql.gz', gzipSync(sql))
}

async function prova() {
  await import('../desktop/main.mjs')
  await attendi(() => f && f.isVisible(), 'finestra')
  await vede('.hs-statistiche')
  assert.equal(await testo('#titolo'), 'Negozio di esempio')
  assert.equal(await esegui('document.querySelectorAll(".hs-priorita .hs-riga").length'), 3)
  assert.equal(await esegui('typeof window.require + typeof window.process'), 'undefinedundefined')
  const pref = f.webContents.getLastWebPreferences()
  assert.ok(pref.sandbox && pref.contextIsolation && !pref.nodeIntegration && !pref.devTools)
  assert.equal(await esegui("window.open('about:blank') === null"), true)
  assert.equal((await esegui("window.security.apri('/scratch')")).errore, true)
  assert.equal((await esegui("window.security.sito('1')")).errore, true)
  assert.equal((await esegui("window.security.fonte('https://esempio.invalid')")).errore, true)
  await mostra('panoramica')
  await esegui(readFileSync('/axe.js', 'utf8') + '\n;void 0')
  await accessibilita('Panoramica')
  await clic('.hs-priorita .hs-riga')
  await mostra('avviso')
  await accessibilita('Scheda')
  assert.equal(await testo('#titolo-dialogo'), 'WooCommerce')
  await clic('#corpo-dialogo button')
  await attendi(async () => (await clipboard.readText()).startsWith('https://'), 'fonte')
  await chiudi()
  await clic('[data-vista="inventario"]')
  await mostra('inventario')
  assert.ok(await esegui("parseInt(getComputedStyle(document.querySelector('input')).paddingLeft) >= 36"))
  await accessibilita('Inventario')
  await esegui("const cerca = document.querySelector('input'); cerca.value='woo'; cerca.dispatchEvent(new Event('input'))")
  assert.equal(await esegui('document.querySelectorAll(".hs-tabella .hs-riga").length'), 1)
  await clic('.hs-tabella .hs-riga')
  assert.equal(await esegui('document.querySelectorAll(".hs-associati .hs-riga").length'), 2)
  await chiudi()
  await clic('[data-vista="avvisi"]')
  assert.equal(await esegui('document.querySelectorAll(".hs-tabella .hs-riga").length'), 20)
  await accessibilita('Avvisi')
  await esegui("document.querySelector('#apri').focus()")
  premi('Enter')
  await vede('dialog[open]')
  await mostra('origini')
  await accessibilita('Origini')
  premi('Escape')
  await attendi(() => esegui("!document.querySelector('dialog').open"), 'chiusura da tastiera')
  await clic('[data-vista="panoramica"]')
  f.setContentSize(800, 640)
  await mostra('compatta')
  f.setContentSize(1240, 844)
  console.log('OK Cornice Carta, filtri, dettagli, isolamento, tastiera e controlli axe')
  let selezione
  dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [selezione] })
  dialog.showSaveDialog = async () => ({ canceled: false, filePath: '/scratch/inventario.json' })
  const salvato = await salva('#esporta', '/scratch/inventario.json')
  assert.deepEqual(JSON.parse(salvato), daEsempio().siti[0].inventario)
  await clic('#esporta')
  await vede('dialog[open]')
  assert.equal(await testo('#titolo-dialogo'), 'Esportazione non riuscita')
  assert.match(await testo('#corpo-dialogo'), /esiste già/)
  assert.equal(readFileSync('/scratch/inventario.json', 'utf8'), salvato)
  await chiudi()
  const apri = async (n, nome) => {
    selezione = nome
    await clic('#apri')
    await clic('.hs-opzione:nth-child(' + n + ')')
    await attendi(() => esegui('!document.querySelector("dialog").open || !document.querySelector(".hs-attesa")'), 'lettura')
  }
  await apri(3, '/scratch/inventario.json')
  assert.equal(await testo('#titolo'), 'Inventario importato')
  mkdirSync('/scratch/wp/wp-includes', { recursive: true })
  writeFileSync('/scratch/wp/wp-includes/version.php', "<?php\n$wp_version = '6.5.1';")
  await apri(2, '/scratch/wp')
  assert.match(await testo('#origine'), /6\.5\.1/)
  writeFileSync('/scratch/wp/wp-includes/version.php', "<?php\n$wp_version = '6.5.2';")
  await clic('#rileggi')
  await attendi(async () => (await testo('#origine')).includes('6.5.2'), 'rilettura')
  sitiDiProva()
  await apri(3, '/scratch/copia.sql.gz')
  assert.equal(await testo('#titolo'), 'Siti')
  assert.doesNotMatch(await testo('body'), /riservato/)
  assert.equal(await esegui('document.querySelectorAll(".hs-tabella .hs-riga").length'), 30)
  await mostra('siti')
  await accessibilita('Elenco MainWP')
  await clic('.hs-pagina button:last-child')
  assert.equal(await esegui('document.querySelectorAll(".hs-tabella .hs-riga").length'), 4)
  await clic('.hs-riga--sito')
  await vede('.hs-statistiche')
  assert.match(await testo('#titolo'), /\.invalid$/)
  const vecchio = await testo('#titolo')
  await apri(3, '/scratch/mancante.json')
  assert.equal(await testo('#titolo-dialogo'), 'Lettura interrotta')
  assert.equal(await testo('#titolo'), vecchio)
  await chiudi()
  console.log('OK Esportazione senza sovrascrittura, JSON, cartella, rilettura, copia MainWP, pagine e gestione errori')
  await caricoFinestra({ f, apri, esegui, clic, attendi, vede, mostra, testo, accessibilita, chiudi, premi, salva })
  assert.deepEqual(errori, [])
}
prova().then(() => app.exit(0)).catch(e => { console.error(e); app.exit(1) })

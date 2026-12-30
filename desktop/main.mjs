import { app, BrowserWindow, Menu, clipboard, dialog, ipcMain, protocol, session, utilityProcess } from 'electron'
import { join, dirname, basename, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readFile, writeFile } from 'node:fs/promises'
import { daEsempio, esporta } from '../fonti/catalogo.mjs'
import { percorso } from '../fonti/lettura.mjs'
import { analizza } from '../motore/inventario.mjs'
import { cercaComponenti, confrontaInventari, inventarioDaIndice, rapporto, rapportoCatalogo } from '../motore/strumenti.mjs'
import { prepara, categoria } from './dati.mjs'

const radice = fileURLToPath(new URL('../', import.meta.url))
const origine = 'histeon://security'
const pagina = origine + '/desktop/index.html'
const fileAmmessi = new Set([
  'desktop/index.html', 'desktop/security.css', 'desktop/vista.mjs', 'desktop/icone.mjs',
  'desktop/elementi.mjs', 'desktop/elenchi.mjs', 'desktop/confronto.mjs',
  'motore/ricerca.mjs', 'motore/versioni.mjs',
  'assets/segno-security.svg', 'assets/telaio/variabili.css', 'assets/telaio/telaio.css',
  ...['inter', 'bricolage-grotesque'].flatMap(nome => ['latin', 'latin-ext'].map(
    alfabeto => 'assets/telaio/caratteri/' + nome + '-' + alfabeto + '-wght-normal.woff2'
  ))
])
const mime = { '.html': 'text/html', '.css': 'text/css', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }
const fonti = new Map(analizza({ completo: false, componenti: [] }).map(a => [a.id, a.fonte]))
let finestra, catalogo, ultimo, interrompi, selezionato, riferimento
let occupato = false
app.setName('Histeon Security')
if (process.platform === 'win32') app.setAppUserModelId('it.histeon.security')
protocol.registerSchemesAsPrivileged([{ scheme: 'histeon', privileges: { standard: true, secure: true } }])

function preparaSessione() {
  const contesto = session.fromPartition('security', { cache: false })
  contesto.setPermissionRequestHandler((_wc, _p, rispondi) => rispondi(false))
  contesto.setPermissionCheckHandler(() => false)
  contesto.on('will-download', e => e.preventDefault())
  contesto.webRequest.onBeforeRequest((d, fine) => fine({ cancel: !d.url.startsWith(origine + '/') }))
  contesto.protocol.handle('histeon', async richiesta => {
    const file = richiesta.url.slice(origine.length + 1)
    if (richiesta.method !== 'GET' || !richiesta.url.startsWith(origine + '/') || !fileAmmessi.has(file)) {
      return new Response(null, { status: 404 })
    }
    const corpo = await readFile(join(radice, file))
    return new Response(corpo, { headers: {
      'Content-Type': mime[extname(file)], 'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'"
    } })
  })
  return contesto
}

class ErroreLettura extends Error {
  constructor(causa) {
    super('Lettura interrotta.')
    this.causa = ['limite', 'duplicato', 'mancante', 'permessi', 'archivio', 'formato', 'tempo'].includes(causa) ? causa : 'lettura'
  }
}

function avanzamento(stato) {
  if (!finestra || finestra.isDestroyed() || !stato ||
      !['file', 'copia', 'pannello', 'riepiloghi'].includes(stato.fase)) return
  const numero = v => Number.isSafeInteger(v) && v >= 0 ? v : 0
  const letti = numero(stato.letti), totale = numero(stato.totale)
  finestra.setProgressBar(totale ? Math.min(letti / totale, 1) : 2)
  finestra.webContents.send('hs:avanzamento', { fase: stato.fase, letti, totale })
}

function leggi(fonte) {
  return new Promise((resolve, reject) => {
    const env = {}
    for (const k of ['HOME', 'USERPROFILE', 'SystemRoot', 'TEMP', 'TMP', 'TMPDIR', 'LANG', 'LOCALAPPDATA', 'APPDATA']) {
      if (process.env[k]) env[k] = process.env[k]
    }
    const processo = utilityProcess.fork(join(radice, 'desktop/lettore.mjs'), [], {
      serviceName: 'Lettura inventario', stdio: 'ignore', env, execArgv: ['--max-old-space-size=384']
    })
    let fine = false, avviato = false
    const termina = (dati, errore) => {
      if (fine) return
      fine = true
      clearTimeout(timer)
      interrompi = undefined
      if (avviato && processo.pid) processo.kill()
      if (finestra && !finestra.isDestroyed()) finestra.setProgressBar(-1)
      if (errore) reject(new ErroreLettura(errore))
      else resolve(dati)
    }
    const timer = setTimeout(() => termina(null, 'tempo'), 90000)
    interrompi = () => termina(null)
    processo.on('message', r => {
      if (fine) return
      if (r?.avanzamento) avanzamento(r.avanzamento)
      else if (r?.valore) termina(r.valore)
      else termina(null, r?.errore || 'lettura')
    })
    processo.once('exit', () => termina(null, 'lettura'))
    processo.once('error', () => termina(null, 'lettura'))
    processo.once('spawn', () => {
      avviato = true
      if (fine) processo.kill()
      else processo.postMessage(fonte)
    })
  })
}

function scegli(id, dati = catalogo) {
  if (!Number.isSafeInteger(id) || id < 1) throw new RangeError()
  const pos = dati.posizioni.get(id)
  if (pos === undefined) throw new RangeError()
  return { ...dati.siti[pos], inventario: inventarioDaIndice(dati.indice, pos) }
}
function confronto(sito, rif) {
  return rif && sito.id === rif.id && sito.nome === rif.nome ?
    { ...confrontaInventari(rif.inventario, sito.inventario), origine: rif.origine } : null
}
function dettaglio({ inventario, ...meta }, paragone) {
  return { ...meta, voci: inventario.componenti, schede: analizza(inventario), confronto: paragone }
}
function seleziona(id) {
  const sito = scegli(id)
  const paragone = confronto(sito, riferimento)
  if (!paragone) riferimento = undefined
  selezionato = id
  return dettaglio(sito, paragone)
}

async function apri(scelta) {
  if (!['mainwp', 'file', 'cartella', 'esempio', 'rileggi'].includes(scelta)) throw new TypeError()
  let fonte = { tipo: scelta }
  if (scelta === 'rileggi') {
    if (!ultimo) throw new Error()
    fonte = ultimo
  }
  if (scelta === 'file' || scelta === 'cartella') {
    const dir = scelta === 'cartella'
    const risultato = await dialog.showOpenDialog(finestra, {
      title: dir ? 'Scegli la cartella principale di WordPress' : 'Apri inventario o copia di MainWP',
      properties: [dir ? 'openDirectory' : 'openFile', 'dontAddToRecent'],
      ...(dir ? {} : { filters: [{ name: 'Inventario JSON o copia .sql.gz', extensions: ['json', 'gz'] }] })
    })
    if (risultato.canceled || risultato.filePaths.length !== 1) return null
    fonte.percorso = risultato.filePaths[0]
  }
  const dati = fonte.tipo === 'esempio' ? prepara(daEsempio()) : await leggi(fonte)
  if (!dati) return null
  const { tipo, creato, ripiego, siti } = dati
  dati.posizioni = new Map(siti.map((s, i) => [s.id, i]))
  const conserva = scelta === 'rileggi' && dati.posizioni.has(selezionato) &&
    catalogo.siti[catalogo.posizioni.get(selezionato)].nome === siti[dati.posizioni.get(selezionato)].nome
  const sito = scegli(conserva ? selezionato : siti[0].id, dati)
  const primo = dettaglio(sito, conserva ? confronto(sito, riferimento) : null)
  // Scambio solo dopo che riepiloghi e primo dettaglio sono pronti. Un errore lascia la vista precedente.
  if (!conserva) riferimento = undefined
  selezionato = sito.id
  catalogo = dati
  ultimo = fonte.tipo === 'esempio' ? undefined : fonte
  return { tipo, creato, ripiego, siti, primo, conserva }
}

async function confronta({ id, origine }) {
  if (id !== selezionato || !['file', 'sessione', 'dimentica'].includes(origine)) throw new TypeError()
  if (origine === 'dimentica') { riferimento = undefined; return false }
  const sito = scegli(id)
  let inventario = sito.inventario
  if (origine === 'file') {
    const r = await dialog.showOpenDialog(finestra, {
      title: 'Scegli un inventario precedente dello stesso sito',
      properties: ['openFile', 'dontAddToRecent'], filters: [{ name: 'Inventario JSON', extensions: ['json'] }]
    })
    if (r.canceled || r.filePaths.length !== 1) return null
    inventario = await leggi({ tipo: 'riferimento', percorso: r.filePaths[0] })
    if (!inventario) return null
  }
  const candidato = { id, nome: sito.nome, inventario, origine }
  const risultato = confronto(sito, candidato)
  riferimento = candidato
  return risultato
}

async function salva(id, resoconto = false) {
  const selezione = resoconto && id && typeof id === 'object'
  const gruppo = resoconto && (id === 'tutti' || selezione)
  let scelti = catalogo.siti
  if (selezione) {
    if (!Array.isArray(id.siti) || !id.siti.length || id.siti.length > scelti.length ||
        new Set(id.siti).size !== id.siti.length || (id.avviso !== null && !fonti.has(id.avviso))) throw new TypeError()
    scelti = id.siti.map(n => {
      const s = catalogo.siti[catalogo.posizioni.get(n)]
      if (!Number.isSafeInteger(n) || !s || (id.avviso && !s.aperti[id.avviso])) throw new TypeError()
      return s
    })
  }
  if (!gruppo && id !== selezionato) throw new TypeError()
  const sito = gruppo ? null : scegli(id)
  const testo = gruppo ? rapportoCatalogo(scelti, selezione ? id.avviso : null) :
    resoconto ? rapporto(sito, confronto(sito, riferimento)) : esporta(sito.inventario)
  const estensione = resoconto ? 'txt' : 'json'
  const r = await dialog.showSaveDialog(finestra, {
    title: selezione ? 'Salva il rapporto dei siti filtrati' :
      resoconto ? (gruppo ? 'Salva il rapporto di tutti i siti' : 'Salva il rapporto del sito') : 'Salva un nuovo inventario senza indirizzi',
    defaultPath: selezione ? 'rapporto-selezione.txt' : resoconto ? (gruppo ? 'rapporto-siti.txt' : 'rapporto-histeon.txt') : 'inventario-histeon.json',
    filters: [{ name: resoconto ? 'Rapporto di testo' : 'Inventario JSON', extensions: [estensione] }],
    properties: ['dontAddToRecent']
  })
  if (r.canceled || !r.filePath) return null
  if (extname(r.filePath).toLowerCase() !== '.' + estensione || /[:\x00-\x1f]/.test(basename(r.filePath))) throw new TypeError()
  await percorso(dirname(r.filePath), 'isDirectory')
  await writeFile(r.filePath, testo, { flag: 'wx', mode: 0o600 })
  return true
}

function canale(nome, azione) {
  ipcMain.handle('hs:' + nome, async (evento, dato) => {
    const wc = finestra?.webContents
    if (!wc || evento.sender !== wc || evento.senderFrame !== wc.mainFrame || evento.senderFrame.url !== pagina) {
      return { errore: true }
    }
    if (nome === 'ferma') { interrompi?.(); return {} }
    if (occupato) return { errore: true }
    occupato = true
    try { return { valore: await azione(dato) } }
    catch (e) { return { errore: true, causa: e instanceof ErroreLettura ? e.causa : categoria(e) } }
    finally { occupato = false }
  })
}

async function avvio() {
  Menu.setApplicationMenu(null)
  const contesto = preparaSessione()
  canale('avvia', () => apri('esempio'))
  canale('apri', apri)
  canale('ferma', () => {})
  canale('sito', seleziona)
  canale('esporta', id => salva(id))
  canale('confronta', confronta)
  canale('cerca', testo => cercaComponenti(catalogo.indice, testo))
  canale('rapporto', id => salva(id, true))
  canale('fonte', async id => {
    if (typeof id !== 'string' || !fonti.has(id) || !fonti.get(id).startsWith('https://')) throw new TypeError()
    await clipboard.writeText(fonti.get(id))
    return true
  })
  finestra = new BrowserWindow({
    title: 'Histeon Security', width: 1240, height: 844, minWidth: 760, minHeight: 610,
    backgroundColor: '#fbf9f5', show: false, autoHideMenuBar: true,
    icon: join(radice, 'assets/segno-security.png'),
    webPreferences: {
      session: contesto, sandbox: true, contextIsolation: true, nodeIntegration: false,
      webSecurity: true, webviewTag: false, devTools: false, spellcheck: false, navigateOnDragDrop: false,
      preload: join(radice, 'desktop/ponte.cjs')
    }
  })
  const wc = finestra.webContents
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  for (const nome of ['will-navigate', 'will-frame-navigate', 'will-attach-webview']) wc.on(nome, e => e.preventDefault())
  finestra.once('ready-to-show', () => finestra.show())
  finestra.on('closed', () => { interrompi?.(); finestra = catalogo = riferimento = selezionato = ultimo = undefined })
  await finestra.loadURL(pagina)
}

app.on('window-all-closed', () => app.quit())
app.whenReady().then(avvio).catch(() => app.exit(1))

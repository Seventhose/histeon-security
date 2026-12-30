import { homedir } from 'node:os'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { lettoreMainWP, oggetto } from '../motore/inventario.mjs'
import { versione } from '../motore/versioni.mjs'
import { elenco, json, MiB, percorso, primiByte, sotto } from './lettura.mjs'
import { estraiCopia } from './copia.mjs'

const esegui = promisify(execFile)
const massimo = 1000
const flag = v => v === '1' || v === 1
const data = v => /^[1-9][0-9]{8,9}$/.test(String(v)) ? Number(v) : null
function numero(v) {
  if (!/^[1-9][0-9]{0,14}$/.test(String(v))) throw new Error('Identificativo inatteso.')
  return Number(v)
}
function decodifica(testo) {
  if (typeof testo !== 'string' || testo.length > 4 * MiB) return null
  try { return JSON.parse(testo) } catch { return null }
}
// La vista mostra solo il nome. L'abbinamento fra copie distingue anche porta e percorso di installazione.
const origini = new WeakMap()
export const origineSito = sito => origini.get(sito.inventario) ?? null
function nomeSito(raw, n, inventario) {
  const anonimo = 'Sito ' + n
  if (typeof raw !== 'string' || raw.length > 4096) return anonimo
  try {
    const u = new URL(raw)
    if (!/^https?:$/.test(u.protocol) || u.hostname.length > 253 || !/^[a-z0-9._-]+$/i.test(u.hostname)) return anonimo
    if (/^https?:\/\/[^\/@?#]+(?:[\/?#]|$)/i.test(raw) && !/[\x00-\x20\\]/.test(raw) && !u.username && !u.password) {
      const base = u.origin + u.pathname.replace(/\/$/, '')
      origini.set(inventario, createHash('sha256').update(base).digest('hex'))
    }
    return u.hostname
  } catch { return anonimo }
}

// Durante una sola importazione conserviamo le impronte delle liste, senza i campi liberi del JSON.
function lettoreListe() {
  const converti = lettoreMainWP()
  const combinazioni = new Map()
  let riferimenti = 0
  return r => {
    // La lunghezza distingue la fine dei plugin dall'inizio dei temi.
    const chiave = typeof r.plugins === 'string' && typeof r.themes === 'string' &&
      r.plugins.length + r.themes.length <= 32768
      ? createHash('sha256').update(r.plugins.length + ':').update(r.plugins).update(r.themes).digest('hex') : null
    const nota = chiave && combinazioni.get(chiave)
    if (nota) {
      const componenti = nota.voci.slice()
      componenti[0] = { ...componenti[0] }
      return { inventario: { completo: false, componenti }, listeMancanti: false, saltati: nota.saltati }
    }
    const plugins = decodifica(r.plugins)
    const themes = decodifica(r.themes)
    const inventario = converti({ plugins, themes, wpversion: null })
    const listeMancanti = !Array.isArray(plugins) || !Array.isArray(themes)
    const attesi = (Array.isArray(plugins) ? plugins.length : 0) + (Array.isArray(themes) ? themes.length : 0)
    const voci = inventario.componenti
    const saltati = attesi + 1 - voci.length
    if (chiave && !listeMancanti && combinazioni.size < 256 && riferimenti + voci.length <= 16384 &&
        voci.every((v, i) => !i || Object.isFrozen(v))) {
      combinazioni.set(chiave, { voci, saltati })
      riferimenti += voci.length
    }
    return { inventario, listeMancanti, saltati }
  }
}

// Le tabelle possono presentarsi in qualunque ordine. I record si uniscono per ID, mai per nome.
function raccolta() {
  const mappe = { siti: new Map(), sync: new Map(), opzioni: new Map() }
  const leggiListe = lettoreListe()
  let quanti = 0
  function aggiungi(tipo, r) {
    if (tipo === 'opzioni' && r.name !== 'site_info') return
    const id = numero(tipo === 'siti' ? r.id : r.wpid)
    const mappa = mappe[tipo]
    if (mappa.has(id)) throw Object.assign(new Error('Identificativo duplicato.'), { code: 'HS_DUPLICATO' })
    if (mappa.size >= massimo) throw new RangeError('Troppi siti.')
    if (tipo === 'sync') {
      mappa.set(id, { sincronizzato: data(r.dtsSync), errore: Boolean(r.sync_errors && r.sync_errors !== '0') })
    } else if (tipo === 'opzioni') {
      const info = decodifica(r.value)
      mappa.set(id, oggetto(info) ? versione(info.wpversion) : null)
    } else {
      const { inventario, listeMancanti, saltati } = leggiListe(r)
      quanti += inventario.componenti.length
      if (quanti > 100000) throw new RangeError('Catalogo troppo grande.')
      mappa.set(id, {
        id, nome: nomeSito(r.url, id, inventario), sospeso: flag(r.suspended), prova: flag(r.is_staging),
        listeMancanti, saltati, inventario
      })
    }
  }
  function chiudi() {
    if (!mappe.siti.size) throw new Error('Nessun sito disponibile.')
    return [...mappe.siti.values()].map(sito => {
      const info = mappe.sync.get(sito.id) || { sincronizzato: null, errore: false }
      sito.inventario.componenti[0].versione = mappe.opzioni.get(sito.id) ?? null
      return { ...sito, ...info }
    }).sort((a, b) => a.nome.localeCompare(b.nome, 'it') || a.id - b.id)
  }
  return { aggiungi, chiudi }
}

export async function copia(nome, creato = null, avanzamento, verifica) {
  if (verifica) delete verifica.impronta
  const dati = raccolta()
  const esito = await estraiCopia(nome, dati.aggiungi, avanzamento, verifica)
  const catalogo = esito?.identica ? { tipo: 'copia', creato, identica: true } : { tipo: 'copia', creato, siti: dati.chiudi() }
  if (verifica) verifica.impronta = esito.impronta
  return catalogo
}

const esadecimale = s => {
  if (!/^[A-F0-9]*$/.test(s) || s.length % 2 !== 0) throw new Error('Dato non leggibile.')
  return Buffer.from(s, 'hex').toString('utf8')
}

// Client locale già in uso con MainWP Linux. Non si cerca nel PATH e non si avviano servizi.
async function pannello(socket) {
  const client = join(homedir(), '.local/share/mainwp-linux/strumenti/runtime/mariadb-10.11.20-linux-systemd-x86_64/bin/mariadb')
  const file = await primiByte(client, 12 * MiB)
  if (createHash('sha256').update(file).digest('hex') !== '312cbdd10ad8816203254d2f4db6688fc7771153c9b315a6d39fa1d8264e4fad') {
    throw new Error('Client non riconosciuto.')
  }
  async function seleziona(sql) {
    const args = ['--no-defaults', '--protocol=SOCKET', '--socket=' + socket, '--local-infile=0',
      '--default-character-set=utf8mb4', '--batch', '--skip-column-names', '--connect-timeout=3',
      'mainwp', '--execute', 'START TRANSACTION READ ONLY; ' + sql + '; ROLLBACK']
    const { stdout } = await esegui(client, args, {
      timeout: 12000, maxBuffer: 64 * MiB, shell: false, env: { LANG: 'C.UTF-8', MYSQL_HISTFILE: '/dev/null' }
    })
    return stdout.split('\n').filter(Boolean)
  }
  const tabelle = await seleziona("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA='mainwp' AND TABLE_TYPE='BASE TABLE' AND TABLE_NAME REGEXP '^[a-zA-Z0-9_]*mainwp_wp$' LIMIT 2")
  if (tabelle.length !== 1 || !/^[a-zA-Z0-9_]{0,40}mainwp_wp$/.test(tabelle[0])) throw new Error('Tabella MainWP ambigua.')
  const base = tabelle[0]
  const hex = campo => 'HEX(IFNULL(' + campo + ",''))"
  const query = [
    "SELECT 's',id," + ['url', 'plugins', 'themes'].map(hex).join(',') + ',suspended,is_staging FROM ' + base,
    "SELECT 'd',wpid,dtsSync,IF(OCTET_LENGTH(sync_errors)>0,1,0) FROM " + base + '_sync',
    "SELECT 'v',wpid," + hex("JSON_OBJECT('wpversion',JSON_VALUE(value,'$.wpversion'))") + ' FROM ' + base + "_options WHERE name='site_info'"
  ].map(q => q + ' LIMIT ' + (massimo + 1)).join('; ')
  const dati = raccolta()
  for (const linea of await seleziona(query)) {
    const [tipo, id, a, b, c, d, e] = linea.split('\t')
    if (tipo === 's') dati.aggiungi('siti', { id, url: esadecimale(a), plugins: esadecimale(b), themes: esadecimale(c), suspended: d, is_staging: e })
    else if (tipo === 'd') dati.aggiungi('sync', { wpid: id, dtsSync: a, sync_errors: b })
    else if (tipo === 'v') dati.aggiungi('opzioni', { wpid: id, name: 'site_info', value: esadecimale(a) })
    else throw new Error('Riga inattesa.')
  }
  return { tipo: 'pannello', creato: null, siti: dati.chiudi() }
}

export async function daMainWPLinux(avanzamento, verifica) {
  if (process.platform !== 'linux') throw new Error('Aprire una copia esportata da MainWP Linux.')
  const radice = join(homedir(), '.local/share/mainwp-linux')
  const socket = sotto(radice, 'run', 'mariadb.sock')
  let ripiego = false
  try {
    const info = await percorso(socket, 'isSocket')
    if (info.uid !== process.getuid()) throw new Error('Socket di altro utente.')
    avanzamento?.({ fase: 'pannello' })
    return await pannello(socket)
  } catch (e) { ripiego = e.code !== 'ENOENT' || Boolean(e.path && e.path !== socket) }
  const cartella = sotto(radice, 'snapshot')
  const ultima = (await elenco(cartella, 5000)).filter(v => v.isDirectory() && /^[0-9]{8}-[0-9]{6}-[a-f0-9]{6}$/.test(v.name)).at(-1)
  if (!ultima) throw new Error('Nessuna copia disponibile.')
  const base = sotto(cartella, ultima.name)
  const info = json(await primiByte(sotto(base, 'info.json'), 64 * 1024))
  if (info.id !== ultima.name || !data(info.creato)) throw new Error('Copia non identificabile.')
  return { ...await copia(sotto(base, 'database.sql.gz'), data(info.creato), avanzamento, verifica), ripiego }
}

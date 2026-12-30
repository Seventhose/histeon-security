// Lettura selettiva del formato mariadb-dump di MainWP Linux, come nel lettore di Histeon SEO.
// Qui si conservano anche versioni e data di sincronizzazione. Nessun interprete SQL.
import { createGunzip } from 'node:zlib'
import { createHash } from 'node:crypto'
import { Writable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { leggiFile, MiB } from './lettura.mjs'

const colonne = {
  siti: ['id', 'url', 'plugins', 'themes', 'suspended', 'is_staging'],
  sync: ['wpid', 'dtsSync', 'sync_errors'],
  opzioni: ['wpid', 'name', 'value']
}
const tabella = /^([a-zA-Z0-9_]{0,40}mainwp_wp)(_sync|_options)?$/
const sequenze = Uint8Array.from({ length: 256 }, (_, i) => i)
for (const [k, n] of Object.entries({ n: 10, r: 13, t: 9, 0: 0, b: 8, Z: 26 })) sequenze[k.charCodeAt(0)] = n
function esigi(ok) { if (!ok) throw new Error('Formato della copia MainWP non riconosciuto.') }

// Con apici doppi e barre si compatta una sola copia. Nessuna catena di stringhe per ogni escape.
function testo(s) {
  if (!s.includes('\\') && !s.includes("''")) return s
  const b = Buffer.from(s)
  let j = 0
  for (let i = 0; i < b.length; i++) {
    if (b[i] === 92) b[j++] = sequenze[b[++i]]
    else {
      if (b[i] === 39 && b[i + 1] === 39) i++
      b[j++] = b[i]
    }
  }
  return b.toString('utf8', 0, j)
}

function chiusura(s, i) {
  for (;;) {
    const apice = s.indexOf("'", i)
    esigi(apice >= 0)
    let k = apice
    while (s[k - 1] === '\\') k--
    if ((apice - k) % 2) i = apice + 1
    else if (s[apice + 1] === "'") i = apice + 2
    else return apice
  }
}

// Salta le colonne estranee. Anche virgole e parentesi interne alle stringhe fanno parte del valore.
function riga(s, i, campi, tipo) {
  const dati = Object.create(null)
  for (let k = 0; k < campi.length; k++) {
    const campo = campi[k]
    const occorre = colonne[tipo].includes(campo) && !(campo === 'value' && dati.name && dati.name !== 'site_info')
    let valore = ''
    while (s[i] === ' ') i++
    if (s[i] === "'") {
      const fine = chiusura(s, i + 1)
      if (occorre) valore = testo(s.slice(i + 1, fine))
      i = fine + 1
    } else {
      const inizio = i
      while (i < s.length && s[i] !== ',' && s[i] !== ')') i++
      if (occorre) {
        valore = s.slice(inizio, i).trim()
        if (valore === 'NULL') valore = null
        else if (valore.length % 2 === 0 && /^0x[a-fA-F0-9]+$/.test(valore)) valore = Buffer.from(valore.slice(2), 'hex').toString('utf8')
        else esigi(/^-?[0-9]+$/.test(valore))
      }
    }
    if (occorre) dati[campo] = valore
    while (s[i] === ' ') i++
    esigi(s[i++] === (k === campi.length - 1 ? ')' : ','))
  }
  return { dati, i }
}

function lettore(aggiungi) {
  const schemi = new Map()
  let prefisso, crea, inserisci, righe = 0
  return {
    inCorso: () => Boolean(crea || inserisci),
    leggi(linea) {
      if (crea) {
        if (linea.startsWith(')')) {
          const { tipo, campi } = crea
          esigi(colonne[tipo].every(c => campi.includes(c)) && new Set(campi).size === campi.length)
          crea = null
        } else {
          const campo = /^\s+\x60([A-Za-z0-9_]+)\x60/.exec(linea)
          if (campo) { esigi(crea.campi.length < 256); crea.campi.push(campo[1]) }
        }
        return
      }
      if (!inserisci) {
        if (!linea.startsWith('CREATE TABLE ') && !linea.startsWith('INSERT INTO ')) return
        const m = /^(CREATE TABLE|INSERT INTO) \x60([A-Za-z0-9_]+)\x60([\s\S]*)$/.exec(linea)
        const t = m && tabella.exec(m[2])
        if (!t) return
        prefisso ??= t[1]
        esigi(prefisso === t[1])
        if (m[1] === 'CREATE TABLE') {
          esigi(!schemi.has(m[2]) && m[3].trim() === '(')
          crea = { tipo: t[2] === '_options' ? 'opzioni' : t[2] === '_sync' ? 'sync' : 'siti', campi: [] }
          schemi.set(m[2], crea)
          return
        }
        inserisci = schemi.get(m[2])
        esigi(inserisci && m[3].startsWith(' VALUES'))
        linea = m[3].slice(7)
      }
      let i = 0
      while (i < linea.length) {
        if (linea[i] === ' ' || linea[i] === '\t') { i++; continue }
        esigi(linea[i++] === '(')
        if (++righe > 100000) throw new RangeError('Troppe righe MainWP.')
        const item = riga(linea, i, inserisci.campi, inserisci.tipo)
        aggiungi(inserisci.tipo, item.dati)
        i = item.i
        if (linea[i] === ';') {
          esigi(!linea.slice(i + 1).trim())
          inserisci = null
          return
        }
        esigi(linea[i++] === ',')
      }
    },
    fine() { esigi(!crea && !inserisci && schemi.size === 3) }
  }
}

// Le tabelle estranee si saltano prima della conversione da UTF-8. Il limite vale anche per esse.
function separatore(parser) {
  const inizio = /^(?:CREATE TABLE|INSERT INTO) \x60[a-zA-Z0-9_]{0,40}mainwp_wp(?:_sync|_options)?\x60/
  const parti = []
  let lunghezza = 0, utile = false, incerta = false
  function completa(bytes, da, fine) {
    if (fine > da && bytes[fine - 1] === 13) fine--
    parser.leggi(bytes.toString('utf8', da, fine))
  }
  return {
    leggi(blocco) {
      let i = 0
      while (i < blocco.length) {
        const nl = blocco.indexOf(10, i)
        const fine = nl < 0 ? blocco.length : nl
        if (!lunghezza) {
          utile = parser.inCorso()
          incerta = !utile && (blocco[i] === 67 || blocco[i] === 73)
        }
        lunghezza += fine - i
        if (lunghezza > 8 * MiB) throw new RangeError('Riga troppo grande.')
        // Il prefisso più lungo ammesso è inferiore a 96 byte, anche su più blocchi.
        if (incerta && (nl >= 0 || lunghezza >= 96)) {
          const n = Math.min(96, lunghezza)
          const prefisso = parti.length
            ? Buffer.concat([...parti, blocco.subarray(i, fine)], n).toString('latin1')
            : blocco.toString('latin1', i, i + n)
          utile = inizio.test(prefisso)
          incerta = false
          if (!utile) parti.length = 0
        }
        if (utile || incerta) {
          if (nl < 0 || parti.length) parti.push(blocco.subarray(i, fine))
          if (nl >= 0) {
            if (parti.length) completa(Buffer.concat(parti, lunghezza), 0, lunghezza)
            else completa(blocco, i, fine)
          }
        }
        if (nl < 0) return
        if (parti.length) parti.length = 0
        lunghezza = 0
        i = nl + 1
      }
    },
    fine() {
      if (!parti.length) return
      const riga = Buffer.concat(parti, lunghezza)
      if (utile || inizio.test(riga.toString('latin1', 0, 96))) completa(riga, 0, lunghezza)
    }
  }
}

// Una sola impronta in memoria per la fonte aperta. Si legge tutto il file anche quando data e dimensione coincidono.
async function invariata(file, byte, precedente, avanzamento) {
  if (precedente?.byte !== byte) return false
  const hash = createHash('sha256')
  const buffer = Buffer.allocUnsafe(Math.min(MiB, byte))
  for (let letti = 0; letti < byte;) {
    const { bytesRead } = await file.read(buffer, 0, Math.min(buffer.length, byte - letti), letti)
    esigi(bytesRead > 0)
    hash.update(buffer.subarray(0, bytesRead))
    letti += bytesRead
    avanzamento?.({ fase: 'verifica', letti, totale: byte })
  }
  return hash.digest('hex') === precedente.sha256
}

export async function estraiCopia(nome, aggiungi, avanzamento, verifica) {
  const parser = lettore(aggiungi)
  const righe = separatore(parser)
  return leggiFile(nome, 200 * MiB, async (file, dati) => {
    esigi(dati.size > 0)
    if (verifica?.precedente && await invariata(file, dati.size, verifica.precedente, avanzamento)) {
      return { identica: true, impronta: verifica.precedente }
    }
    const sorgente = file.createReadStream({ highWaterMark: MiB, autoClose: false, start: 0, end: dati.size - 1 })
    // Sulla prima apertura calcoliamo l'impronta sugli stessi blocchi che alimentano la decompressione.
    const hash = verifica && createHash('sha256')
    if (hash) sorgente.on('data', parte => hash.update(parte))
    const zip = createGunzip({ chunkSize: MiB })
    let totale = 0, ultimo = -1
    // Consegnare l'errore originale al flusso prima di chiudere la decompressione.
    const destinazione = new Writable({
      write(parte, _codifica, fine) {
        try {
          totale += parte.length
          if (totale > 768 * MiB) throw new RangeError('Copia espansa troppo grande.')
          righe.leggi(parte)
          const letti = Math.min(zip.bytesWritten, dati.size)
          const percento = Math.floor(100 * letti / dati.size)
          if (percento > ultimo) {
            avanzamento?.({ fase: 'copia', letti, totale: dati.size })
            ultimo = percento
          }
        } catch (e) { fine(e); return }
        fine()
      }
    })
    await pipeline(sorgente, zip, destinazione)
    righe.fine()
    parser.fine()
    esigi(sorgente.bytesRead === dati.size)
    if (hash) return { impronta: { byte: dati.size, sha256: hash.digest('hex') } }
  })
}

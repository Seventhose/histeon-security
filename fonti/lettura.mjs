import { constants, lstatSync, realpathSync, openSync, fstatSync, readSync, closeSync } from 'node:fs'
import { lstat, open, opendir, realpath } from 'node:fs/promises'
import { resolve, relative, isAbsolute, sep } from 'node:path'

export const MiB = 1024 * 1024
export const json = b => JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(b))

export function sotto(base, ...parti) {
  const destinazione = resolve(base, ...parti)
  const rel = relative(base, destinazione)
  if (!rel || isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep)) throw new Error('Percorso esterno.')
  return destinazione
}
const modoLettura = constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0)
function diretto(p) {
  const assoluto = resolve(p)
  if (/(?:^|[\\/])[^\\/]+\.asar(?:[\\/]|$)/i.test(assoluto)) throw new Error('Archivio non ammesso.')
  if (process.platform === 'win32' && (!/^[a-z]:\\/i.test(assoluto) || assoluto.slice(2).includes(':'))) {
    throw new Error('Percorso locale non valido.')
  }
  return assoluto
}
function controllaTipo(dati, tipo) {
  if (dati.isSymbolicLink() || !dati[tipo]() || (tipo === 'isFile' && dati.nlink !== 1)) {
    throw new Error('Percorso non ordinario.')
  }
}
function controllaApertura(prima, dopo, p, reale) {
  if (!dopo.isFile() || dopo.dev !== prima.dev || dopo.ino !== prima.ino ||
      dopo.nlink !== 1 || dopo.size !== prima.size || relative(p, reale) !== '') {
    throw new Error('File cambiato durante la selezione.')
  }
}
function controllaFine(dopo, fine) {
  if (fine.size !== dopo.size || fine.mtimeMs !== dopo.mtimeMs || fine.ctimeMs !== dopo.ctimeMs || fine.nlink !== 1) {
    throw new Error('File modificato durante la lettura.')
  }
}
export async function percorso(p, tipo) {
  const assoluto = diretto(p)
  const dati = await lstat(assoluto)
  controllaTipo(dati, tipo)
  if (relative(assoluto, await realpath(assoluto)) !== '') throw new Error('Percorso indiretto.')
  return dati
}

export async function elenco(dir, massimo) {
  await percorso(dir, 'isDirectory')
  const elementi = []
  for await (const voce of await opendir(dir, { bufferSize: 256 })) {
    if (elementi.length >= massimo) throw new RangeError('Troppi elementi nella cartella.')
    elementi.push(voce)
  }
  return elementi.sort((a, b) => a.name < b.name ? -1 : a.name === b.name ? 0 : 1)
}

export async function leggiFile(p, massimo, visita) {
  const prima = await percorso(p, 'isFile')
  if (prima.size > massimo) throw new RangeError('File troppo grande.')
  const file = await open(p, modoLettura)
  try {
    const dopo = await file.stat()
    controllaApertura(prima, dopo, resolve(p), await realpath(p))
    const risultato = await visita(file, dopo)
    controllaFine(dopo, await file.stat())
    // Anche il percorso scelto deve puntare ancora al file appena letto.
    const attuale = await percorso(p, 'isFile')
    if (attuale.dev !== dopo.dev || attuale.ino !== dopo.ino) throw new Error('File sostituito durante la lettura.')
    controllaFine(dopo, attuale)
    return risultato
  } finally { await file.close() }
}

// Solo in CLI o nel processo di lettura. Una singola apertura alla volta, un buffer per cartella.
export function leggiTesta(p, buffer) {
  const nome = diretto(p)
  const prima = lstatSync(nome)
  controllaTipo(prima, 'isFile')
  if (relative(nome, realpathSync.native(nome)) !== '') throw new Error('Percorso indiretto.')
  const fd = openSync(nome, modoLettura)
  try {
    const dopo = fstatSync(fd)
    controllaApertura(prima, dopo, nome, realpathSync.native(nome))
    const fine = Math.min(dopo.size, buffer.length)
    for (let i = 0; i < fine;) {
      const n = readSync(fd, buffer, i, fine - i, i)
      if (!n) throw new Error('Lettura interrotta.')
      i += n
    }
    controllaFine(dopo, fstatSync(fd))
    return buffer.toString('utf8', 0, fine)
  } finally { closeSync(fd) }
}

export function primiByte(p, n, massimo = n) {
  return leggiFile(p, massimo, async (file, dati) => {
    const buf = Buffer.alloc(Math.min(dati.size, n))
    let i = 0
    while (i < buf.length) {
      const { bytesRead } = await file.read(buf, i, buf.length - i, i)
      if (!bytesRead) throw new Error('Lettura interrotta.')
      i += bytesRead
    }
    return buf
  })
}

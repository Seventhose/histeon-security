// Genera soltanto gli esempi inclusi nella guida. Non sovrascrive una cartella già presente.
import { mkdirSync, writeFileSync } from 'node:fs'
import { esempi } from './pc-esempi.mjs'

try {
  mkdirSync('Esempi', { mode: 0o700 })
  for (const [nome, dati] of esempi) {
    writeFileSync(nome, dati, { flag: 'wx', mode: 0o600 })
    console.log(nome)
  }
} catch (errore) {
  console.error(errore.code === 'EEXIST' ? 'La cartella Esempi esiste già.' : 'Creazione degli esempi non riuscita.')
  process.exitCode = 1
}

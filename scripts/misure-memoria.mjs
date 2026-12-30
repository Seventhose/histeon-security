// Memoria JavaScript trattenuta con il catalogo aperto. Il picco dell'intero processo è misurato a parte.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { creaCopia } from '../test/carico-dati.mjs'
import assert from 'node:assert/strict'

const file = '/scratch/grande.sql.gz'
const [modo, giri] = process.argv.slice(2)
if (modo === 'serie') {
  assert.match(giri, /^[1-9]$/)
  await creaCopia(file)
  const serie = { prima: [], hs: [] }
  let esito
  for (let i = 0; i < Number(giri); i++) {
    for (const rev of i % 2 ? ['hs', 'prima'] : ['prima', 'hs']) {
      const dato = JSON.parse(execFileSync(process.execPath, ['--expose-gc', '--max-old-space-size=384',
        'scripts/misure-memoria.mjs', rev], { timeout: 90000, encoding: 'utf8' }))
      esito ??= dato.esito
      assert.equal(dato.esito, esito)
      delete dato.esito
      serie[rev].push(dato)
    }
  }
  console.log(JSON.stringify(serie, null, 2))
} else {
  assert.ok(['prima', 'hs'].includes(modo))
  const { daFile, descriviSito } = await import('/' + modo + '/fonti/catalogo.mjs')
  const memoria = () => {
    global.gc()
    return Math.round(process.memoryUsage().heapUsed / 1048576 * 100) / 100
  }
  const iniziale_MiB = memoria()
  const catalogo = await daFile(file)
  const siti = catalogo.siti.map(s => descriviSito(s, 1800000000))
  const aperto_MiB = memoria()
  const voci = catalogo.siti.flatMap(s => s.inventario.componenti)
  const uniche = new Set(voci)
  assert.equal(siti.length, 1000)
  assert.equal(voci.length, 100000)
  const oggetti = uniche.size
  for (const v of voci) if (!uniche.delete(v)) assert.ok(Object.isFrozen(v))
  const esito = createHash('sha256').update(JSON.stringify([catalogo, siti])).digest('hex')
  console.log(JSON.stringify({ iniziale_MiB, aperto_MiB, oggetti, esito }))
}

// Due copie MainWP e un inventario fittizi per usare ricerca e confronto in locale.
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { daMainWP } from '../motore/inventario.mjs'
import { esporta } from '../fonti/catalogo.mjs'
import { schema } from '../test/carico-dati.mjs'

const negozio = JSON.parse(readFileSync(new URL('../dati/mainwp-esempio.json', import.meta.url), 'utf8'))
const woo = negozio.plugins.find(p => p.slug.startsWith('woocommerce/'))
const siti = [
  { id: 12, nome: 'negozio', ...negozio },
  { id: 13, nome: 'vetrina', wpversion: '6.4.2', plugins: [{ ...woo, active: 0 }] },
  { id: 14, nome: 'rivista', wpversion: '6.5', plugins: [], errore: true },
  { id: 15, nome: 'prova', wpversion: '6.5', plugins: [{ ...woo, version: '9.8.6' }], prova: true }
]
const json = v => "'" + JSON.stringify(v).replaceAll('\\', '\\\\').replaceAll("'", "''") + "'"
function copia(elenco, tempo) {
  const tabella = (tipo, valori) => schema(tipo) + elenco.map(s => '(' + valori(s).join(',') + ')').join(',\n') + ';\n'
  return gzipSync(tabella('', s => [
    s.id, "'https://" + s.nome + ".invalid'", json(s.plugins), json(s.themes || []), 0, Number(Boolean(s.prova)), "''"
  ]) + tabella('_sync', s => [s.id, tempo + s.id, s.errore ? "'esempio'" : "''"]) +
    tabella('_options', s => [s.id, "'site_info'", json({ wpversion: s.wpversion })]))
}
const precedenti = [
  { ...siti[0], plugins: negozio.plugins.map(p => p === woo ? { ...p, version: '9.8.4' } :
    p.slug.startsWith('contact-form-7/') ? { ...p, active: 1 } : p) },
  { ...siti[1], wpversion: '6.4.3', plugins: [{ ...woo, version: '9.8.6', active: 0 }] },
  { ...siti[2], errore: false },
  { id: 16, nome: 'archivio', wpversion: '6.5', plugins: [] }
]

const prima = daMainWP(precedenti[0])
export const esempi = new Map([
  ['Esempi/catalogo-di-prova.sql.gz', copia(siti, 1700000000)],
  ['Esempi/catalogo-prima.sql.gz', copia(precedenti, 1699900000)],
  ['Esempi/negozio-prima.json', Buffer.from(esporta(prima))]
])

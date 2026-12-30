// Due piccoli ingressi fittizi per usare ricerca e confronto senza un sito né un database.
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
const tabella = (tipo, valori) => schema(tipo) + siti.map(s => '(' + valori(s).join(',') + ')').join(',\n') + ';\n'
const contenuto = tabella('', s => [
  s.id, "'https://" + s.nome + ".invalid'", json(s.plugins), json(s.themes || []), 0, Number(Boolean(s.prova)), "''"
]) + tabella('_sync', s => [s.id, 1700000000 + s.id, s.errore ? "'esempio'" : "''"]) +
  tabella('_options', s => [s.id, "'site_info'", json({ wpversion: s.wpversion })])

const prima = daMainWP(negozio)
prima.componenti.find(c => c.slug === 'woocommerce').versione = '9.8.4'
prima.componenti.find(c => c.slug === 'contact-form-7').attivo = true
export const esempi = new Map([
  ['Esempi/catalogo-di-prova.sql.gz', gzipSync(contenuto)],
  ['Esempi/negozio-prima.json', Buffer.from(esporta(prima))]
])

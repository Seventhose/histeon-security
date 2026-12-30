import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { prepara } from '../desktop/dati.mjs'
import { daEsempio, daRiferimento, descriviSito, esporta } from '../fonti/catalogo.mjs'
import { confrontaInventari, indiceComponenti, inventarioDaIndice, cercaComponenti, rapporto, rapportoCatalogo } from '../motore/strumenti.mjs'

const esempio = daEsempio().siti[0]
const v = (slug, versione = '3.2', attivo = true) => ({ tipo: 'plugin', slug, versione, attivo })
const inv = (componenti, completo = true) => ({ componenti, completo })
const a = inv([v('stabile', '1.2.0'), v('rollback', '2.10'), v('sparito'), v('ignoto', null, null),
  { ...v('edizione'), edizione: 'free', secondo_fattore: false }, v('disattivo', '1.0', null), v('woocommerce', '9.8.5')])
const b = inv([v('stabile', '1.2'), v('rollback', '2.9'), v('nuovo'), v('ignoto', null, false),
  { ...v('edizione'), edizione: 'premium', secondo_fattore: true }, v('disattivo', '1.0', false), v('woocommerce', '10.5')])
const esito = confrontaInventari(a, b)
const differenza = slug => esito.voci.find(v => v.slug === slug)
assert.equal(esito.invariati, 1)
assert.equal(esito.voci.length, 7)
assert.equal(esito.parziali, 2)
assert.equal(differenza('rimosso'), undefined)
assert.equal(differenza('sparito').stato, 'rimosso')
assert.equal(differenza('nuovo').stato, 'aggiunto')
assert.deepEqual(differenza('rollback').cambiamenti, ['versione_inferiore'])
assert.deepEqual(differenza('edizione').cambiamenti, ['edizione', 'secondo_fattore'])
assert.deepEqual(differenza('ignoto').cambiamenti, ['versione_incerta', 'stato_incerto'])
assert.equal(differenza('disattivo').stato, 'incerto')
assert.ok(esito.avvisi.some(a => a.id === 'GHSL-2025-129' && a.prima === 'interessata' && a.dopo === 'esclusa'))
const mancanti = confrontaInventari(inv([], false), b)
assert.ok(mancanti.voci.every(v => v.stato === 'rilevato'))
assert.equal(mancanti.avvisi.length, 0)
const doppio = v('uguale')
const omonimi = confrontaInventari(inv([doppio, doppio]), inv([{ ...doppio, tipo: 'tema' }]))
assert.deepEqual(omonimi.voci.map(v => v.stato), ['incerto', 'aggiunto'])
const nessunCore = confrontaInventari(inv([esempio.inventario.componenti[0]]), inv([]))
assert.equal(nessunCore.voci[0].stato, 'non_rilevato')
assert.throws(() => confrontaInventari(a, inv([v('../percorso')])))
await assert.rejects(daRiferimento('prova.sql.gz'))
assert.equal((await daRiferimento('dati/mainwp-esempio.json')).componenti.length, 6)
console.log('OK Versioni numeriche, stato, requisiti, duplicati, copertura e cambi di esito.')

const siti = [a, b, inv([]), inv([doppio, doppio]), esempio.inventario].map((inventario, i) => ({
  ...esempio, id: i + 10, nome: 'privato.invalid', inventario,
  raw: 'https://privato.invalid/?esempio=riservato', errore: i === 1, sincronizzato: 1700000000
}))
const indice = structuredClone(indiceComponenti(siti))
// Anche lo stesso nome, con stato, edizione o secondo fattore diversi, resta distinguibile.
const combinazioni = []
for (const tipo of ['plugin', 'tema']) for (const attivo of [true, false, null]) {
  for (const versione of [null, '1.2', '1.2.0', '123456.234567.345678.456789']) {
    for (const edizione of [undefined, 'free', 'premium']) for (const secondo of [undefined, true, false]) {
      combinazioni.push({ tipo, slug: 'x'.repeat(100), versione, attivo,
        ...(edizione && { edizione }), ...(secondo !== undefined && { secondo_fattore: secondo }) })
    }
  }
}
const varianti = inv([...combinazioni, ...combinazioni])
const replica = structuredClone(indiceComponenti([{ id: 501, inventario: varianti }]))
assert.deepEqual(inventarioDaIndice(replica, 0), varianti)
assert.equal(cercaComponenti(replica, 'tema inattivo 1.2')[0].numero, 18)
assert.equal(cercaComponenti(replica, 'x'.repeat(100))[0].numero, 432)
assert.deepEqual(cercaComponenti(replica, 'x'.repeat(101)), [])
const contigue = indiceComponenti([{ id: 9, inventario: inv([v('alfa', null), v('beta', '12.3'), v('beta12')]) }])
assert.deepEqual(cercaComponenti(contigue, 'alfabeta'), [])
assert.deepEqual(cercaComponenti(contigue, 'beta12 12.3'), [])
assert.deepEqual(cercaComponenti(contigue, '12')[0].primo, v('beta12'))
assert.deepEqual(cercaComponenti(contigue, 'BETA beta 12.3')[0].primo, v('beta', '12.3'))
assert.deepEqual(cercaComponenti(contigue, 'beta12 12 beta 3.2')[0].primo, v('beta12'))
for (const n of [0, 1, 255, 256, 257, 65535, 65536, 65537, 100000]) {
  const gruppi = []
  for (let j = 0; j < n; j += 1000) {
    const componenti = Array.from({ length: Math.min(1000, n - j) }, (_, k) => v('parte-' + (j + k) + '-fine'))
    gruppi.push({ id: gruppi.length + 1, inventario: inv(componenti) })
  }
  const i = structuredClone(indiceComponenti(gruppi))
  assert.equal(i.codici.length, n)
  assert.deepEqual(cercaComponenti(i, 'mancante'), [])
  if (!n) continue
  const ultimo = gruppi.at(-1), voce = ultimo.inventario.componenti.at(-1)
  assert.deepEqual(inventarioDaIndice(i, gruppi.length - 1), ultimo.inventario)
  assert.deepEqual(cercaComponenti(i, voce.slug), [{ id: ultimo.id, numero: 1, primo: voce }])
  const tutte = cercaComponenti(i, 'plugin attivo')
  assert.equal(tutte.reduce((a, r) => a + r.numero, 0), n)
  tutte[0].primo.slug = 'modifica'
  assert.equal(cercaComponenti(i, 'attivo plugin')[0].primo.slug, 'parte-0-fine')
}
console.log('OK Campi opzionali, confini delle parole e cambi di capacità fino a 100.000 codici distinti.')
for (const [i, s] of siti.entries()) assert.equal(esporta(inventarioDaIndice(indice, i)), esporta(s.inventario))
assert.throws(() => inventarioDaIndice(indice, -1))
assert.throws(() => inventarioDaIndice(indice, '1'))
const cerca = q => cercaComponenti(indice, q).map(v => v.id)
assert.deepEqual(cerca('WOO  9.8.5 ATTIVO'), [10, 14])
assert.deepEqual(cerca('  wordpress 6.4.2 '), [14])
assert.deepEqual(cerca('tema bricks attivo'), [14])
assert.deepEqual(cerca('plugin bricks'), [])
assert.deepEqual(cerca('contact form 7 inattivo'), [14])
assert.deepEqual(cerca('plugin disattivo ignoto'), [10])
assert.deepEqual(cerca('attivo 1.0 disattivo'), [])
assert.deepEqual(cerca('woocommerce 9.8'), [])
assert.deepEqual(cerca(''), [])
assert.deepEqual(cerca('privato'), [])
assert.deepEqual(cerca('.*'), [])
assert.equal(cercaComponenti(indice, 'uguale')[0].numero, 2)
for (const x of [null, {}, 4, 'x'.repeat(161), '1 2 3 4 5 6 7 8 9 10 11 12 13']) assert.throws(() => cercaComponenti(indice, x))
const resoconto = rapporto(siti[1], esito)
assert.match(resoconto, /Versione inferiore/)
assert.match(resoconto, /errore di sincronizzazione/)
assert.match(resoconto, /GHSL-2025-129/)
assert.match(rapporto(siti[1], { ...esito, origine: 'sessione' }), /riferimento in memoria/)
const insieme = rapportoCatalogo(siti.map(s => descriviSito(s)))
assert.match(insieme, /5 siti/)
assert.match(insieme, /Sito 14/)
assert.doesNotMatch([resoconto, insieme, JSON.stringify(indice)].join(' '), /privato|riservato|https?:|invalid|\/home\//)
console.log('OK Ricerca combinata, ricostruzione dell’inventario e riservatezza dei rapporti.')

const grande = Array.from({ length: 1000 }, (_, i) => ({
  id: i + 1, inventario: inv(Array.from({ length: 100 }, (_, j) =>
    v('componente-' + j, (i % 7) + '.2', j % 3 === 0 ? null : i % 2 === 0)))
}))
const dizionario = structuredClone(indiceComponenti(grande))
assert.equal(dizionario.codici.length, 100000)
assert.ok(dizionario.voci.length < 1500)
for (const [i, s] of grande.entries()) assert.deepEqual(inventarioDaIndice(dizionario, i), s.inventario)
for (let i = 0; i < 50; i++) {
  assert.equal(cercaComponenti(dizionario, 'componente-98 attivo').length, 500)
  assert.equal(cercaComponenti(dizionario, 'componente-99 ignoto').length, 1000)
}
console.log('OK 100.000 componenti ricostruiti, 100 ricerche ripetute su 1.000 siti.')

function cli(args, ok = true) {
  const r = spawnSync(process.execPath, ['bin/catalogo.mjs', '--esempio', ...args], { encoding: 'utf8', timeout: 10000 })
  assert.equal(r.status, ok ? 0 : 2)
  assert.doesNotMatch(r.stderr + r.stdout, /riservato|https?:|\/home\//)
  return r.stdout
}
assert.equal(JSON.parse(cli([])).siti, 1)
assert.equal(JSON.parse(cli(['--cerca', 'woo attivo']))[0].id, 1)
assert.deepEqual(JSON.parse(cli(['--inventario', '1'])), esempio.inventario)
assert.equal(JSON.parse(cli(['--confronta', '1', 'dati/mainwp-esempio.json'])).invariati, 6)
assert.match(cli(['--rapporto', '1']), /Corrispondenze attive/)
const pc = rapportoCatalogo(prepara(daEsempio()).siti)
const testo = cli(['--rapporto', 'tutti'])
assert.match(testo, /Sito 1/)
assert.match(testo, /GHSL-2025-129/)
assert.equal(testo.split('\n').slice(2).join('\n'), pc.split('\n').slice(2).join('\n'))
for (const args of [['--inventario', '00'], ['--rapporto', '2'], ['--cerca', ' '],
  ['--confronta', '1', 'riservato.sql.gz'], ['--cerca', 'primo', 'extra']]) assert.equal(cli(args, false), '')
console.log('OK Comandi da terminale, risultati minimi ed errori senza percorsi.')

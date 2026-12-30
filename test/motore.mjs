import { strict as a } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { versione, confronta } from '../motore/versioni.mjs'
import { daMainWP, analizza, normalizza } from '../motore/inventario.mjs'

for (const v of ['1.0rc1', '01.3', '6.0-', '3.2\n', '1.1.1.1.1', null, [], {}, 6, '0.1234567', ' 5.2']) a.equal(versione(v), null)
a.equal(confronta('6.0', '6.0.0'), 0)
a.equal(confronta('6.10', '6.9.4'), 1)
const wp = daMainWP({ plugins: [{ slug: 'bravo.php', active: '1', version: '6.1' }, { slug: '../file.php' }], themes: [] }, true)
a.equal(wp.completo, false)
a.equal(wp.componenti.length, 2)
a.equal(wp.componenti[1].slug, 'bravo')
a.equal(wp.componenti[1].attivo, true)
a.throws(() => daMainWP({ plugins: Array(2000).fill({ slug: 'a.php' }) }))
a.throws(() => normalizza({ completo: true, componenti: [{ tipo: 'tema', slug: '../altro' }] }))
const singolo = { tipo: 'plugin', slug: 'woocommerce', versione: '9.8.5', attivo: null }
const perWoo = componenti => analizza({ completo: true, componenti }).find(v => v.id === 'GHSL-2025-129')
a.equal(perWoo([singolo]).inFascia, true)
a.equal(perWoo([singolo]).stato, 'incerta')
a.equal(perWoo([singolo, singolo]).inFascia, null)
a.equal(perWoo([singolo, singolo]).stato, 'incerta')
a.equal(analizza({ completo: true, componenti: [] }).find(v => v.tipo === 'core').stato, 'incerta')
const righe = JSON.parse(readFileSync('test/casi.json'))
const numeri = [...new Set(righe.map(r => versione(r.voce?.versione)).filter(Boolean))]
const coppie = numeri.flatMap(v => numeri.map(limite => [v, limite]))
const calcolo = coppie.map(([v, limite]) => confronta(v, limite) <= 0 ? '1' : '0').join('')
const php = execFileSync(process.env.HS_PHP_CLI || 'php', ['-n', '-r',
  'require "src/Inventario.php"; foreach(json_decode(stream_get_contents(STDIN)) as [$a,$b]) echo (int)(Histeon\\Inventario::versione($a)<=Histeon\\Inventario::versione($b));'
], { input: JSON.stringify(coppie), encoding: 'utf8' })
a.equal(calcolo, php)
if (process.env.HS_RUST) {
  const rust = execFileSync(process.env.HS_RUST, [], { input: coppie.flat().join(' '), encoding: 'utf8' })
  a.equal(calcolo, rust)
}
console.log(coppie.length + ' confronti numerici coerenti fra JavaScript, PHP' + (process.env.HS_RUST ? ' e Rust' : '') + '.')

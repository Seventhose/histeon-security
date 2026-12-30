// Database artificiali. Nessun dato personale, nessun accesso al pannello.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { createGzip } from 'node:zlib'

const q = s => String.fromCharCode(96) + s + String.fromCharCode(96)
const colonne = {
  '': 'id url plugins themes suspended is_staging note',
  _sync: 'wpid dtsSync sync_errors',
  _options: 'wpid name value'
}
export function schema(s, prefisso = 'm_') {
  const nome = q(prefisso + 'mainwp_wp' + s)
  return 'CREATE TABLE ' + nome + ' (\n' + colonne[s].split(' ').map(c => '  ' + q(c) + ' text').join(',\n') +
    '\n) ENGINE=InnoDB;\nINSERT INTO ' + nome + ' VALUES\n'
}
const sql = x => "'" + JSON.stringify(x).replaceAll('\\', '\\\\').replaceAll("'", "\\'").replaceAll('"', '\\"') + "'"
const plugin = ['woocommerce', 'elementor', 'advanced-custom-fields', 'contact-form-7', 'litespeed-cache', 'wp-file-manager', 'give', 'updraftplus']

export function* righe({ siti = 1000, voci = 100, extra = 0, zavorra = 64, duplicato = false } = {}) {
  const prefisso = 'INSERT INTO ' + q('m_estranea') + " VALUES ('"
  const inutile = prefisso + 'q'.repeat(262144 - prefisso.length - 4) + "');\n"
  for (let i = 0; i < zavorra * 4; i++) yield inutile
  for (const s of ['_options', '', '_sync']) {
    yield schema(s)
    for (let i = 1; i <= siti; i++) {
      const id = duplicato && i === siti ? 1 : i
      if (s === '') {
        const n = voci + (i === siti ? extra : 0)
        const liste = Array.from({ length: Math.max(n - 2, 0) }, (_, k) => ({
          slug: (plugin[k] || 'libreria-' + k) + '/avvio.php',
          version: k === 22 ? 'beta' : k === 0 ? (i % 3 ? '5.4.0' : '9.8.5') : (k + i) % 8 + '.2.1',
          active: k === 13 ? null : (k + i) % 5 === 0 ? 0 : 1
        }))
        const temi = n < 2 ? [] : [{ slug: 'bricks', version: '1.9.6.1', active: 1 }]
        yield '(' + id + ",'https://sito" + String(id).padStart(4, '0') + ".invalid/?q=riservato'," +
          sql(liste) + ',' + sql(temi) + ',' + Number(i % 37 === 0) + ',' + Number(i % 17 === 0) + ",'città (x), l''arte')"
      } else if (s === '_sync') yield '(' + id + ",1700000000,'" + (i % 25 ? '' : 'riservato') + "')"
      else yield '(' + id + ",'estranea','riservato'),(" + id + ",'site_info'," + sql({ wpversion: i % 2 ? '6.4.2' : '6.5.5' }) + ')'
      yield i === siti ? ';\n' : ',\n'
    }
  }
}

export function creaCopia(file, opzioni) {
  return pipeline(righe(opzioni), createGzip({ level: 2 }), createWriteStream(file, { flags: 'wx', mode: 0o600 }))
}

export function creaCartella(dir) {
  for (const d of ['wp-includes', 'wp-content/plugins', 'wp-content/themes']) mkdirSync(join(dir, d), { recursive: true })
  writeFileSync(join(dir, 'wp-includes/version.php'), "<?php\n$wp_version = '6.4.2';")
  for (let i = 0; i < 10000; i++) {
    writeFileSync(join(dir, 'wp-content/plugins/p-' + i + '.php'), i % 10 === 0 ?
      '<?php\n/* Plugin Name: Esempio\nVersion: 1.2.3\n*/' : '<?php exit(88);')
  }
}

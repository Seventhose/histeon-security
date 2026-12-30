// Attese fissate prima del porting. Tutti gli ingressi sono locali e sintetici.
import assert from 'node:assert/strict'
import { readFileSync as leggi, mkdtempSync, mkdirSync, writeFileSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'
const testo = nome => leggi(nome, 'utf8')
const json = nome => JSON.parse(testo(nome))
const esempio = json('dati/mainwp-esempio.json')

async function motore() {
  const { stato, daMainWP, analizza } = await import('../motore/inventario.mjs')
  const avvisi = json('dati/avvisi.json')
  const casi = json('test/casi.json')
  assert.equal(casi.length, 113)
  for (const c of casi) {
    const avviso = avvisi.find(x => x.id === c.rif)
    assert.equal(stato(avviso, c.voce ? [c.voce] : [], true), c.stato, c.rif)
  }
  let confini = 0
  for (const a of avvisi) {
    for (const ramo of a.fascia.rami || []) {
      const parti = ramo.split('.').map(Number)
      assert.ok(parti.at(-1) > 0)
      parti[parti.length - 1]--
      const v = { tipo: a.tipo, slug: a.slug, attivo: true, versione: parti.join('.') }
      assert.equal(stato(a, [v]), 'interessata')
      assert.equal(stato(a, [{ ...v, versione: ramo }]), 'esclusa')
      confini += 2
    }
  }
  assert.equal(confini, 100)
  // Esiti di riferimento calcolati con PHP sui dati inventati di mainwp-esempio.json.
  const php = json('test/attese-esempio.json')
  const inv = daMainWP(esempio, true)
  assert.deepEqual(inv, php.inventario)
  const attese = php.esiti
  const effettivi = analizza(inv)
  assert.equal(effettivi.length, 20)
  for (const [i, atteso] of attese.entries()) {
    for (const [campo, valore] of Object.entries(atteso)) assert.equal(effettivi[i][campo], valore, campo)
  }
  assert.equal(daMainWP({ plugins: [], wpversion: '6.5' }, true).completo, false)
  assert.equal(stato(avvisi[0], []), 'incerta')
  console.log('113 casi, 100 confini, inventario MainWP e 20 schede confrontate con gli esiti di riferimento PHP')
}

async function fonti() {
  const { daCartella, daFile, esporta } = await import('../fonti/catalogo.mjs')
  const root = mkdtempSync(join(tmpdir(), 'hs-fonti-'))
  const wp = join(root, 'sito')
  const crea = (nome, contenuto) => {
    const file = join(wp, nome)
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(file, contenuto)
  }
  crea('wp-includes/version.php', "<?php\n$wp_version = '6.4.2';\nexit(91);")
  crea('wp-content/plugins/woocommerce/woo.php', '<?php exit(92); /*\nPlugin Name: Woo\nVersion: 9.8.5\n*/')
  crea('wp-content/themes/bricks/style.css', '/*\nTheme Name: Bricks\nVersion: 1.9.6.1\n*/')
  crea('wp-config.php', '<?php exit(93);')
  symlinkSync(join(wp, 'wp-content/plugins/woocommerce'), join(wp, 'wp-content/plugins/falso'))
  const inv = (await daCartella(wp)).siti[0].inventario
  assert.deepEqual(inv, { completo: false, componenti: [
    { tipo: 'core', slug: 'wordpress', versione: '6.4.2', attivo: true },
    { tipo: 'plugin', slug: 'woocommerce', versione: '9.8.5', attivo: null },
    { tipo: 'tema', slug: 'bricks', versione: '1.9.6.1', attivo: null }
  ] })
  const esterno = execFileSync(process.env.HS_PHP_CLI || 'php', ['-n', 'connettore/rileva.php', wp])
  assert.deepEqual(JSON.parse(esterno), inv)
  const copia = join(root, 'inventario.json')
  writeFileSync(copia, esporta(inv))
  assert.deepEqual((await daFile(copia)).siti[0].inventario, inv)
  const sql = join(root, 'copia.sql.gz')
  const tabella = (nome, colonne, riga) => 'CREATE TABLE ' + nome + ' (\n' + colonne.map(c => '  ' + c + ' text').join(',\n') + '\n) ENGINE=InnoDB;\nINSERT INTO ' + nome + ' VALUES\n' + riga + ';\n'
  const q = s => String.fromCharCode(96) + s + String.fromCharCode(96)
  const table = (s, nomi, riga) => tabella(q('wp_mainwp_wp' + s), nomi.split(' ').map(q), riga)
  const db = table('', 'id url plugins themes suspended is_staging', "(3,'https://utente.invalid/?dato=riservato','" + JSON.stringify(esempio.plugins) + "','" + JSON.stringify(esempio.themes) + "',0,0)") +
    table('_sync', 'wpid dtsSync sync_errors', "(3,1700000000,'errore riservato')") +
    table('_options', 'wpid name value', "(3,'site_info','" + JSON.stringify({wpversion:'6.4.2'}) + "')")
  writeFileSync(sql, gzipSync(db))
  const sito = (await daFile(sql)).siti[0]
  assert.equal(sito.inventario.componenti.length, 6)
  assert.equal(sito.inventario.componenti[0].versione, '6.4.2')
  assert.equal(sito.sincronizzato, 1700000000)
  assert.equal(sito.errore, true)
  assert.doesNotMatch(JSON.stringify(sito), /riservato/)
  assert.doesNotMatch(esporta(sito.inventario), /utente|riservato/)
  writeFileSync(sql, gzipSync('SELECT 1;'))
  await assert.rejects(daFile(sql))
  console.log('Cartella, connettore, copia MainWP, lettura minima e importazione JSON')
}

function finestra() {
  const html = testo('desktop/index.html')
  for (const segno of ['telaio.css', 'variabili.css', 'xb-telaio', 'data-xb-filo="security"', 'Content-Security-Policy', "connect-src 'none'"]) assert.ok(html.includes(segno), segno)
  const principale = testo('desktop/main.mjs')
  for (const s of ['sandbox: true', 'contextIsolation: true', 'nodeIntegration: false', 'setWindowOpenHandler', 'will-navigate', 'senderFrame']) assert.ok(principale.includes(s), s)
  assert.doesNotMatch(testo('desktop/vista.mjs'), /innerHTML|insertAdjacentHTML|eval\(/)
  assert.ok(testo('assets/telaio/telaio.css').includes('xb-btn'))
  console.log('Cornice Carta e isolamento della finestra')
}

function pacchetti() {
  const codice = testo('scripts/pc-pacchetti.mjs')
  for (const s of ['20155c8b8aa5b1f575f3757bdf21490e0bac2f19a65a26ce9ba99bcf9f2c69bd', '36b44cd0c3d355ee74557bea2353e4539f96e1a09733a52a052bd093134a6142', 'app.asar', 'Histeon Security.exe']) assert.ok(codice.includes(s), s)
  assert.ok(testo('docs/Guida-pc.md').includes('Windows'))
  console.log('Motori fissati e guida presente')
}
const prove = { motore, fonti, finestra, pacchetti }
const selezione = process.argv[2]
assert.ok(Object.hasOwn(prove, selezione))
await prove[selezione]()

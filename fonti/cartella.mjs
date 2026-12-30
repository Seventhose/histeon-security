import { resolve } from 'node:path'
import { versione } from '../motore/versioni.mjs'
import { identificativo, limiteComponenti, slugMainWP } from '../motore/inventario.mjs'
import { elenco, percorso, leggiTesta, sotto } from './lettura.mjs'

// Il contenuto viene letto come testo. Non si carica WordPress e non si apre la configurazione.
const campi = new Map(['Plugin Name', 'Theme Name', 'Version'].map(campo =>
  [campo, new RegExp('^[ \\t/*#@]*(?:<\\?php[ \\t]*)?' + campo + ':[ \\t]*(.*)$', 'im')]))
function intestazione(testo, campo) {
  const valore = campi.get(campo).exec(testo)?.[1]
  return valore?.replace(/(?:\*\/|\?>).*$/, '').trim()
}

export async function cartella(radice, avanzamento) {
  const base = resolve(radice)
  await percorso(base, 'isDirectory')
  const buffer = Buffer.alloc(8192)
  const testa = file => leggiTesta(file, buffer).replace(/\r/g, '\n')
  const core = testa(sotto(base, 'wp-includes', 'version.php'))
  const numero = /^[ \t]*\$wp_version\s*=\s*['"]([^'"\s]+)['"]\s*;/m.exec(core)?.[1]
  if (!numero) throw new Error('Versione di WordPress non rilevata.')
  const componenti = [{ tipo: 'core', slug: 'wordpress', versione: versione(numero), attivo: true }]
  let saltati = 0
  let letti = 0
  function esamina(tipo, file, slug) {
    if (++letti > 10000) throw new RangeError('Troppe intestazioni.')
    if (letti === 1 || letti % 100 === 0) avanzamento?.({ fase: 'file', letti })
    if (!slug) { saltati++; return }
    let testo
    try { testo = testa(file) } catch { saltati++; return }
    if (!intestazione(testo, tipo === 'plugin' ? 'Plugin Name' : 'Theme Name')) {
      if (tipo === 'tema') saltati++
      return
    }
    if (componenti.length >= limiteComponenti) throw new RangeError('Troppi componenti.')
    componenti.push({ tipo, slug, versione: versione(intestazione(testo, 'Version')), attivo: null })
  }
  async function voci(dir) {
    try { return await elenco(dir, 10000) } catch (e) {
      if (e instanceof RangeError) throw e
      saltati++
      return []
    }
  }
  const plugin = sotto(base, 'wp-content', 'plugins')
  const php = nome => nome.endsWith('.php') && nome.toLowerCase() !== 'wp-config.php'
  for (const voce of await voci(plugin)) {
    if (voce.name.startsWith('.')) continue
    const p = sotto(plugin, voce.name)
    if (voce.isSymbolicLink()) { saltati++; continue }
    if (voce.isFile() && php(voce.name)) esamina('plugin', p, slugMainWP(voce.name, 'plugin'))
    if (!voce.isDirectory()) continue
    for (const f of await voci(p)) {
      if (f.isSymbolicLink()) { saltati++; continue }
      if (!f.isFile() || f.name.startsWith('.') || !php(f.name)) continue
      esamina('plugin', sotto(p, f.name), slugMainWP(voce.name + '/' + f.name, 'plugin'))
    }
  }
  const temi = sotto(base, 'wp-content', 'themes')
  for (const voce of await voci(temi)) {
    if (voce.name.startsWith('.')) continue
    if (voce.isSymbolicLink()) { saltati++; continue }
    if (!voce.isDirectory()) continue
    esamina('tema', sotto(temi, voce.name, 'style.css'), identificativo(voce.name) ? voce.name : null)
  }
  avanzamento?.({ fase: 'file', letti })
  return { inventario: { completo: false, componenti }, saltati }
}

#!/usr/bin/env node
import { daMainWPLinux, daCartella, daFile, daEsempio, daRiferimento, riepiloghi, esporta, sintesi } from '../fonti/catalogo.mjs'
import { confrontaInventari, indiceComponenti, cercaComponenti, rapporto, rapportoCatalogo } from '../motore/strumenti.mjs'
import { confrontaCataloghi, rapportoVariazioni } from '../motore/cataloghi.mjs'
import { perConfronto } from '../desktop/dati.mjs'

const aiuto = 'Uso: node bin/catalogo.mjs (--mainwp | --cartella PERCORSO | --file INVENTARIO.json | --file COPIA.sql.gz | --esempio)' +
  ' [--inventario ID | --cerca "COMPONENTE VERSIONE STATO" | --confronta ID RIFERIMENTO.json | --rapporto ID|tutti' +
  ' | --variazioni PRIMA.sql.gz | --rapporto-variazioni PRIMA.sql.gz]'
const scrivi = dati => process.stdout.write(typeof dati === 'string' ? dati : JSON.stringify(dati, null, 2) + '\n')
try {
  const [azione, ...argomenti] = process.argv.slice(2)
  const comandi = new Map([
    ['--mainwp', daMainWPLinux], ['--esempio', daEsempio],
    ['--cartella', daCartella], ['--file', daFile]
  ])
  const conNome = ['--cartella', '--file'].includes(azione)
  const nome = conNome ? argomenti.shift() : undefined
  if (!comandi.has(azione) || (conNome && !nome)) throw new TypeError()
  const [opzione, valore, riferimento] = argomenti
  const tutti = opzione === '--rapporto' && valore === 'tutti'
  const variazioni = ['--variazioni', '--rapporto-variazioni'].includes(opzione)
  if (variazioni) {
    if (argomenti.length !== 2 || !/\.sql\.gz$/i.test(valore) ||
        !(azione === '--mainwp' || (azione === '--file' && /\.sql\.gz$/i.test(nome)))) throw new TypeError()
  } else if (argomenti.length) {
    if (!['--inventario', '--cerca', '--confronta', '--rapporto'].includes(opzione) ||
        argomenti.length !== (opzione === '--confronta' ? 3 : 2) ||
        (opzione === '--cerca' ? !valore.trim() || valore.length > 160 : !tutti && !/^[1-9][0-9]{0,14}$/.test(valore))) {
      throw new TypeError()
    }
  }
  const leggi = comandi.get(azione)
  const catalogo = variazioni ? perConfronto(await leggi(nome)) : await leggi(nome)
  if (variazioni) {
    const esito = confrontaCataloghi(perConfronto(await daFile(valore)), catalogo)
    scrivi(opzione === '--variazioni' ? esito : rapportoVariazioni(esito))
  } else if (!opzione) scrivi(sintesi(catalogo))
  else if (tutti) scrivi(rapportoCatalogo(riepiloghi(catalogo)))
  else if (opzione === '--cerca') {
    const indice = indiceComponenti(catalogo.siti, { condivisi: catalogo.siti.length > 1 })
    scrivi(cercaComponenti(indice, valore))
  }
  else {
    const sito = catalogo.siti.find(s => s.id === Number(valore))
    if (!sito) throw new RangeError()
    if (opzione === '--inventario') scrivi(esporta(sito.inventario))
    else if (opzione === '--rapporto') scrivi(rapporto(sito))
    else scrivi(confrontaInventari(await daRiferimento(riferimento), sito.inventario))
  }
} catch {
  console.error('Lettura interrotta. Verificare fonte, struttura, limiti e identificativo del sito.\n' + aiuto)
  process.exitCode = 2
}

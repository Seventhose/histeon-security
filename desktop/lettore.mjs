// Processo breve. I soli ingressi sono scelte di un dialogo nativo o il catalogo locale.
import { daCartella, daFile, daMainWPLinux, daRiferimento } from '../fonti/catalogo.mjs'
import { prepara, perConfronto, categoria } from './dati.mjs'
import { confrontaCataloghi } from '../motore/cataloghi.mjs'

const porta = process.parentPort
let istante = -Infinity, fase
function avanza(stato) {
  const ora = performance.now()
  if (fase === stato.fase && ora - istante < 70 && stato.letti !== stato.totale) return
  fase = stato.fase
  istante = ora
  porta.postMessage({ avanzamento: stato })
}

porta.once('message', async ({ data }) => {
  try {
    const { tipo, percorso } = data
    if (tipo === 'riferimento') {
      porta.postMessage({ valore: await daRiferimento(percorso) })
      return
    }
    if (tipo === 'cataloghi') {
      if (percorso !== undefined && !/\.sql\.gz$/i.test(percorso)) throw new TypeError()
      const prima = percorso === undefined ? data.attuale : perConfronto(await daFile(percorso, avanza))
      const esito = confrontaCataloghi(prima, data.attuale, avanza)
      porta.postMessage({ valore: { esito, prima: percorso === undefined ? undefined : prima } })
      return
    }
    const verifica = { precedente: data.precedente }
    const fonti = {
      mainwp: () => daMainWPLinux(avanza, verifica),
      cartella: () => daCartella(percorso, avanza),
      file: () => daFile(percorso, avanza, verifica)
    }
    if (!Object.hasOwn(fonti, tipo)) throw new TypeError()
    const c = await fonti[tipo]()
    if (c.identica) {
      porta.postMessage({ valore: { identica: true, creato: c.creato, ripiego: Boolean(c.ripiego) } })
      return
    }
    avanza({ fase: 'riepiloghi', letti: c.siti.length })
    const dati = prepara(c)
    // Chiediamo il secondo indice solo se la copia è cambiata e la lettura è riuscita.
    if (data.confronta) {
      const riferimento = new Promise(ok => porta.once('message', e => ok(e.data)))
      porta.postMessage({ richiesta: 'riferimento' })
      dati.esito = confrontaCataloghi(await riferimento, dati, avanza)
    }
    porta.postMessage({ valore: { ...dati, impronta: verifica.impronta } })
  } catch (e) { porta.postMessage({ errore: categoria(e) }) }
})

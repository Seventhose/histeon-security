// Processo breve. I soli ingressi sono scelte di un dialogo nativo o il catalogo locale.
import { daCartella, daFile, daMainWPLinux, daRiferimento } from '../fonti/catalogo.mjs'
import { prepara, categoria } from './dati.mjs'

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
    const fonti = {
      mainwp: () => daMainWPLinux(avanza),
      cartella: () => daCartella(percorso, avanza),
      file: () => daFile(percorso, avanza)
    }
    if (!Object.hasOwn(fonti, tipo)) throw new TypeError()
    const c = await fonti[tipo]()
    avanza({ fase: 'riepiloghi', letti: c.siti.length })
    porta.postMessage({ valore: prepara(c) })
  } catch (e) { porta.postMessage({ errore: categoria(e) }) }
})

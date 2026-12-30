import { riepiloghi } from '../fonti/catalogo.mjs'
import { indiceComponenti } from '../motore/strumenti.mjs'

// Invia solo i riepiloghi e l'indice dei campi normalizzati. Nessuna riga SQL.
export function prepara(catalogo) {
  return {
    tipo: catalogo.tipo, creato: catalogo.creato, ripiego: Boolean(catalogo.ripiego),
    siti: riepiloghi(catalogo),
    indice: indiceComponenti(catalogo.siti)
  }
}

// Le eccezioni native possono contenere dati dei siti, percorsi o frammenti di file.
export function categoria(e) {
  if (e instanceof RangeError) return 'limite'
  if (e?.code === 'HS_DUPLICATO') return 'duplicato'
  if (e?.code === 'ENOENT') return 'mancante'
  if (e?.code === 'EEXIST') return 'esistente'
  if (['EACCES', 'EPERM', 'EROFS'].includes(e?.code)) return 'permessi'
  if (['Z_BUF_ERROR', 'Z_DATA_ERROR', 'Z_NEED_DICT'].includes(e?.code)) return 'archivio'
  if (e instanceof SyntaxError || e instanceof TypeError) return 'formato'
  return 'lettura'
}

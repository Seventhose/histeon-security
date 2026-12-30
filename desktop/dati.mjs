import { epoca, riepiloghi } from '../fonti/catalogo.mjs'
import { origineSito } from '../fonti/mainwp.mjs'
import { indiceComponenti } from '../motore/strumenti.mjs'

// L'indice e le chiavi per abbinare i siti rimangono nei processi locali, fuori dalla vista.
export function prepara(catalogo) {
  return {
    tipo: catalogo.tipo, creato: catalogo.creato, ripiego: Boolean(catalogo.ripiego),
    origini: catalogo.siti.map(origineSito),
    siti: riepiloghi(catalogo),
    indice: indiceComponenti(catalogo.siti, { condivisi: catalogo.siti.length > 1 })
  }
}

// Da un catalogo grezzo o da un indice già pronto. Saltiamo i riepiloghi per sito non usati nel confronto.
export function perConfronto({ tipo, siti, origini, indice }) {
  if (!['copia', 'pannello'].includes(tipo)) throw new TypeError()
  const ora = Date.now() / 1000
  return { tipo, origini: origini ?? siti.map(origineSito), indice: indice ?? indiceComponenti(siti, { condivisi: siti.length > 1 }),
    siti: siti.map(({ id, sincronizzato, errore, listeMancanti, saltati, prova, sospeso }) =>
      ({ id, sincronizzato, epoca: epoca(sincronizzato, ora), errore, listeMancanti, saltati, prova, sospeso })) }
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

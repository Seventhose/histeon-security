// I dati degli inventari restano in memoria. L'indice non contiene nomi dei siti o percorsi.
import { analizza, normalizza } from './inventario.mjs'
import { confronta } from './versioni.mjs'
import { criteri } from './ricerca.mjs'

const chiave = v => v.tipo + '/' + v.slug
const stato = v => v === null ? 'stato ignoto' : v ? 'attivo' : 'inattivo'
const tipi = { core: 'WordPress', plugin: 'Plugin', tema: 'Tema' }
const riassumi = v => v ? (v.versione || 'versione ignota') + ', ' + stato(v.attivo) +
  (v.edizione ? ', ' + v.edizione : '') +
  (typeof v.secondo_fattore === 'boolean' ? ', secondo fattore ' + (v.secondo_fattore ? 'attivo' : 'inattivo') : '') : 'non rilevato'

// Ogni combinazione conserva una sola copia di slug e versione. I valori sono già normalizzati.
// Il byte alto di ogni voce contiene la lunghezza dello slug (1–100). Nel byte basso ci sono
// quattro campi di due bit ciascuno, in ordine di peso crescente.
const categorie = ['core', 'plugin', 'tema']
const attivazioni = ['ignoto', 'attivo', 'inattivo']
const edizioni = [null, 'free', 'premium']
const valori = [null, true, false]
function attributi(v) {
  const stato = v.attivo === null ? 0 : v.attivo ? 1 : 2
  const edizione = v.edizione === 'free' ? 1 : v.edizione === 'premium' ? 2 : 0
  const fattore = v.secondo_fattore === true ? 1 : v.secondo_fattore === false ? 2 : 0
  return (v.slug.length << 8) | (fattore << 6) | (edizione << 4) | (stato << 2) | categorie.indexOf(v.tipo)
}

export function indiceComponenti(siti, { condivisi = false } = {}) {
  const totale = siti.reduce((n, s) => n + s.inventario.componenti.length, 0)
  const codici = new Uint32Array(totale), voci = new Uint32Array(totale + 1)
  const campi = new Uint16Array(totale)
  const prodotti = new Map(), parti = [], elenco = []
  // Solo MainWP riusa le stesse voci immutabili. Gli altri ingressi saltano questo controllo.
  const usati = condivisi ? new WeakMap() : null
  let fine = 0, distinti = 0
  function registra(v) {
    const { slug } = v
    const versione = v.versione || ''
    const valore = attributi(v)
    let noto = prodotti.get(slug)
    // Molti identificativi compaiono una volta sola. Creiamo la mappa alla seconda variante.
    if (typeof noto === 'number') {
      if (campi[noto] === valore && parti[noto * 2 + 1] === versione) return noto
      const prima = String.fromCharCode(campi[noto]) + parti[noto * 2 + 1]
      noto = new Map([[prima, noto]])
      prodotti.set(slug, noto)
    }
    if (noto) {
      const k = String.fromCharCode(valore) + versione
      const precedente = noto.get(k)
      if (precedente !== undefined) return precedente
      noto.set(k, distinti)
    } else prodotti.set(slug, distinti)
    parti.push(slug, versione)
    campi[distinti] = valore
    voci[distinti + 1] = voci[distinti] + slug.length + versione.length
    return distinti++
  }
  for (const { id, inventario } of siti) {
    if (!usati) {
      for (const v of inventario.componenti) codici[fine++] = registra(v)
    } else for (const v of inventario.componenti) {
      let n = usati.get(v)
      if (n === undefined) {
        n = registra(v)
        if (Object.isFrozen(v)) usati.set(v, n)
      }
      codici[fine++] = n
    }
    elenco.push({ id, fine, completo: inventario.completo })
  }
  // Solo i byte effettivamente occupati attraversano il confine tra il lettore e la finestra.
  return {
    voci: distinti === totale ? voci : voci.slice(0, distinti + 1),
    campi: distinti === totale ? campi : campi.slice(0, distinti),
    dati: parti.join(''), elenco,
    codici: distinti <= 256 ? new Uint8Array(codici) : distinti <= 65536 ? new Uint16Array(codici) : codici
  }
}

function decodifica({ voci, campi, dati }, i) {
  const c = campi[i], da = voci[i], a = da + (c >>> 8)
  const voce = { tipo: categorie[c & 3], slug: dati.slice(da, a), versione: dati.slice(a, voci[i + 1]) || null,
    attivo: valori[(c >>> 2) & 3] }
  const edizione = edizioni[(c >>> 4) & 3], fattore = valori[(c >>> 6) & 3]
  if (edizione) voce.edizione = edizione
  if (fattore !== null) voce.secondo_fattore = fattore
  return voce
}

// La finestra ricostruisce solo i dati del sito richiesto, anche per il salvataggio JSON.
function leggiIndice(indice, posizione) {
  const { elenco, codici } = indice
  if (!Number.isSafeInteger(posizione) || posizione < 0 || posizione >= elenco.length) throw new RangeError()
  const { completo, fine } = elenco[posizione]
  const componenti = []
  for (let i = elenco[posizione - 1]?.fine ?? 0; i < fine; i++) componenti.push(decodifica(indice, codici[i]))
  return { completo, componenti }
}

export function inventarioDaIndice(indice, posizione) {
  return normalizza(leggiIndice(indice, posizione))
}

// Gli indici appartengono a due letture distinte. Codici uguali possono indicare componenti diversi.
// Saltiamo il dettaglio solo per sequenze identiche, con un solo componente per tipo e slug.
export function confrontoTraIndici(a, b) {
  const coppie = new Map()
  function identici(i, j) {
    const da = a.elenco[i - 1]?.fine ?? 0, daB = b.elenco[j - 1]?.fine ?? 0
    const n = a.elenco[i].fine - da
    if (n !== b.elenco[j].fine - daB || a.elenco[i].completo !== b.elenco[j].completo) return null
    const visti = new Set()
    let parziali = 0
    for (let k = 0; k < n; k++) {
      const x = a.codici[da + k], y = b.codici[daB + k]
      let nota = coppie.get(x)
      if (nota?.y !== y) {
        if (a.campi[x] !== b.campi[y] ||
            a.dati.slice(a.voci[x], a.voci[x + 1]) !== b.dati.slice(b.voci[y], b.voci[y + 1])) return null
        const v = decodifica(a, x)
        nota = { y, chiave: chiave(v), parziale: !v.versione || v.attivo === null }
        if (coppie.size < 4096) coppie.set(x, nota)
      }
      if (visti.has(nota.chiave)) return null
      visti.add(nota.chiave)
      if (nota.parziale) parziali++
    }
    return { voci: [], avvisi: [], parziali }
  }
  return (i, j) => identici(i, j) ?? confrontaInventari(leggiIndice(a, i), leggiIndice(b, j))
}

export function cercaComponenti(indice, testo) {
  const filtro = criteri(testo)
  if (!filtro || filtro.impossibile) return []
  const { voci, campi, codici, elenco, dati } = indice
  const { tipo, stato, numero, termini } = filtro
  const maschera = (tipo ? 3 : 0) | (stato ? 12 : 0)
  const atteso = (tipo ? categorie.indexOf(tipo) : 0) | (stato ? attivazioni.indexOf(stato) << 2 : 0)
  const esiti = [], corrisponde = new Uint8Array(campi.length)
  const ultima = numero?.charCodeAt(numero.length - 1), penultima = numero?.charCodeAt(numero.length - 2)
  const da = numero ? 0 : 1
  let trovate = 0
  for (let i = 0; i < campi.length; i++) {
    let posizione
    if (!numero && termini.length) {
      // Cerca il termine più lungo in un'unica stringa. Non accettare risultati che
      // attraversino la fine dello slug o si trovino nel campo della versione.
      posizione = dati.indexOf(termini[0], voci[i])
      if (posizione < 0) break
      while (posizione >= voci[i + 1]) i++
    }
    const c = campi[i]
    if ((c & maschera) !== atteso) continue
    const fine = voci[i] + (c >>> 8)
    if (numero) {
      // Scarta le versioni con finale diverso prima di confrontare tutto il prefisso comune.
      const a = voci[i + 1]
      if (a - fine !== numero.length || dati.charCodeAt(a - 1) !== ultima ||
          dati.charCodeAt(a - 2) !== penultima || !dati.startsWith(numero, fine)) continue
    } else if (termini.length && posizione + termini[0].length > fine) continue
    if (termini.length > da) {
      const slug = dati.slice(voci[i], fine)
      let k = da
      while (k < termini.length && slug.includes(termini[k])) k++
      if (k < termini.length) continue
    }
    corrisponde[i] = 1
    trovate++
  }
  if (!trovate) return esiti
  let posizione = 0
  for (const { id, fine } of elenco) {
    let primo, numero = 0
    for (; posizione < fine; posizione++) {
      const codice = codici[posizione]
      if (!corrisponde[codice]) continue
      if (!primo) primo = decodifica(indice, codice)
      numero++
    }
    if (primo) esiti.push({ id, numero, primo })
  }
  return esiti
}

function gruppi(inv) {
  const indice = new Map()
  for (const v of inv.componenti) {
    const k = chiave(v)
    if (!indice.has(k)) indice.set(k, [])
    indice.get(k).push(v)
  }
  return indice
}

const variazioni = {
  versione_superiore: 'Versione superiore', versione_inferiore: 'Versione inferiore',
  attivato: 'Attivato', disattivato: 'Disattivato', edizione: 'Edizione diversa',
  secondo_fattore: 'Secondo fattore cambiato', stato_incerto: 'Attivazione da verificare',
  versione_incerta: 'Versione da verificare', requisiti: 'Informazioni parziali', duplicato: 'Identificativo ripetuto'
}
const stati = {
  aggiunto: 'Aggiunto', rimosso: 'Rimosso', rilevato: 'Ora rilevato', non_rilevato: 'Non rilevato ora',
  incerto: 'Da verificare', modificato: 'Modificato'
}
const incerti = new Set(['versione_incerta', 'stato_incerto', 'requisiti', 'duplicato'])
function differenze(a, b) {
  const esiti = []
  if (!a.versione || !b.versione) esiti.push('versione_incerta')
  else {
    const segno = confronta(b.versione, a.versione)
    if (segno) esiti.push(segno > 0 ? 'versione_superiore' : 'versione_inferiore')
  }
  if (a.attivo !== b.attivo) {
    esiti.push(a.attivo === null || b.attivo === null ? 'stato_incerto' : b.attivo ? 'attivato' : 'disattivato')
  }
  for (const campo of ['edizione', 'secondo_fattore']) {
    if (a[campo] !== b[campo]) esiti.push(a[campo] == null || b[campo] == null ? 'requisiti' : campo)
  }
  return [...new Set(esiti)]
}

export function confrontaInventari(prima, dopo) {
  const a = normalizza(prima), b = normalizza(dopo)
  const origine = gruppi(a), oggi = gruppi(b)
  const voci = []
  let invariati = 0, parziali = 0
  for (const k of new Set([...origine.keys(), ...oggi.keys()])) {
    const vecchie = origine.get(k) || [], nuove = oggi.get(k) || []
    const { tipo, slug } = nuove[0] || vecchie[0]
    const x = vecchie.length === 1 ? vecchie[0] : null
    const y = nuove.length === 1 ? nuove[0] : null
    let stato, cambiamenti = []
    if (vecchie.length > 1 || nuove.length > 1) {
      stato = 'incerto'
      cambiamenti = ['duplicato']
    } else if (!x) stato = a.completo && tipo !== 'core' ? 'aggiunto' : 'rilevato'
    else if (!y) stato = b.completo && tipo !== 'core' ? 'rimosso' : 'non_rilevato'
    else {
      cambiamenti = differenze(x, y)
      if (!x.versione || !y.versione || x.attivo === null || y.attivo === null) parziali++
      if (!cambiamenti.length) { invariati++; continue }
      stato = cambiamenti.every(k => incerti.has(k)) ? 'incerto' : 'modificato'
    }
    voci.push({
      tipo, slug, stato, cambiamenti, etichetta: stati[stato],
      dettagli: cambiamenti.map(c => variazioni[c]),
      prima: vecchie.length > 1 ? vecchie.length + ' voci' : riassumi(x),
      dopo: nuove.length > 1 ? nuove.length + ' voci' : riassumi(y)
    })
  }
  const precedenti = new Map(analizza(a).map(v => [v.id, v]))
  const avvisi = []
  for (const v of analizza(b)) {
    const x = precedenti.get(v.id)
    if (x.stato === v.stato || !x.occorrenze || !v.occorrenze) continue
    avvisi.push({ id: v.id, slug: v.slug, prima: x.stato, dopo: v.stato })
  }
  return { voci, invariati, parziali, avvisi, primaCompleto: a.completo, dopoCompleto: b.completo,
    primaTotale: a.componenti.length, dopoTotale: b.componenti.length }
}

const avvertenza = 'Controllo locale su 20 avvisi storici. Nessuna modifica applicata. Verificare le fonti attuali prima di intervenire.'
const intro = () => ['Histeon Security', 'Rapporto del ' + new Date().toISOString(), avvertenza, '']
const quanti = (n, uno, molti) => Number(n) + ' ' + (n === 1 ? uno : molti)
const componenti = n => quanti(n, 'componente', 'componenti')
const copertura = completo => completo ? 'dichiarato completo' : 'parziale'
function dataSync(s) {
  return Number.isSafeInteger(s.sincronizzato) && s.sincronizzato > 0 && s.sincronizzato < 1e10 ?
    new Date(s.sincronizzato * 1000).toISOString() : 'non disponibile'
}
function note(s) {
  const v = []
  if (s.errore) v.push('errore di sincronizzazione')
  if (s.listeMancanti) v.push('liste mancanti')
  if (s.saltati) v.push(quanti(s.saltati, 'voce saltata', 'voci saltate'))
  if (s.prova) v.push('ambiente di prova')
  if (s.sospeso) v.push('sito sospeso')
  return v
}

export function rapporto(sito, confronto) {
  const inv = normalizza(sito.inventario)
  const schede = analizza(inv)
  const righe = [...intro(), 'Inventario ' + copertura(inv.completo) + ' · ' + componenti(inv.componenti.length),
    'Ultima sincronizzazione nota · ' + dataSync(sito),
    'Versione ignota · ' + inv.componenti.filter(v => !v.versione).length +
      '   Attivazione ignota · ' + inv.componenti.filter(v => v.attivo === null).length]
  if (note(sito).length) righe.push('Attenzione · ' + note(sito).join(', '))
  for (const [k, nome] of [['interessata', 'Corrispondenze attive'], ['incerta', 'Da verificare'],
    ['inattiva', 'Inattivi'], ['condizionale', 'Condizionati'], ['esclusa', 'Fuori intervallo']]) {
    const gruppo = schede.filter(a => a.occorrenze && a.stato === k)
    righe.push('', nome + ' · ' + gruppo.length)
    for (const a of gruppo) righe.push('- ' + a.slug + ' · ' + (a.versione || 'versione da verificare') + ' · ' + a.id + ' · ' + a.passo)
  }
  righe.push('', 'Avvisi su componenti non osservati · ' + schede.filter(a => !a.occorrenze).length,
    'Un elenco parziale non dimostra l’assenza di un componente.')
  if (confronto) {
    righe.push('', confronto.origine === 'catalogo' ? 'Confronto con il riferimento MainWP abbinato per ID e origine.' :
      confronto.origine === 'sessione' ? 'Confronto con il riferimento in memoria della stessa sessione.' :
      'Confronto con il JSON scelto · verificare che appartenga allo stesso sito.',
      'Riferimento ' + copertura(confronto.primaCompleto) + ' · attuale ' + copertura(confronto.dopoCompleto),
      'Dati coincidenti · ' + confronto.invariati + '   Differenze o dubbi · ' + confronto.voci.length,
      'Componenti in comune con dati incompleti · ' + confronto.parziali)
    for (const v of confronto.voci) righe.push('- ' + tipi[v.tipo] + ' ' + v.slug + ' · ' +
      [v.etichetta, ...v.dettagli].join(', ') + ' · ' + v.prima + ' → ' + v.dopo)
    for (const v of confronto.avvisi) righe.push('- ' + v.id + ' · ' + v.slug + ' · ' + v.prima + ' → ' + v.dopo)
  }
  return righe.join('\n') + '\n'
}

export function rapportoCatalogo(siti, avviso = null) {
  const nomi = { interessata: 'corrispondenza', incerta: 'da verificare', inattiva: 'inattivo', condizionale: 'condizionato' }
  const campione = analizza({ completo: false, componenti: [] })
  const scheda = avviso && campione.find(a => a.id === avviso)
  if (avviso && !scheda) throw new TypeError('Avviso sconosciuto.')
  const perNumero = [...siti].sort((a, b) => b.interessate - a.interessate || b.incerte - a.incerte || a.id - b.id)
  const somma = k => siti.reduce((n, s) => n + Number(s[k]), 0)
  const righe = intro()
  if (scheda) {
    righe.push('Selezione per ' + scheda.id + ' · ' + scheda.slug,
      'Sono inclusi i componenti osservati con una verifica aperta. I conteggi generali comprendono gli altri avvisi.', '')
  }
  righe.push(quanti(siti.length, 'sito', 'siti') + ' · ' + componenti(somma('componenti')) + ' · ' +
    quanti(somma('interessate'), 'corrispondenza attiva', 'corrispondenze attive') + ' · ' + somma('incerte') + ' da verificare',
    'Errori di sincronizzazione · ' + somma('errore') + '   Versioni ignote · ' + somma('nonLette') +
    '   Attivazioni ignote · ' + somma('senzaStato'), '',
    'Ordine per numero di corrispondenze. Gli ID sono locali al catalogo.',
    'Un elenco parziale non dimostra l’assenza di un componente.')
  for (const s of perNumero) {
    righe.push('', 'Sito ' + Number(s.id) + ' · ' + componenti(s.componenti) + ' · inventario ' + copertura(s.completo),
      quanti(s.interessate, 'corrispondenza', 'corrispondenze') + ' · ' + Number(s.incerte) + ' da verificare · ' +
      quanti(s.inattive, 'inattiva o condizionata', 'inattive o condizionate'),
      'Ultima sincronizzazione nota · ' + dataSync(s))
    if (note(s).length) righe.push('Attenzione · ' + note(s).join(', '))
    for (const a of scheda ? [scheda] : campione) {
      const esito = s.aperti?.[a.id]
      if (Object.hasOwn(nomi, esito)) righe.push('- ' + a.slug + ' · ' + a.id + ' · ' + nomi[esito])
    }
  }
  return righe.join('\n') + '\n'
}

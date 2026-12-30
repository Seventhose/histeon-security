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

// La stessa combinazione di prodotto, versione e stato si cerca una volta per tutto il catalogo.
// I campi normalizzati non contengono spazi. L'ordine di ciascun inventario rimane invariato.
export function indiceComponenti(siti) {
  const indice = new Map(), elenco = []
  const codici = new Uint32Array(siti.reduce((n, s) => n + s.inventario.componenti.length, 0))
  let fine = 0
  for (const { id, inventario } of siti) {
    for (const v of inventario.componenti) {
      const voce = v.tipo + ' ' + v.slug + ' ' + (v.versione || '-') + ' ' +
        (v.attivo === null ? 'ignoto' : v.attivo ? 'attivo' : 'inattivo') + ' ' + (v.edizione || '-') + ' ' +
        (typeof v.secondo_fattore === 'boolean' ? Number(v.secondo_fattore) : '-')
      let codice = indice.get(voce)
      if (codice === undefined) { codice = indice.size; indice.set(voce, codice) }
      codici[fine++] = codice
    }
    elenco.push({ id, fine, completo: inventario.completo })
  }
  // Una stringa contigua e le posizioni iniziali evitano di clonare fino a 100.000 stringhe in Electron.
  const voci = new Uint32Array(indice.size + 1)
  let i = 0
  for (const voce of indice.keys()) {
    voci[i + 1] = voci[i] + voce.length
    i++
  }
  return { voci, dati: [...indice.keys()].join(''), codici, elenco }
}

function decodifica({ voci, dati: testo }, i) {
  const voce = testo.slice(voci[i], voci[i + 1])
  const [tipo, slug, v, s, edizione, fattore] = voce.split(' ')
  const dati = { tipo, slug, versione: v === '-' ? null : v, attivo: s === 'ignoto' ? null : s === 'attivo' }
  if (edizione !== '-') dati.edizione = edizione
  if (fattore !== '-') dati.secondo_fattore = fattore === '1'
  return dati
}

// La finestra ricostruisce solo i dati del sito richiesto, anche per il salvataggio JSON.
export function inventarioDaIndice(indice, posizione) {
  const { elenco, codici } = indice
  if (!Number.isSafeInteger(posizione) || posizione < 0 || posizione >= elenco.length) throw new RangeError()
  const { completo, fine } = elenco[posizione]
  const componenti = []
  for (let i = elenco[posizione - 1]?.fine ?? 0; i < fine; i++) componenti.push(decodifica(indice, codici[i]))
  return normalizza({ completo, componenti })
}

export function cercaComponenti(indice, testo) {
  const filtro = criteri(testo)
  if (!filtro) return []
  const { voci, codici, elenco, dati } = indice
  const esiti = [], corrisponde = new Uint8Array(voci.length)
  for (let i = 0; i + 1 < voci.length; i++) {
    const riga = dati.slice(voci[i], voci[i + 1])
    if (!riga.includes(filtro.parola)) continue
    const a = riga.indexOf(' '), b = riga.indexOf(' ', a + 1), c = riga.indexOf(' ', b + 1)
    if (filtro.verifica(riga.slice(0, a), riga.slice(a + 1, b), riga.slice(b + 1, c),
      riga.slice(c + 1, riga.indexOf(' ', c + 1)))) corrisponde[i] = 1
  }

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
    righe.push('', confronto.origine === 'sessione' ? 'Confronto con il riferimento in memoria della stessa sessione.' :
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

import { blocco, bottone, categorie, data, lista, nomi, p, titolo, pillola, plurale, scritto, span } from './elementi.mjs'
import { contiene, elenco } from './elenchi.mjs'
import { icona } from './icone.mjs'

const livello = voce => voce.cambiamenti.includes('versione_inferiore') ? 'inferiori' :
  voce.cambiamenti.includes('versione_superiore') ? 'superiori' :
    ['incerto', 'rilevato', 'non_rilevato'].includes(voce.stato) ? 'dubbi' : 'altre'
const ordine = ['inferiori', 'dubbi', 'altre', 'superiori']
function riga(v) {
  const tono = { inferiori: 'is-warn', dubbi: 'is-dev', superiori: 'is-filo' }[livello(v)]
  const testi = v.dettagli.length ? v.dettagli : [v.etichetta]
  const esito = blocco('hs-esito', pillola(testi[0], tono))
  for (const t of testi.slice(1)) esito.append(span(t, 'hs-meta'))
  const dati = blocco('hs-riga hs-riga--differenza',
    blocco('hs-riga__nome', scritto('strong', '', v.slug), span(categorie[v.tipo], 'hs-meta')),
    span(v.prima, 'hs-versione'), icona('freccia'), span(v.dopo), esito)
  for (const a of v.avvisi) {
    dati.append(blocco('hs-transizione', pillola(a.id), span(nomi[a.prima]), icona('freccia'), scritto('strong', '', nomi[a.dopo])))
  }
  return dati
}

export function confronto(destinazione, sito, rivedi, rileggi, torna) {
  const dati = sito.confronto
  const scegli = bottone(dati ? 'Cambia JSON' : 'Scegli un JSON', dati ? 'xb-btn' : 'xb-btn xb-btn--filo', () => rivedi('file'), 'apri')
  scegli.id = 'scegli-riferimento'
  if (!dati) {
    const file = blocco('hs-scelta', blocco('hs-segno', icona('confronto')), scritto('h2', '', 'Confronta con un inventario precedente'),
      p('Apri un JSON esportato da Histeon, dal connettore o da MainWP. Verifica che il file si riferisca allo stesso sito.', 'xb-muted'), scegli)
    const seconda = blocco('hs-scelta')
    if (rileggi) {
      const fissa = bottone('Usa i dati attuali', 'xb-btn', () => rivedi('sessione'), 'strati')
      fissa.id = 'fissa'
      seconda.append(blocco('hs-segno', icona('rileggi')), scritto('h2', '', 'Prima e dopo una modifica'),
        p('Tieni in memoria questo inventario. Dopo un intervento, rileggi la stessa origine per vedere le differenze.', 'xb-muted'), fissa)
    } else {
      seconda.append(blocco('hs-segno', icona('strati')), scritto('h2', '', 'Crea un riferimento'),
        p('Apri un inventario del tuo sito e scegli «Esporta JSON». Potrai confrontarlo in seguito oppure tenerlo in memoria per una prova nella stessa sessione.', 'xb-muted'))
    }
    destinazione.append(blocco('xb-card hs-scelte', file, seconda))
    return
  }

  const sessione = dati.origine === 'sessione'
  const catalogo = dati.origine === 'catalogo'
  const descrivi = (n, completo) => plurale(n, 'componente', 'componenti') + (completo ? ' · completo' : ' · parziale')
  const chiudi = bottone(catalogo ? 'Chiudi dettaglio' : 'Chiudi confronto', 'hs-link', () => rivedi('dimentica'))
  chiudi.id = 'dimentica'
  const indicazione = catalogo ? 'Riferimento MainWP' : sessione ? 'Riferimento in memoria' : 'Riferimento JSON'
  const azioni = blocco('hs-confronto__azioni')
  if (catalogo) {
    const ritorno = bottone('Torna alle variazioni', 'hs-link', torna, 'confronto')
    ritorno.id = 'torna-variazioni'
    azioni.append(ritorno)
  }
  if (rileggi) azioni.append(bottone('Rileggi e confronta', 'xb-btn xb-btn--filo', rileggi, 'rileggi'))
  if (!catalogo) azioni.append(scegli)
  azioni.append(chiudi)
  const fonti = blocco('hs-confronto__fonti',
    blocco('hs-riga__nome', scritto('strong', '', indicazione), span(descrivi(dati.primaTotale, dati.primaCompleto), 'hs-meta')),
    icona('freccia'),
    blocco('hs-riga__nome', scritto('strong', '', 'Inventario attuale'), span(descrivi(dati.dopoTotale, dati.dopoCompleto), 'hs-meta')))
  const nota = catalogo ? 'Sincronizzazione del riferimento · ' + data(dati.dataPrima) + '.' :
    sessione ? 'Il riferimento resta in memoria finché rimani su questo sito.' :
    'Il JSON non identifica il sito. Assicurati di aver scelto il riferimento corretto.'
  const testo = lista([plurale(dati.invariati, 'voce coincidente', 'voci coincidenti'),
    dati.parziali && plurale(dati.parziali, 'voce in comune con dati incompleti', 'voci in comune con dati incompleti'),
    dati.avvisi.length && plurale(dati.avvisi.length, 'avviso con esito diverso', 'avvisi con esito diverso')])
  destinazione.append(blocco('xb-card hs-confronto', blocco('hs-confronto__riga', fonti, azioni),
    p(testo + '. ' + nota, 'hs-meta')))
  if (!dati.voci.length) {
    destinazione.append(blocco('xb-card hs-vuoto', icona('confronto'), titolo('Nessuna differenza nei dati osservati'),
      p('Un inventario parziale può omettere alcuni componenti.', 'xb-muted')))
    return
  }
  const tipi = new Map(sito.schede.map(a => [a.id, a.tipo]))
  const righe = dati.voci.map(v => ({
    ...v, gruppo: livello(v), avvisi: dati.avvisi.filter(a => a.slug === v.slug && tipi.get(a.id) === v.tipo)
  })).sort((a, b) => ordine.indexOf(a.gruppo) - ordine.indexOf(b.gruppo) || a.slug.localeCompare(b.slug, 'it'))
  const conta = k => righe.filter(v => v.gruppo === k).length
  elenco({
    destinazione, righe, titolo: 'Differenze', etichetta: 'Cerca componente o avviso', riga,
    opzioni: { tutti: 'Tutte le differenze', inferiori: 'Versioni inferiori', superiori: 'Versioni superiori',
      altre: 'Altre modifiche', dubbi: 'Da verificare', avvisi: 'Avvisi con esito diverso' },
    indicatori: [
      ['superiori', 'su', conta('superiori'), 'Versioni superiori', 'base'],
      ['inferiori', 'giu', conta('inferiori'), 'Versioni inferiori', 'rosso'],
      ['altre', 'confronto', conta('altre'), 'Altre modifiche', 'neutro'],
      ['dubbi', 'verifica', conta('dubbi'), 'Da verificare', 'ambra']
    ],
    intestazione: blocco('hs-riga--differenza hs-colonne hs-meta', span('Componente'), span('Riferimento'), span(''), span('Attuale'), span('Variazione')),
    filtra: (v, f, q) => (f === 'tutti' || f === v.gruppo || (f === 'avvisi' && v.avvisi.length)) &&
      contiene([v.slug, v.tipo, v.prima, v.dopo, ...v.avvisi.map(a => a.id)], q)
  })
}

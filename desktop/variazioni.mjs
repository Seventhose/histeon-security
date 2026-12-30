// I risultati arrivano già aggregati. Solo il catalogo aperto dà un nome agli ID correnti.
import { blocco, bottone, lista, pillola, plurale, scritto, span } from './elementi.mjs'
import { contiene, elenco } from './elenchi.mjs'
import { icona } from './icone.mjs'

const nomi = {
  variato: 'Variazioni', uguale: 'Invariato', incerto: 'Da verificare', identita: 'Identità incerta',
  piu_vecchio: 'Dati precedenti', solo_prima: 'Solo prima', solo_ora: 'Solo ora'
}
const motivi = {
  identita: 'Origine diversa o non verificabile', piu_vecchio: 'Sincronizzazione anteriore al riferimento',
  solo_prima: 'Assente dal catalogo attuale', solo_ora: 'Assente dal riferimento'
}
const cautele = {
  errore: 'Errore di sincronizzazione', liste: 'Elenchi incompleti', ambiente: 'Ambiente o sospensione diversi',
  copertura: 'Presenza da verificare', dati: 'Dati incompleti o duplicati', date: 'Date da verificare'
}
const dubbi = r => !r.note || r.note.length > 0
const priorita = (a, b) => (b.nuoveCorrispondenze || 0) - (a.nuoveCorrispondenze || 0) ||
  (b.inferiori || 0) - (a.inferiori || 0) || (b.modifiche || 0) - (a.modifiche || 0) ||
  Number(dubbi(b)) - Number(dubbi(a)) || a.id - b.id

export function pulsanteConfronto(attivo, apri, mostra) {
  const b = bottone(attivo ? 'Vedi variazioni' : 'Confronta copie', 'hs-link', attivo ? mostra : apri, 'confronto')
  b.id = 'confronta-copie'
  return b
}

function rigaSito(r, azione) {
  const classe = 'hs-riga hs-riga--sito hs-variazione'
  const b = r.note ? bottone('', classe, () => azione('sito', r.id)) : blocco(classe)
  b.dataset.sito = r.id
  const nome = r.nome && r.nome !== 'Sito ' + r.id ? r.nome + ' · ' + r.id : 'Sito ' + r.id
  const avviso = r.note?.map(n => cautele[n]).join(' · ') || motivi[r.stato]
  const descrizione = avviso || (r.modifiche ? plurale(r.modifiche, 'voce variata', 'voci variate') : 'Nessuna variazione osservata')
  const dati = blocco('hs-riga__nome', scritto('strong', '', nome), span(descrizione, 'hs-meta'))
  const sintesi = blocco('hs-riga__stato')
  if (r.note) {
    const versioni = lista([r.superiori && plurale(r.superiori, 'versione superiore', 'versioni superiori'),
      r.inferiori && plurale(r.inferiori, 'versione inferiore', 'versioni inferiori')])
    const stati = lista([r.attivati && plurale(r.attivati, 'attivato', 'attivati'),
      r.disattivati && plurale(r.disattivati, 'disattivato', 'disattivati')])
    if (versioni) sintesi.append(span(versioni))
    if (stati) sintesi.append(span(stati, 'hs-meta'))
    if (r.nuovi || r.mancanti) sintesi.append(span(lista([r.nuovi && plurale(r.nuovi, 'ora rilevato', 'ora rilevati'),
      r.mancanti && plurale(r.mancanti, 'non rilevato ora', 'non rilevati ora')]), 'hs-meta'))
  }
  const tono = r.inferiori || r.nuoveCorrispondenze ? 'is-warn' : dubbi(r) ? 'is-dev' : 'is-filo'
  const stato = blocco('hs-riga__data', pillola(nomi[r.stato], tono))
  if (r.nuoveCorrispondenze) stato.append(span(plurale(r.nuoveCorrispondenze, 'nuova corrispondenza', 'nuove corrispondenze'), 'hs-meta'))
  else if (avviso && r.modifiche) stato.append(span(plurale(r.modifiche, 'voce variata', 'voci variate'), 'hs-meta'))
  b.append(blocco('hs-segno', icona(r.note ? 'sito' : 'verifica')), dati, sintesi, stato)
  if (r.note) b.append(icona('destra'))
  return b
}

export function elencoVariazioni(destinazione, catalogo, stato, azione, esporta) {
  const { righe, totali: t, origine } = catalogo.variazioni
  const siti = new Map(catalogo.siti.map(s => [s.id, s.nome]))
  const cambia = bottone('Cambia', 'hs-link', () => azione('scegli'), 'apri')
  cambia.setAttribute('aria-label', 'Cambia riferimento')
  cambia.id = 'cambia-copia'
  const chiudi = bottone('Chiudi confronto', 'hs-link', () => azione('chiudi'), 'chiudi')
  chiudi.id = 'chiudi-copie'
  const azioneElenco = blocco('hs-confronto__azioni hs-riferimento', cambia, chiudi)
  const filtra = {
    tutti: () => true, inferiori: r => r.inferiori, nuove: r => r.nuoveCorrispondenze, dubbi,
    attivazione: r => r.attivati || r.disattivati, elenchi: r => r.nuovi || r.mancanti
  }
  elenco({
    destinazione, stato, titolo: origine === 'sessione' ? 'Riferimento in memoria' : 'Copia di riferimento',
    etichetta: 'Cerca sito o ID', esporta, azione: azioneElenco,
    righe: righe.map(r => ({ ...r, nome: siti.get(r.id) })), riga: r => rigaSito(r, azione),
    suggerimento: 'Apri un sito per il dettaglio. «Rileggi» aggiorna il confronto. Gli elenchi parziali possono omettere componenti.',
    opzioni: {
      tutti: 'Tutti i siti', variato: 'Con variazioni', inferiori: 'Versioni inferiori', nuove: 'Nuovi riscontri',
      attivazione: 'Cambi di stato', elenchi: 'Presenza diversa', dubbi: 'Da verificare',
      identita: 'Identità incerta', piu_vecchio: 'Date invertite', solo_prima: 'Solo prima',
      solo_ora: 'Solo ora', uguale: 'Invariati', incerto: 'Dati incerti'
    },
    ordini: {
      priorita: ['Prima le priorità', priorita],
      nome: ['Ordina per nome', (a, b) => (a.nome || '').localeCompare(b.nome || '', 'it') || a.id - b.id],
      id: ['Ordina per ID', null], numero: ['Più variazioni', (a, b) => (b.modifiche || 0) - (a.modifiche || 0)]
    },
    indicatori: [
      ['variato', 'confronto', t.variati, 'Con variazioni', 'base'],
      ['inferiori', 'giu', t.inferiori, 'Con versioni inferiori', 'rosso'],
      ['nuove', 'allerta', t.nuoveCorrispondenze, 'Nuove corrispondenze', 'neutro'],
      ['dubbi', 'verifica', t.daVerificare, 'Da verificare', 'ambra']
    ],
    filtra: (r, f, q) => (filtra[f] ? filtra[f](r) : r.stato === f) &&
      (q.startsWith('#') ? q === '#' + r.id : contiene([r.nome, r.id], q))
  })
}

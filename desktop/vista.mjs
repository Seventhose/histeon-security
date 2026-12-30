import { categorie, nomi, lista, plurale, data, statoAttivo, scritto, blocco, span, p, pillola, bottone, link, numero, pannello } from './elementi.mjs'
import { icona, svg } from './icone.mjs'
import { contiene, elenco, elencoSiti, filtri } from './elenchi.mjs'
import { confronto } from './confronto.mjs'
import { elencoVariazioni, pulsanteConfronto } from './variazioni.mjs'
import { criteri } from '../motore/ricerca.mjs'

const api = window.security
const perId = id => document.getElementById(id)
const contenuto = perId('contenuto')
const dialogo = perId('dialogo')
const corpo = perId('corpo-dialogo')
const provenienze = {
  pannello: 'MainWP Linux', copia: 'Copia MainWP', cartella: 'Cartella locale',
  json: 'File JSON', 'mainwp-json': 'JSON di MainWP', esempio: 'Dati di esempio'
}
const toni = { interessata: 'is-warn', incerta: 'is-dev', condizionale: 'is-dev' }
const ordine = ['interessata', 'incerta', 'inattiva', 'condizionale', 'esclusa', 'assente']
const catalogoMainWP = () => ['pannello', 'copia'].includes(catalogo.tipo)
let catalogo, sito, timer
let vista = 'panoramica'
let inCorso = false
let filtroSiti = filtri()
let filtroVariazioni
const mostraVariazioni = () => cambia('variazioni')
function apertura(nome, ...nodi) {
  perId('messaggio').hidden = true
  perId('titolo-dialogo').textContent = nome
  perId('risposta').textContent = ''
  corpo.replaceChildren(...nodi)
  if (!dialogo.open) dialogo.showModal()
  dialogo.scrollTop = 0
  perId('chiudi').focus()
}
function messaggio(testo) {
  const mess = perId('messaggio')
  mess.textContent = testo
  mess.hidden = false
  clearTimeout(timer)
  timer = setTimeout(() => { mess.hidden = true }, 4300)
}
function errore(testo) {
  apertura('Lettura interrotta', p(testo), p('L’inventario precedente è rimasto aperto.', 'xb-muted'),
    bottone('Scegli un’altra origine', 'xb-btn xb-btn--filo', origini))
}

function opzione(simbolo, nome, descrizione, azione) {
  const b = bottone('', 'hs-opzione', azione)
  b.append(blocco('hs-segno', icona(simbolo)), blocco('hs-opzione__testo', scritto('strong', '', nome),
    span(descrizione, 'xb-muted')), icona('destra'))
  return b
}
function origini() {
  const gruppo = blocco('hs-opzioni')
  if (api.linux) gruppo.append(opzione('dati', 'MainWP Linux', 'Leggi il pannello aperto o la copia locale più recente.', () => carica('mainwp')))
  gruppo.append(
    opzione('apri', 'Cartella WordPress', 'Scegli la radice di un sito locale, di una copia o di un volume montato.', () => carica('cartella')),
    opzione('file', 'Inventario o copia MainWP', 'Apri un file JSON oppure una copia database.sql.gz.', () => carica('file')),
    opzione('strati', 'Inventario di esempio', 'Esplora la suite senza leggere i tuoi siti.', () => carica('esempio'))
  )
  apertura('Apri inventario', gruppo, p('Nessun plugin richiesto. Per un server remoto puoi usare il connettore da terminale.', 'xb-muted'),
    link('Usa il connettore', connettore))
}
function connettore() {
  apertura('Connettore senza plugin',
    p('Su un computer con accesso ai file del sito, esegui il connettore da una cartella privata, fuori dalla radice web. Usa PHP 8.1 o successivo.'),
    scritto('pre', 'hs-codice', 'php -n rileva.php /percorso/wordpress > inventario.json'),
    p('Usa un nome di file nuovo. Trasferisci il JSON sul PC con il tuo canale abituale, poi aprilo qui. Tieni il file al riparo da accessi pubblici.'),
    p('Il connettore legge le versioni dai file. Lo stato di attivazione dei plugin e dei temi richiede una verifica a parte.', 'xb-muted'),
    bottone('Apri file', 'xb-btn xb-btn--filo', () => carica('file'), 'apri'))
}
function guida() {
  apertura('Come funziona',
    scritto('h3', '', 'Confronto locale'), p('La suite confronta le versioni presenti con 20 avvisi storici inclusi nel laboratorio. Una corrispondenza indica una versione da controllare. Gli avvisi non coprono tutte le vulnerabilità.'),
    scritto('h3', '', 'Dati dell’inventario'), p('MainWP riporta l’ultima sincronizzazione conosciuta. Dopo 24 ore la indichiamo come storica. Una lista parziale non dimostra l’assenza di un componente. La data di una copia non sostituisce la data del singolo sito.'),
    scritto('h3', '', 'File e attivazione'), p('La lettura diretta considera le cartelle standard dei plugin e dei temi. Non esegue il codice del sito. Lo stato attivo, l’edizione e i requisiti possono richiedere una conferma.'),
    scritto('h3', '', 'Cerca e confronta'), p('Con Ctrl+K cerchi tra tutti i siti. Scrivi il nome del componente, la versione esatta e, se serve, attivo, inattivo o ignoto. Con Ctrl+F cerchi nella lista aperta. Ctrl+O apre una nuova origine.'),
    p('In Confronto puoi caricare un JSON dello stesso sito o tenere il riferimento in memoria durante una rilettura. Il riferimento si perde quando cambi sito o origine o chiudi la finestra.'),
    p('In Siti scegli «Confronta copie» per confrontare tutto MainWP. Puoi usare una copia precedente o fissare i dati attuali e premere «Rileggi» dopo un aggiornamento. Il riferimento rimane in memoria finché tieni aperta la stessa origine. Le date sono quelle di sincronizzazione dei singoli siti.'),
    scritto('h3', '', 'Suggerimenti ed esportazione'), p('Le schede usano le regole e il consulto già registrato nel laboratorio. Ogni proposta richiede una revisione. Il JSON contiene solo componenti, versioni, stato ed eventuali requisiti. Il rapporto del sito include il confronto aperto. In Siti puoi salvare tutto il catalogo o scegliere «Rapporto filtrato» per i soli risultati della ricerca, comprese le pagine successive.'),
    link('Usa il connettore', connettore))
}

const motivi = {
  limite: 'L’inventario supera un limite di lettura. Controlla la dimensione del file e il numero di siti e componenti.',
  duplicato: 'La copia contiene identificativi MainWP ripetuti. Verifica di aver scelto un solo catalogo.',
  mancante: 'L’origine scelta non è più disponibile. Verifica il file o la cartella e riprova.',
  permessi: 'Il computer non consente di leggere questa origine. Controlla i permessi e riprova.',
  archivio: 'La copia compressa è danneggiata o incompleta. Scegli un’altra copia.',
  formato: 'Il file non è un inventario JSON valido o una copia MainWP nel formato previsto.',
  tempo: 'Lettura interrotta dopo 90 secondi. Prova con una copia locale più piccola.'
}
function attesa(titolo) {
  const etichetta = p('Lettura dei dati locali in corso…', 'hs-attesa')
  etichetta.setAttribute('role', 'status')
  const barra = scritto('progress', 'hs-progresso')
  barra.setAttribute('aria-label', 'Avanzamento della lettura')
  barra.hidden = true
  const stop = bottone('Annulla', 'xb-btn', () => api.ferma())
  stop.id = 'annulla'
  apertura(titolo, etichetta, barra, stop)
}
api.avanzamento(({ fase, letti, totale }) => {
  const etichetta = corpo.querySelector('.hs-attesa')
  if (!inCorso || !dialogo.open || !etichetta) return
  const barra = corpo.querySelector('progress')
  barra.hidden = !totale
  if (totale) { barra.max = totale; barra.value = letti }
  const testo = {
    file: 'Intestazioni esaminate · ' + letti.toLocaleString('it-IT'),
    pannello: 'Lettura di MainWP Linux…',
    verifica: 'Verifica della copia · ' + (totale ? Math.floor(letti / totale * 100) : 0) + '%',
    copia: 'Lettura della copia · ' + (totale ? Math.floor(letti / totale * 100) : 0) + '%',
    confronto: 'Confronto dei siti · ' + letti + ' di ' + totale,
    riepiloghi: 'Preparazione dei riepiloghi · ' + plurale(letti, 'sito', 'siti')
  }
  etichetta.textContent = testo[fase] || 'Raccolta dei dati…'
})

async function carica(tipo) {
  if (inCorso) return
  inCorso = true
  if (!['inizio', 'esempio'].includes(tipo)) attesa('Apertura inventario')
  else dialogo.close()
  try {
    const r = tipo === 'inizio' ? await api.avvia() : await api.apri(tipo)
    dialogo.close()
    if (r.errore) {
      const causa = {
        mainwp: 'MainWP Linux non è leggibile e non è disponibile una copia valida. Puoi scegliere un file già esportato.',
        file: 'Scegli un inventario JSON fino a 1 MiB o una copia MainWP integra in formato .sql.gz fino a 200 MiB.',
        cartella: 'Scegli la cartella che contiene wp-includes e wp-content. Verifica i permessi di lettura e l’assenza di collegamenti simbolici.'
      }
      errore((tipo === 'mainwp' && r.causa === 'mancante' ? causa.mainwp : motivi[r.causa]) ||
        causa[tipo] || 'Non è stato possibile rileggere i dati. Verifica che la fonte sia accessibile.')
      return
    }
    if (!r.valore) return
    if (r.valore.identica) {
      const { aggiornamenti, creato, ripiego } = r.valore
      for (const [pos, epoca] of aggiornamenti) {
        const s = catalogo.siti[pos]
        s.epoca = epoca
        if (s.id === sito.id) sito.epoca = epoca
      }
      Object.assign(catalogo, { creato, ripiego, riletto: new Date().toLocaleTimeString('it-IT'), identica: true })
      if (r.valore.variazioni) catalogo.variazioni = r.valore.variazioni
      if (aggiornamenti.length && ['siti', 'variazioni'].includes(vista)) cambia(vista, 'tutti', false)
      else { testata(); avvertenze() }
      return
    }
    catalogo = r.valore
    sito = catalogo.primo
    if (tipo === 'rileggi') catalogo.riletto = new Date().toLocaleTimeString('it-IT')
    if (!catalogo.conserva) filtroSiti = filtri()
    if (!catalogo.variazioni) filtroVariazioni = undefined
    const riepilogo = catalogo.variazioni && (vista === 'variazioni' || !catalogo.conserva ||
      (vista === 'confronto' && !sito.confronto))
    cambia(riepilogo ? 'variazioni' : catalogo.conserva ? vista : catalogo.siti.length > 1 ? 'siti' : 'panoramica', 'tutti', tipo !== 'inizio')
    if (tipo === 'rileggi' && !catalogo.conserva) messaggio('Il sito selezionato non è più presente o ha cambiato origine. Verifica il nuovo elenco.')
  } catch { errore('Non è stato possibile completare la lettura.') }
  finally { inCorso = false }
}

function scegliCopia() {
  const file = opzione('file', 'Scegli una copia precedente', 'Apri un file .sql.gz dello stesso pannello MainWP.', () => variazioni('file'))
  const fissa = opzione('strati', 'Usa i dati attuali', 'Tienili in memoria e premi «Rileggi» dopo le modifiche.', () => variazioni('sessione'))
  file.id = 'scegli-copia'
  fissa.id = 'fissa-catalogo'
  apertura('Confronta copie', blocco('hs-opzioni', file, fissa),
    p('Il confronto include tutti i siti, anche quelli fuori dai filtri. Verranno abbinati solo ID e origini coincidenti.', 'xb-muted'))
}

async function variazioni(azione, id) {
  if (inCorso) return
  if (azione === 'scegli') return scegliCopia()
  inCorso = true
  if (['file', 'sessione'].includes(azione)) attesa('Confronto dei siti')
  try {
    const r = await api.variazioni(azione, id)
    dialogo.close()
    if (r.errore) {
      apertura('Confronto interrotto', p(motivi[r.causa] || 'Verifica il riferimento e scegli una copia MainWP valida.'),
        p('I dati già aperti sono rimasti invariati.', 'xb-muted'), bottone('Scegli riferimento', 'xb-btn xb-btn--filo', scegliCopia))
      return
    }
    if (!r.valore) return
    if (azione === 'sito') {
      sito = r.valore
      return cambia('confronto')
    }
    if (sito.confronto?.origine === 'catalogo') sito.confronto = null
    if (azione === 'chiudi') {
      catalogo.variazioni = filtroVariazioni = undefined
      return cambia('siti')
    }
    catalogo.variazioni = r.valore
    filtroVariazioni = { ...filtri(), ordine: 'priorita' }
    mostraVariazioni()
  } catch { errore('Non è stato possibile completare il confronto.') }
  finally { inCorso = false }
}

async function rivedi(origine) {
  if (inCorso) return
  inCorso = true
  if (origine === 'file') attesa('Apertura riferimento')
  try {
    const r = await api.confronta(sito.id, origine)
    dialogo.close()
    if (r.errore) {
      apertura('Confronto interrotto', p(motivi[r.causa] || 'Seleziona un JSON dello stesso sito, fino a 1 MiB.'),
        p('I dati già aperti sono rimasti invariati.', 'xb-muted'), bottone('Scegli un JSON', 'xb-btn xb-btn--filo', () => rivedi('file')))
    } else if (r.valore !== null) {
      sito.confronto = r.valore || null
      cambia('confronto')
    }
  } catch { errore('Non è stato possibile aprire il riferimento.') }
  finally { inCorso = false }
}

async function seleziona(id, ricerca, avviso) {
  if (inCorso) return
  inCorso = true
  try {
    const r = await api.sito(id)
    if (!r.valore) return errore('Il sito non è più disponibile.')
    sito = r.valore
    if (avviso) {
      cambia('avvisi', 'tutti', true, avviso.id)
      dettaglio(sito.schede.find(a => a.id === avviso.id))
    } else cambia(ricerca ? 'inventario' : 'panoramica', 'tutti', true, ricerca)
  } finally { inCorso = false }
}

function avvertenze() {
  const note = []
  if (catalogo.ripiego) note.push('Pannello non leggibile. È aperta l’ultima copia locale.')
  if (vista === 'siti' || vista === 'variazioni') {
    const n = campo => catalogo.siti.reduce((somma, s) => somma + (Number(s[campo]) || 0), 0)
    const senzaData = catalogoMainWP() && catalogo.siti.filter(s => ['ignota', 'futura'].includes(s.epoca)).length
    if (senzaData) note.push(plurale(senzaData, 'data da verificare.', 'date da verificare.'))
    if (n('listeMancanti')) note.push(plurale(n('listeMancanti'), 'sito con liste mancanti.', 'siti con liste mancanti.'))
    if (n('nonLette')) note.push(plurale(n('nonLette'), 'versione non riconosciuta.', 'versioni non riconosciute.'))
    if (n('saltati')) note.push(plurale(n('saltati'), 'voce saltata.', 'voci saltate.'))
  } else {
    if (sito.errore) note.push('MainWP segnala un errore di sincronizzazione.')
    if (sito.sospeso) note.push('Sito sospeso in MainWP.')
    if (sito.prova) note.push('Ambiente di prova.')
    if (catalogoMainWP() && sito.epoca !== 'recente') note.push(sito.epoca === 'storica'
      ? 'Dati storici. La sincronizzazione risale a più di 24 ore fa.' : 'Data della sincronizzazione da verificare.')
    if (sito.listeMancanti) note.push('Manca almeno una lista di componenti.')
    if (sito.nonLette) note.push(plurale(sito.nonLette, 'versione non riconosciuta.', 'versioni non riconosciute.'))
    if (sito.saltati) note.push(plurale(sito.saltati, 'voce saltata.', 'voci saltate.'))
    if (sito.senzaStato) note.push('Attivazione da verificare per ' + plurale(sito.senzaStato, 'componente.', 'componenti.'))
    if (!sito.voci.some(v => v.tipo === 'core' && v.attivo === true && v.versione)) note.push('Versione di WordPress non confermata.')
  }
  perId('nota').hidden = !note.length
  perId('nota').replaceChildren(icona('allerta'), p(note.join(' ')))
}

function testata() {
  const variazioni = vista === 'variazioni'
  const elenco = vista === 'siti' || variazioni
  const fonte = provenienze[catalogo.tipo]
  const wp = sito.wordpress && 'WordPress ' + sito.wordpress
  const quando = catalogoMainWP() ? 'Sincronizzazione ' + data(sito.sincronizzato) :
    ['json', 'mainwp-json'].includes(catalogo.tipo) && 'Data non disponibile'
  const completezza = sito.completo ? 'Inventario completo' : 'Inventario parziale'
  const lettura = catalogo.riletto && 'Rilettura locale ' + catalogo.riletto + (catalogo.identica ? ' · Copia invariata' : '')
  perId('titolo').textContent = variazioni ? 'Variazioni' : elenco ? 'Siti' : sito.nome
  perId('etichetta').textContent = fonte
  perId('etichetta').hidden = false
  perId('origine').textContent = variazioni
    ? lista([plurale(catalogo.variazioni.totali.confrontati, 'sito abbinato', 'siti abbinati') + ' su ' + catalogo.variazioni.totali.siti,
      lettura || 'Lettura locale'])
    : elenco
    ? lista([plurale(catalogo.siti.length, 'sito', 'siti'), catalogo.creato && 'Copia del ' + data(catalogo.creato), lettura || 'Lettura locale'])
    : lista([wp, completezza, quando, catalogoMainWP() && 'ID ' + sito.id, lettura])
  perId('esporta').hidden = elenco
  const rapporto = perId('rapporto')
  rapporto.title = variazioni ? 'Salva tutte le variazioni, inclusi i siti esclusi dai filtri' :
    elenco ? 'Salva il rapporto di tutti i siti, inclusi quelli esclusi dai filtri' :
    sito.confronto ? 'Salva il rapporto del sito con il confronto' : 'Salva il rapporto del sito'
  rapporto.setAttribute('aria-label', rapporto.title)
  rapporto.replaceChildren(icona('rapporto'), variazioni ? 'Rapporto variazioni' : elenco ? 'Rapporto di tutti i siti' : 'Rapporto')
  perId('rileggi').hidden = catalogo.tipo === 'esempio' || (vista === 'confronto' && Boolean(sito.confronto))
}

function cambia(destinazione, filtro = 'tutti', sposta = true, ricerca = '') {
  if (!sito) return
  perId('messaggio').hidden = true
  vista = destinazione
  for (const b of document.querySelectorAll('[data-vista]')) {
    if (b.dataset.vista === (vista === 'variazioni' ? 'siti' : vista)) b.setAttribute('aria-current', 'page')
    else b.removeAttribute('aria-current')
  }
  const elenco = vista === 'siti'
  testata()
  avvertenze()
  contenuto.replaceChildren()
  if (vista === 'panoramica') panoramica()
  else if (vista === 'confronto') confronto(contenuto, sito, rivedi, catalogo.tipo === 'esempio' ? null : () => carica('rileggi'), mostraVariazioni)
  else if (vista === 'variazioni') elencoVariazioni(contenuto, catalogo, filtroVariazioni, variazioni,
    ids => esporta(true, { variazioni: ids }))
  else if (elenco) elencoSiti(contenuto, catalogo.siti, filtroSiti, rigaSito,
    siti => esporta(true, { siti, avviso: filtroSiti.avviso?.id || null }), () => {
      filtroSiti = filtri()
      cambia('siti')
    }, catalogoMainWP() && pulsanteConfronto(catalogo.variazioni, scegliCopia, mostraVariazioni))
  else tabella(filtro, ricerca)
  if (sposta) perId('titolo').focus({ preventScroll: true })
  window.scrollTo(0, 0)
}

function grafico() {
  const parti = [
    ['plugin', 'Plugin'], ['tema', 'Temi'], ['core', 'WordPress']
  ].map(([tipo, nome]) => [tipo, nome, sito.voci.filter(c => c.tipo === tipo).length])
  const anello = svg('svg')
  anello.setAttribute('viewBox', '0 0 120 120')
  anello.setAttribute('aria-hidden', 'true')
  const chiave = blocco('hs-legenda')
  let pos = 0
  for (const [tipo, nome, quanti] of parti) {
    const fetta = sito.componenti ? 100 * quanti / sito.componenti : 0
    if (fetta) {
      const cerchio = svg('circle')
      for (const [chiave, valore] of Object.entries({
        cx: 60, cy: 60, r: 50, pathLength: 100,
        'stroke-dasharray': Math.max(0.1, fetta - (fetta < 100 ? Math.min(0.8, fetta / 4) : 0)) + ' 100',
        'stroke-dashoffset': -pos, transform: 'rotate(-90 60 60)'
      })) cerchio.setAttribute(chiave, String(valore))
      cerchio.classList.add('hs-' + tipo)
      anello.append(cerchio)
    }
    pos += fetta
    const voce = bottone('', 'hs-legenda__voce', () => cambia('inventario', tipo))
    voce.append(span('', 'hs-punto hs-' + tipo), span(nome), scritto('strong', '', quanti))
    chiave.append(voce)
  }
  return blocco('hs-grafico', blocco('hs-anello', anello,
    blocco('hs-anello__valore', span(sito.componenti, 'hs-cifra'), span('Totale', 'hs-meta'))), chiave)
}
function importante(a) { return a.occorrenze && !['esclusa', 'assente'].includes(a.stato) }
function classifica(a, b) { return Number(!a.occorrenze) - Number(!b.occorrenze) || ordine.indexOf(a.stato) - ordine.indexOf(b.stato) }
function statoScheda(a) {
  return !a.occorrenze && a.stato === 'incerta' ? 'Non rilevato' :
    a.inFascia === true && a.stato === 'incerta' ? 'Versione da verificare' : nomi[a.stato]
}
function rigaAvviso(a) {
  const b = bottone('', 'hs-riga hs-riga--avviso', () => dettaglio(a))
  const sigle = { woocommerce: 'WC', updraftplus: 'Up', 'contact-form-7': 'CF', wordpress: 'WP', bricks: 'Br', 'advanced-custom-fields': 'AC' }
  const iniziali = sigle[a.slug] || a.nome.split(/[ -]/).slice(0, 2).map(x => x.charAt(0)).join('').toUpperCase()
  const nome = blocco('hs-riga__nome', scritto('strong', '', a.nome), span(a.id, 'hs-meta'))
  b.append(span(iniziali, 'hs-sigla hs-sigla--' + a.slug), nome, span(a.versione || '—', 'hs-versione'),
    pillola(statoScheda(a), toni[a.stato]), icona('destra'))
  return b
}
function panoramica() {
  const statistiche = blocco('xb-card hs-statistiche',
    numero('strati', sito.componenti, 'Componenti', 'base', () => cambia('inventario')),
    numero('allerta', sito.interessate, 'Corrispondenze', 'rosso', () => cambia('avvisi', 'interessata')),
    numero('verifica', sito.incerte, 'Da verificare', 'ambra', () => cambia('avvisi', 'incerta')),
    numero('pausa', sito.inattive, 'Inattivi o condizionati', 'neutro', () => cambia('avvisi', 'inattiva')))
  const voci = sito.schede.filter(importante).sort(classifica)
  const priorita = blocco('hs-priorita')
  if (voci.length) priorita.append(...voci.slice(0, 5).map(rigaAvviso))
  else priorita.append(blocco('hs-vuoto', icona('cerca'), scritto('strong', '', 'Nessuna corrispondenza da esaminare'),
    p('Il confronto è limitato ai componenti rilevati e agli avvisi inclusi.', 'xb-muted')))
  const pannelli = blocco('hs-griglia',
    pannello('Priorità di verifica', link('Tutti gli avvisi', () => cambia('avvisi')), priorita),
    pannello('Inventario', link('Dettagli', () => cambia('inventario')), grafico(),
      blocco('hs-attivazione', ...[[true, 'attivi'], [false, 'inattivi'], [null, 'da verificare']].map(([stato, nome]) => {
        const n = sito.voci.filter(v => v.attivo === stato).length
        return n > 0 ? span(plurale(n, nome === 'attivi' ? 'attivo' : nome === 'inattivi' ? 'inattivo' : nome, nome)) : null
      }).filter(Boolean))))
  contenuto.append(statistiche, pannelli)
}

function motivo(a) {
  if (!a.occorrenze) return a.stato === 'assente' ? a.passo : 'Il componente non è stato rilevato. Con dati parziali non è possibile stabilirne l’assenza.'
  if (a.occorrenze > 1) return 'Più componenti condividono questo identificativo. Verifica gli elementi installati prima di concludere.'
  if (a.stato !== 'incerta') return a.passo
  if (!a.versione) return 'La versione manca o non è un numero stabile. Verifica il dato alla fonte.'
  if (a.edizioni && a.inFascia === null) return 'Controlla se è installata l’edizione Free o Premium e confronta la versione con il limite corrispondente.'
  if (a.attivo === null) return a.inFascia === true
    ? 'La versione rientra nell’intervallo indicato. Verifica se il componente è attivo e se ricorrono le condizioni del bollettino.'
    : a.inFascia === false ? 'La versione è fuori dall’intervallo di questo avviso. Lo stato di attivazione rimane sconosciuto.' : a.passo
  if (a.requisito === 'secondo_fattore' && a.inFascia === true) return 'Verifica se il componente gestisce l’autenticazione a due fattori.'
  return a.passo
}
function dettaglio(a) {
  const riquadro = blocco('hs-passo', scritto('h3', '', 'Cosa controllare'), p(motivo(a)))
  if (a.testoProposta) {
    const fonte = a.origine === 'consulto' ? 'Consulto storico dei modelli' : 'Regole del laboratorio'
    riquadro.append(p(a.testoProposta), p(fonte + ' · Proposta da rivedere', 'hs-meta'))
  }
  const v = a.occorrenze === 1 ? lista([a.versione || 'Versione ignota', statoAttivo(a.attivo)]) : 'Dato non univoco'
  const campi = scritto('dl', 'hs-campi')
  for (const [nome, valore] of [['Bollettino', a.id], ['Rilevato', v], ['Versioni indicate', a.intervallo]]) {
    campi.append(scritto('dt', '', nome), scritto('dd', '', valore))
  }
  const copia = bottone('Copia link alla fonte', 'xb-btn', async () => {
    const r = await api.fonte(a.id)
    perId('risposta').textContent = r.valore ? 'Link copiato negli appunti.' : 'Impossibile copiare il link.'
  }, 'copia')
  apertura(a.nome, pillola(statoScheda(a), toni[a.stato]), p(a.sintesi), campi, riquadro, p(a.fonte, 'hs-fonte'), copia)
  if (catalogo.siti.length > 1) {
    const n = catalogo.siti.filter(s => s.aperti[a.id]).length
    const altri = link('Verifiche aperte su ' + plurale(n, 'sito', 'siti'), () => {
      dialogo.close()
      filtroSiti = { ...filtri(), ordine: 'priorita', avviso: { id: a.id, nome: a.nome } }
      cambia('siti')
    })
    altri.id = 'siti-avviso'
    corpo.append(altri)
  }
}

function rigaSito(s, esito) {
  const prima = esito?.primo
  const avviso = filtroSiti.avviso
  const b = bottone('', 'hs-riga hs-riga--sito', () => seleziona(s.id, prima ? filtroSiti.testo : '', avviso))
  const stato = s.errore ? 'Errore di sincronizzazione' : s.sospeso ? 'Sospeso' :
    s.epoca === 'storica' ? 'Dati storici' : s.epoca === 'recente' ? 'Ultime 24 ore' : 'Data da verificare'
  const note = lista([s.prova && 'Prova', s.wordpress && 'WP ' + s.wordpress, plurale(s.componenti, 'componente', 'componenti'),
    s.nonLette > 0 && plurale(s.nonLette, 'versione ignota', 'versioni ignote'), s.saltati > 0 && plurale(s.saltati, 'voce saltata', 'voci saltate')])
  const meta = catalogoMainWP() ? blocco('hs-riga__data', pillola(stato, s.errore ? 'is-warn' : s.epoca === 'recente' ? 'is-filo' : 'is-dev'),
    span(data(s.sincronizzato), 'hs-meta')) : pillola(provenienze[catalogo.tipo], 'is-filo')
  const nome = blocco('hs-riga__nome', scritto('strong', '', s.nome + (catalogoMainWP() ? ' · ' + s.id : '')), span(note, 'hs-meta'))
  if (prima) nome.append(span(lista([prima.slug, prima.versione || 'Versione ignota', statoAttivo(prima.attivo),
    esito.numero > 1 && '+' + (esito.numero - 1)]), 'hs-risultato'))
  const verifiche = avviso ? pillola(nomi[s.aperti[avviso.id]], toni[s.aperti[avviso.id]]) :
    blocco('hs-riga__stato', span(plurale(s.interessate, 'corrispondenza', 'corrispondenze')), span(s.incerte + ' da verificare', 'hs-meta'))
  b.append(blocco('hs-segno', icona('sito')), nome, verifiche, meta, icona('destra'))
  return b
}
function associati(v) { return sito.schede.filter(a => a.slug === v.slug && a.tipo === v.tipo) }
function rigaComponente(v) {
  const schede = associati(v)
  const nome = v.tipo === 'core' ? 'WordPress' : (schede[0]?.nome || v.slug)
  const apre = () => {
    if (schede.length === 1) return dettaglio(schede[0])
    apertura(nome, p('Avvisi del campione associati a questo componente.'), blocco('hs-associati', ...schede.map(rigaAvviso)))
  }
  const classe = 'hs-riga hs-riga--voce'
  const r = schede.length ? bottone('', classe, apre) : blocco(classe)
  r.append(blocco('hs-riga__nome', scritto('strong', '', nome), span(v.tipo === 'core' ? 'Nucleo' : lista([categorie[v.tipo], v.slug !== nome && v.slug]), 'hs-meta')),
    span(v.versione || 'Versione ignota', 'hs-versione'), pillola(statoAttivo(v.attivo), v.attivo === null ? 'is-dev' : v.attivo ? 'is-filo' : ''),
    span(plurale(schede.length, 'avviso', 'avvisi'), 'hs-meta'), schede.length ? icona('destra') : span(''))
  return r
}

function tabella(filtro, ricerca) {
  const avvisi = vista === 'avvisi'
  let ultima, criterio
  const righe = avvisi ? [...sito.schede].sort(classifica) : sito.voci
  const opzioni = avvisi ? { tutti: 'Tutti gli avvisi', rilevati: 'Componenti rilevati', interessata: 'Corrispondenze', incerta: 'Da verificare', inattiva: 'Inattivi o condizionati', esclusa: 'Fuori intervallo', assente: 'Assenti o non rilevati' } :
    { tutti: 'Tutti i componenti', ...categorie, attivi: 'Attivi', inattivi: 'Inattivi', ignoti: 'Dati mancanti', rilevati: 'Con avvisi nel campione' }
  elenco({
    destinazione: contenuto, titolo: avvisi ? 'Avvisi storici' : 'Componenti', righe, opzioni,
    etichetta: avvisi ? 'Cerca avviso o componente' : 'Cerca componente',
    riga: avvisi ? rigaAvviso : rigaComponente, stato: { ...filtri(), testo: ricerca, filtro },
    filtra(v, f, q) {
      if (q && avvisi && !contiene([v.nome, v.id, v.slug, v.versione], q)) return false
      if (q && !avvisi) {
        if (ultima !== q) {
          ultima = q
          try { criterio = criteri(q) } catch { criterio = null }
        }
        const stato = v.attivo === null ? 'ignoto' : v.attivo ? 'attivo' : 'inattivo'
        if (!criterio?.verifica(v.tipo, v.slug, v.versione, stato) && !contiene([associati(v)[0]?.nome], q)) return false
      }
      if (f === 'tutti') return true
      if (avvisi) return f === 'assente' ? !v.occorrenze : v.occorrenze && (f === 'rilevati' || v.stato === f ||
        (f === 'inattiva' && v.stato === 'condizionale'))
      return f === 'attivi' ? v.attivo === true : f === 'inattivi' ? v.attivo === false :
        f === 'ignoti' ? !v.versione || v.attivo === null : f === 'rilevati' ? associati(v).length : v.tipo === f
    }
  })
}

for (const b of document.querySelectorAll('[data-vista]')) b.addEventListener('click', () => cambia(b.dataset.vista))
for (const [id, nome] of Object.entries({ sola: 'lucchetto', guida: 'aiuto', apri: 'apri', esporta: 'salva',
  rileggi: 'rileggi', chiudi: 'chiudi', 'limite-icona': 'scudo' })) perId(id).prepend(icona(nome))
perId('apri').addEventListener('click', origini)
perId('rileggi').addEventListener('click', () => carica('rileggi'))
perId('guida').addEventListener('click', guida)
perId('spiega').addEventListener('click', guida)
perId('chiudi').addEventListener('click', () => inCorso ? api.ferma() : dialogo.close())
dialogo.addEventListener('cancel', e => { if (inCorso) { e.preventDefault(); api.ferma() } })
async function esporta(rapporto, selezione) {
  if (inCorso || !sito) return
  inCorso = true
  try {
    const r = rapporto ? await api.rapporto(selezione || (vista === 'variazioni' ? 'variazioni' : vista === 'siti' ? 'tutti' : sito.id)) : await api.esporta(sito.id)
    if (r.errore) apertura('Esportazione non riuscita', p(r.causa === 'esistente' ? 'Il file esiste già. Scegli un nome diverso per conservarlo.' :
      'Scegli un nome nuovo con estensione ' + (rapporto ? '.txt' : '.json') + ' in una cartella scrivibile.'))
    else if (r.valore) messaggio(rapporto ? 'Rapporto salvato senza indirizzi.' : 'Inventario salvato senza nome del sito o indirizzo.')
  } finally { inCorso = false }
}
perId('esporta').addEventListener('click', () => esporta(false))
perId('rapporto').addEventListener('click', () => esporta(true))
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.repeat) return
  const tasto = e.key.toLowerCase()
  if (!['f', 'k', 'o', 'r'].includes(tasto)) return
  e.preventDefault()
  if (dialogo.open || inCorso || !sito) return
  if (tasto === 'o') return origini()
  if (tasto === 'r') { if (catalogo.tipo !== 'esempio') carica('rileggi'); return }
  if (tasto === 'k') {
    if (filtroSiti.avviso) filtroSiti = filtri()
    cambia('siti')
  }
  else if (!contenuto.querySelector('input[type="search"]')) cambia('inventario')
  const input = contenuto.querySelector('input[type="search"]')
  input?.focus()
  input?.select()
})
carica('inizio')

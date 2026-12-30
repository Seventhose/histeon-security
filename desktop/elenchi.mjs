import { icona } from './icone.mjs'
import { scritto, span, blocco, bottone, numero, pannello, p, plurale } from './elementi.mjs'

const perPagina = 30
// Unicamente l'ultimo risultato del catalogo aperto. Anche una rilettura crea una nuova lista.
const ultimeRicerche = new WeakMap()
export const filtri = () => ({ testo: '', filtro: 'tutti', ordine: 'nome', pagina: 0 })
export const contiene = (valori, q) => !q || valori.some(v => v != null && String(v).toLowerCase().includes(q))

function menu(nome, voci, valore) {
  const s = scritto('select')
  s.setAttribute('aria-label', nome)
  for (const [k, testo] of Object.entries(voci)) s.append(new Option(testo, k))
  s.value = valore
  return s
}

// Paginazione e filtri comuni. Le risposte di una ricerca superata non sostituiscono quelle correnti.
export function elenco({ destinazione, titolo, righe, etichetta, opzioni, filtra, riga, stato = filtri(),
  ordini, cercaAltrove, catalogo, indicatori, intestazione, suggerimento, esporta, azione }) {
  const cerca = scritto('input', 'hs-cerca__campo')
  cerca.type = 'search'
  cerca.maxLength = 160
  cerca.placeholder = etichetta
  cerca.setAttribute('aria-label', etichetta)
  cerca.value = stato.testo
  const select = menu('Filtra elenco', opzioni, stato.filtro)
  const tabella = blocco('hs-tabella')
  const quanti = span('', 'hs-meta')
  quanti.setAttribute('role', 'status')
  const barra = blocco('hs-filtri', blocco('hs-cerca', icona('cerca'), cerca), select)
  const pagina = blocco('hs-pagina')
  const azioni = blocco('hs-azioni', quanti)
  if (azione) azioni.append(azione)
  const selezione = bottone('Rapporto filtrato', 'hs-link', () => esporta(filtrate.map(s => s.id)), 'salva')
  selezione.id = 'rapporto-filtrato'
  selezione.hidden = true
  if (esporta) azioni.append(selezione)
  const contenitore = pannello(titolo, azioni, barra)
  const pulsanti = new Map()
  if (indicatori) {
    const serie = blocco('xb-card hs-statistiche')
    for (const [chiave, ic, n, testo, tono] of indicatori) {
      const b = numero(ic, n, testo, tono, () => {
        select.value = select.value === chiave ? 'tutti' : chiave
        aggiorna()
        if (barra.getBoundingClientRect().bottom > window.innerHeight) barra.scrollIntoView({ block: 'nearest' })
      })
      b.dataset.filtro = chiave
      serie.append(b)
      pulsanti.set(chiave, b)
    }
    destinazione.append(serie)
  }
  if (suggerimento) {
    const nota = p(suggerimento, 'hs-istruzione hs-meta')
    nota.id = 'istruzione-cerca'
    cerca.setAttribute('aria-describedby', nota.id)
    contenitore.append(nota)
  }
  if (intestazione) contenitore.append(intestazione)
  contenitore.append(tabella, pagina)
  destinazione.append(contenitore)
  let ordine
  if (ordini) {
    ordine = menu('Ordina elenco', Object.fromEntries(Object.entries(ordini).map(([k, v]) => [k, v[0]])), stato.ordine)
    barra.append(ordine)
    ordine.addEventListener('change', aggiorna)
  }
  const precedente = catalogo && ultimeRicerche.get(catalogo)
  let richiesta = 0, attesa, ultima = precedente?.testo ?? '', abbinamenti = precedente?.risultati ?? new Map(), filtrate = []
  function azzera() {
    cerca.value = ''
    select.value = 'tutti'
    if (ordine) ordine.value = 'nome'
    aggiorna()
    cerca.focus()
  }
  function mostra() {
    quanti.textContent = filtrate.length + ' di ' + righe.length
    selezione.hidden = !filtrate.length || !(stato.avviso || stato.testo.trim() || stato.filtro !== 'tutti')
    const pagine = Math.ceil(filtrate.length / perPagina)
    stato.pagina = Math.min(stato.pagina, Math.max(0, pagine - 1))
    const inizio = stato.pagina * perPagina
    const visibili = filtrate.slice(inizio, inizio + perPagina)
    tabella.replaceChildren(...visibili.map(v => riga(v, abbinamenti.get(v.id))))
    if (intestazione) intestazione.hidden = !visibili.length
    if (!righe.length && stato.avviso) {
      tabella.append(blocco('hs-vuoto', scritto('strong', '', 'Nessuna verifica aperta per questo avviso'),
        p('L’elenco include solo i componenti osservati. Le liste parziali possono omettere alcuni componenti.', 'xb-muted')))
    } else if (!visibili.length) tabella.append(blocco('hs-vuoto', scritto('strong', '', 'Nessun risultato'),
      bottone('Azzera filtri', 'hs-link', azzera)))
    pagina.replaceChildren()
    if (pagine < 2) return
    const sposta = delta => {
      stato.pagina += delta
      mostra()
      cerca.focus({ preventScroll: true })
      contenitore.scrollIntoView()
    }
    const indietro = bottone('Precedente', 'xb-btn xb-btn--small', () => sposta(-1))
    const avanti = bottone('Successiva', 'xb-btn xb-btn--small', () => sposta(1))
    indietro.disabled = !stato.pagina
    avanti.disabled = stato.pagina + 1 >= pagine
    pagina.append(indietro, span('Pagina ' + (stato.pagina + 1) + ' di ' + pagine, 'hs-meta'), avanti)
  }
  function inAttesa(valore) {
    // Impedisce di aprire o sfogliare i risultati precedenti con il testo della nuova ricerca.
    tabella.inert = pagina.inert = valore
    if (valore) tabella.setAttribute('aria-busy', 'true')
    else tabella.removeAttribute('aria-busy')
  }
  function applica(q) {
    filtrate = righe.filter(v => filtra(v, stato.filtro, q, abbinamenti.get(v.id)))
    if (ordine && ordini[stato.ordine][1]) filtrate.sort(ordini[stato.ordine][1])
    inAttesa(false)
    mostra()
  }
  function esegui(ritardo) {
    const attuale = ++richiesta
    clearTimeout(attesa)
    for (const [k, b] of pulsanti) b.setAttribute('aria-pressed', String(k === stato.filtro))
    const q = stato.testo.toLowerCase().trim()
    if (!cercaAltrove || !q || /^#?\d+$/.test(q)) {
      ultima = ''
      abbinamenti = new Map()
      if (catalogo) ultimeRicerche.delete(catalogo)
      applica(q)
    } else if (q === ultima) applica(q)
    else {
      selezione.hidden = true
      quanti.textContent = 'Ricerca in corso…'
      inAttesa(true)
      attesa = setTimeout(async () => {
        if (!contenitore.isConnected || attuale !== richiesta) return
        const dati = await cercaAltrove(q).catch(() => null)
        if (!contenitore.isConnected || attuale !== richiesta) return
        if (!dati?.valore) {
          inAttesa(false)
          quanti.textContent = 'Ricerca interrotta'
          tabella.replaceChildren(blocco('hs-vuoto', p('Riprova con meno termini.'), bottone('Azzera filtri', 'hs-link', azzera)))
          pagina.replaceChildren()
          return
        }
        ultima = q
        abbinamenti = new Map()
        for (const v of dati.valore) abbinamenti.set(v.id, v)
        if (catalogo) ultimeRicerche.set(catalogo, { testo: q, risultati: abbinamenti })
        applica(q)
      }, ritardo)
    }
  }
  function aggiorna(e) {
    Object.assign(stato, { testo: cerca.value, filtro: select.value, ordine: ordine?.value || 'nome', pagina: 0 })
    esegui(e?.type === 'input' && righe.length > perPagina ? 45 : 0)
  }
  cerca.addEventListener('input', aggiorna)
  select.addEventListener('change', aggiorna)
  esegui(0)
}

export function elencoSiti(destinazione, tutti, stato, riga, esporta, rimuovi, azione) {
  const avviso = stato.avviso
  const siti = avviso ? tutti.filter(s => s.aperti[avviso.id]) : tutti
  const presente = (v, s) => v.aperti[avviso.id] === s
  const attivi = v => avviso ? presente(v, 'interessata') : v.interessate
  const dubbi = v => avviso ? presente(v, 'incerta') : v.incerte
  const inattivi = v => avviso ? presente(v, 'inattiva') || presente(v, 'condizionale') : v.inattive
  const aperti = v => attivi(v) || dubbi(v) || inattivi(v)
  const parziali = v => v.listeMancanti || v.saltati || v.nonLette || v.senzaStato
  const predicati = {
    tutti: () => true, prioritari: aperti, attivi, dubbi, inattivi, errori: v => v.errore,
    storici: v => v.epoca === 'storica', parziali, prova: v => v.prova, sospesi: v => v.sospeso
  }
  const conta = k => siti.filter(predicati[k]).length
  if (avviso) {
    const chiudi = bottone('Tutti i siti', 'hs-link', rimuovi, 'chiudi')
    chiudi.id = 'togli-avviso'
    destinazione.append(blocco('xb-card hs-filtro-avviso',
      blocco('hs-riga__nome', scritto('strong', '', avviso.nome + ' · ' + avviso.id),
        span(plurale(siti.length, 'sito', 'siti') + ' su ' + tutti.length + ' con verifiche aperte per questo avviso.', 'hs-meta')), chiudi))
  }
  elenco({
    destinazione, stato, riga, esporta, azione, titolo: 'Elenco siti', righe: siti, etichetta: 'Cerca sito, ID, plugin o tema',
    suggerimento: 'Puoi combinare nome, versione e stato, come in «woocommerce 9.8.5 attivo». Per un sito preciso cerca il suo ID, ad esempio #12.',
    opzioni: {
      tutti: 'Tutti i siti', prioritari: 'Con verifiche aperte', attivi: 'Con corrispondenze', dubbi: 'Da verificare',
      inattivi: 'Inattivi o condizionati', errori: 'Errori di sincronizzazione', storici: 'Dati storici',
      parziali: 'Dati mancanti', prova: 'Ambienti di prova', sospesi: 'Siti sospesi'
    },
    ordini: {
      nome: ['Ordina per nome', null],
      priorita: ['Prima le priorità', (a, b) => attivi(b) - attivi(a) || dubbi(b) - dubbi(a) || inattivi(b) - inattivi(a)],
      sync: ['Dati meno recenti', (a, b) => (a.sincronizzato || 0) - (b.sincronizzato || 0)],
      quantita: ['Più componenti', (a, b) => b.componenti - a.componenti]
    },
    indicatori: [
      ['attivi', 'allerta', conta('attivi'), 'Con corrispondenze', 'rosso'],
      ['dubbi', 'verifica', conta('dubbi'), 'Da verificare', 'ambra'],
      avviso ? ['inattivi', 'pausa', conta('inattivi'), 'Inattivi o condizionati', 'neutro'] :
        ['errori', 'rileggi', conta('errori'), 'Errori MainWP', 'neutro'],
      ['storici', 'orologio', conta('storici'), 'Dati storici', 'base']
    ],
    filtra: (v, f, q, esito) => predicati[f](v) && (q.startsWith('#') ? q === '#' + v.id :
      esito || contiene([v.nome, v.id, v.wordpress], q)),
    catalogo: tutti, cercaAltrove: q => window.security.cerca(q)
  })
}

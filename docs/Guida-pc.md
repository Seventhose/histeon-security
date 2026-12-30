# Histeon Security per il computer

Anteprima locale 0.5.0 per Linux e Windows x64. La finestra si apre su dati di esempio. Puoi usarla senza collegare un sito o installare un plugin. Non avvia server e non scarica modelli.

Il codice originale dell’app e del connettore è distribuito con licenza GNU GPL versione 3 o successiva (GPL-3.0-or-later). Nei pacchetti trovi il testo in LICENSE-Histeon.txt. I componenti riutilizzati mantengono le proprie licenze. I sorgenti pubblici sono disponibili su https://github.com/Seventhose/histeon-security.

## Avvio dai sorgenti

Dalla radice del progetto esegui `npm ci`, `npm run esempi` e `npm start`. Se hai già generato gli esempi della 0.5.0 puoi riutilizzarli e saltare il secondo comando. Per la sola riga di comando vedi il [README](../README.md).

## Avvio da un pacchetto preparato in locale

- Su Linux apri Histeon-Security-linux-x64.AppImage. Se il trasferimento ha rimosso il permesso di esecuzione, ripristinalo nelle proprietà del file. Se il sistema non può montare le AppImage, dalla stessa cartella puoi usare il comando seguente.

      ./Histeon-Security-linux-x64.AppImage --appimage-extract-and-run

- Su Windows estrai tutto Histeon-Security-windows-x64.zip. Apri la cartella Histeon Security e avvia Histeon Security.exe. Tieni insieme l’eseguibile, le DLL e le sottocartelle. Non è previsto un programma di installazione. L’anteprima è priva di firma digitale. Confronta l’impronta dello ZIP con SHA256SUMS prima di aprirlo e rispetta le protezioni del sistema.

Per verificare le impronte dalla cartella della consegna su Linux usa `sha256sum -c SHA256SUMS`. Su Windows, nella cartella che contiene lo ZIP, PowerShell può calcolarne l’impronta con `Get-FileHash .\Histeon-Security-windows-x64.zip -Algorithm SHA256`.

## Una prova senza i tuoi dati

1. Scegli **Apri inventario → Inventario o copia MainWP**. Nella cartella **Esempi** apri direttamente **catalogo-di-prova.sql.gz**. Lascia il file compresso. I quattro siti sono inventati, con date storiche e un errore simulato.
2. Premi **Ctrl+K** e scrivi `woocommerce 9.8.5 attivo`. Trovi il negozio con ID 12. Sostituendo `attivo` con `inattivo` trovi la vetrina con ID 13. Puoi salvare un **Rapporto filtrato**.
3. Torna al negozio cercando `#12`. Apri il sito, poi **Confronto → Scegli un JSON** e seleziona **Esempi/negozio-prima.json**. WooCommerce passa da 9.8.4 a 9.8.5 e Contact Form 7 risulta disattivato. Entrambi i cambiamenti sono già nei dati di prova.
4. Torna in **Siti → Confronta copie → Scegli una copia precedente** e apri **Esempi/catalogo-prima.sql.gz**. Il confronto include tutti i siti anche se hai lasciato `#12` nella ricerca. Su cinque ID, tre siti si possono abbinare e due mostrano variazioni. Un sito compare solo prima e uno solo ora.
5. Seleziona **Con versioni inferiori**. Apri la vetrina con ID 13 per vedere le due versioni scese. **Torna alle variazioni** conserva il filtro. **Rapporto filtrato** salva il riepilogo della sola vetrina.

## Apri inventario

1. **Cartella WordPress** funziona su entrambi i sistemi. Seleziona la radice con wp-includes e wp-content. Va bene una copia locale o un volume già montato, preferibilmente in sola lettura. Non servono credenziali WordPress. Non selezionare la singola cartella dei plugin.
2. **Inventario o copia MainWP** apre un JSON di Histeon, le liste JSON di MainWP oppure un database.sql.gz nel formato di MainWP Linux. Un archivio SQL può contenere dati molto riservati. Per spostare i dati fra PC è preferibile esportare il solo inventario del sito.
3. **MainWP Linux** consulta il pannello locale già aperto tramite il client verificato del progetto MainWP Linux. Se non è disponibile, cerca la copia locale più recente. Non avvia il pannello e non chiede ai siti una nuova sincronizzazione. La finestra indica la provenienza e la data disponibile.
4. **Inventario di esempio** torna ai dati dimostrativi. La chiusura dell’app termina la sessione. Per rileggere una fonte reale già selezionata usa il pulsante con la freccia circolare.

Durante la lettura delle copie, la barra mostra la frazione di archivio letta. Per le cartelle appare il numero di intestazioni esaminate. **Annulla** o **Esc** interrompe la lettura e conserva la selezione precedente. Lo stesso accade se il nuovo file è danneggiato o supera i limiti. Nessuna origine si riapre automaticamente all’avvio successivo.

Con **Rileggi** o **Ctrl+R**, se è già aperta una copia compressa, l’app legge il file e ne confronta l’impronta SHA-256 con quella ottenuta all’apertura. Se tutti i byte coincidono, **Copia invariata** indica che puoi continuare sullo stesso elenco. L’app aggiorna l’età delle sincronizzazioni. Se il contenuto è cambiato ricostruisce il catalogo. Il pannello attivo, i JSON e le cartelle vengono letti nuovamente. L’impronta rimane in memoria per la sessione e non certifica l’autenticità della copia.

## Trova un componente su più siti

1. In **Siti** scrivi il nome del sito o il suo ID esatto, ad esempio `#12`. Per cercare un componente, scrivi il suo identificativo, anche in parte. Prova `woocommerce 9.8.5 attivo`. Le tre condizioni devono valere per la stessa voce. La versione numerica deve corrispondere esattamente al testo registrato.
2. Puoi usare anche `plugin`, `tema`, `core`, `inattivo` e `ignoto`. Ad esempio `tema ignoto` trova temi con stato di attivazione sconosciuto. La ricerca considera al massimo 160 caratteri e 12 termini.
3. Premi un contatore per filtrare. Premilo ancora per annullare il filtro. Puoi ordinare per nome, priorità, sincronizzazione meno recente o numero di componenti. Le priorità seguono il numero di corrispondenze, poi le incertezze e gli avvisi inattivi o condizionati. Non sono un punteggio di rischio.
4. Seleziona un sito per aprire la panoramica. Se hai trovato un componente, si apre **Inventario** con le voci corrispondenti. Tornando a **Siti** ritrovi subito i risultati, l’ordinamento e la pagina. La rilettura della fonte ricalcola i risultati sui nuovi dati.

In **Avvisi**, apri una riga per leggere l’intervallo di versioni, il passo suggerito e la fonte. **Copia link alla fonte** mette il collegamento negli appunti, senza aprire il browser. Con più siti, **Verifiche aperte** mostra gli altri casi per quell’avviso nel catalogo, compreso quello selezionato. Rientrano i componenti osservati con corrispondenza, dati incerti o stato inattivo o condizionato. Una voce mancante non viene conteggiata. **Tutti i siti** chiude questa selezione.

## Confronta tutti i siti MainWP

Apri il catalogo attuale tramite **MainWP Linux** o una copia **.sql.gz**. Vai in **Siti → Confronta copie**. Anche con un solo sito puoi usare questa funzione.

- Con **Scegli una copia precedente**, indica un secondo archivio dello stesso pannello. I cambiamenti si leggono dalla copia scelta all’inventario attuale.
- Con **Usa i dati attuali**, conservi il catalogo di partenza nella memoria del PC. Dopo l’intervento e la sincronizzazione in MainWP, premi **Ctrl+R**. Se hai aperto un file, la rilettura usa lo stesso percorso. Se hai due file distinti, usa la prima modalità.
- Il riferimento rimane fermo nella sessione. **Cambia** permette di sostituirlo. **Chiudi confronto**, l’apertura di un’altra origine o la chiusura dell’app lo rimuovono. Da **Siti** puoi rientrare con **Vedi variazioni**. I due elenchi hanno filtri indipendenti.

I contatori indicano siti. La stessa riga può contribuire a più contatori. Le nuove corrispondenze riguardano i 20 avvisi storici e solo componenti osservati in entrambe le letture. Un cambio di attivazione può far emergere una corrispondenza anche con la stessa versione. Cerca per nome del sito attuale o ID, ad esempio `#13`. I siti presenti solo nel riferimento compaiono con il loro ID.

Il confronto richiede lo stesso ID MainWP e lo stesso indirizzo di installazione, inclusi protocollo, porta e percorso. I parametri della richiesta e il frammento sono esclusi. Con **Identità incerta** o date di sincronizzazione invertite il dettaglio resta chiuso. Le date mancanti o future e le variazioni a parità di data richiedono verifica. **Solo prima** e **Solo ora** descrivono i due elenchi. Controlla in MainWP prima di dedurre che un sito o un componente sia stato rimosso.

## Confronta un singolo sito

- **Se hai già un JSON**, apri il sito attuale, scegli **Confronto** e poi **Scegli un JSON**. Seleziona un inventario precedente dello stesso sito. Il JSON minimo non contiene l’indirizzo o la data. Il programma non può confermare da solo l’identità del sito o l’ordine temporale.
- **Per una verifica nella stessa sessione**, apri una fonte reale e scegli **Confronto → Usa i dati attuali**. Dopo una modifica esterna, premi **Rileggi e confronta**. La voce **Rilettura locale** indica a che ora il PC ha riletto i dati. Con MainWP controlla anche la data di sincronizzazione del sito. Per aggiornarla serve il pannello.
- Il confronto abbina il tipo e l’identificativo del componente. Le versioni stabili sono confrontate numericamente. Per esempio 1.10 è successiva a 1.9 e 1.2 equivale a 1.2.0. Una versione superiore non garantisce da sola la correzione di un problema.
- **Ora rilevato** e **Non rilevato ora** segnalano una differenza fra elenchi senza dimostrare un’installazione o una rimozione. Il programma indica un’aggiunta solo se il riferimento è dichiarato completo e una rimozione solo se l’inventario attuale è dichiarato completo. Un identificativo ripetuto richiede verifica.
- La colonna di sinistra descrive il riferimento, quella di destra l’inventario attuale. Se cambia l’esito di un avviso su un componente osservato in entrambi gli inventari, lo vedi sotto la riga. I dati coincidenti possono comunque avere uno stato di attivazione ignoto.
- **Chiudi confronto** elimina il riferimento dalla sessione. Il riferimento si perde anche se cambi sito, apri una nuova origine o chiudi l’app.

## Salva il lavoro

- **Rapporto** salva un testo del singolo sito con i controlli in ordine di priorità e l’eventuale confronto aperto.
- **Rapporto variazioni** elenca ID, stati, conteggi e motivi di verifica per tutti i siti delle due copie. **Rapporto filtrato** comprende solo i risultati dell’elenco corrente su tutte le pagine. Apri un sito abbinato e salva **Rapporto** se ti servono anche i singoli componenti.
- **Rapporto di tutti i siti** comprende l’intero catalogo. **Rapporto filtrato** compare quando hai limitato l’elenco e salva le righe trovate, incluse le pagine successive. Se parti da una scheda, elenca i dettagli di quell’avviso e indica separatamente i conteggi generali.
- Nomi dei siti, indirizzi, testo della ricerca e percorsi locali sono esclusi. Restano ID locali, versioni, date disponibili e identificativi dei componenti. Tieni privati sia i rapporti sia i JSON. Scegli un nome di file nuovo a ogni salvataggio.

Scorciatoie da tastiera

- **Ctrl+O** apre il selettore dell’origine. **Ctrl+R** rilegge quella corrente.
- **Ctrl+K** cerca fra i siti. **Ctrl+F** cerca nell’elenco corrente o apre **Inventario**.
- **Esc** chiude un dialogo o interrompe la lettura.

## Connettore senza plugin

Se non puoi montare la cartella del sito, esegui il file connettore/rileva.php una volta, da terminale, su una macchina che può leggere una copia o i file del sito. Serve PHP 8.1 o successivo. Tieni il file PHP e il risultato fuori dalla radice pubblica. Il connettore non richiede un account amministratore WordPress.

Esempio su Linux, dalla cartella privata del connettore, con un nome di uscita nuovo

    umask 077
    set -C
    php -n rileva.php /percorso/wordpress > inventario.json

Su Windows, dal Prompt dei comandi e con un nome di uscita nuovo

    php -n rileva.php "C:\Percorso\wordpress" > inventario.json

Apri il JSON sul PC di lavoro. Per trasferirlo usa un canale privato. Verifica prima che la generazione sia terminata senza errori. Il connettore non avvia WordPress, non include i file del sito e non consulta il database. Legge la versione del nucleo e i primi 8 KiB delle intestazioni dei plugin e dei temi nelle cartelle standard. Sono fuori ambito mu-plugin, drop-in, percorsi personalizzati e collegamenti. Un file può dichiarare una versione inesatta.

## Lettura dei risultati

- I 20 avvisi inclusi sono un campione storico. La verifica non certifica la sicurezza del sito. Date e versioni vanno confermate rispetto ai bollettini attuali. Le proposte provengono dalle regole e dai risultati già calcolati nel laboratorio. Una persona deve valutarle.
- Una corrispondenza riguarda la versione e le condizioni rilevate. Un componente inattivo può richiedere un aggiornamento. Se manca un dato, la scheda spiega cosa verificare. Da una cartella non si ricava lo stato di attivazione di plugin e temi.
- Oltre 24 ore dall’ultima sincronizzazione, l’app indica che i dati sono storici. Controlla prima gli eventuali errori di MainWP. Il giorno in cui è stata creata una copia non prova l’attualità dei singoli siti.
- Il confronto non protegge le richieste in arrivo. Non vengono installati firewall o patch, non cambiano le impostazioni del sito e non partono richieste verso i domini elencati.

**Esporta JSON** salva un nuovo file del sito selezionato con identificativi dei componenti, versioni, stato ed eventuali requisiti. Non salva il nome del sito, il percorso locale, l’indirizzo o l’ultima sincronizzazione. Annota a parte l’origine e la data. Il file rimane sensibile e non va pubblicato. L’app non sovrascrive i file già esistenti.

Limiti di questa anteprima per origine

- JSON fino a 1 MiB e 2.000 componenti per sito.
- Copia MainWP fino a 200 MiB compressi e 768 MiB decompressi, massimo 1.000 siti e 100.000 componenti complessivi. Una riga può occupare al massimo 8 MiB. Il lettore considera fino a 100.000 righe delle tre tabelle MainWP.
- Nel confronto i limiti valgono per ciascuna copia. Se i due cataloghi non hanno identificativi in comune, l’elenco può contenere fino a 2.000 ID.
- Cartelle standard, fino a 10.000 intestazioni e 2.000 componenti. Apri copie stabili, senza scritture concorrenti.
- Le letture dalla finestra si interrompono dopo 90 secondi. Su Windows scegli un percorso con lettera di unità. Se disponi solo di una cartella di rete, puoi trasferire sul PC il JSON generato dal connettore.

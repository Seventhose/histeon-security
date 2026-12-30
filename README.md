# Histeon Security

Histeon Security legge sul tuo computer gli inventari di WordPress e confronta due copie di MainWP. Puoi vedere su quali siti è cambiata una versione, trovare i componenti attivi e salvare un rapporto dei soli risultati che ti interessano. Funziona su Linux e Windows x64 senza installare un plugin. L’accesso alle origini è in **sola lettura**.

**Anteprima 0.5.0** · Il confronto usa **20 avvisi storici**. Prima di intervenire consulta i bollettini aggiornati del produttore. L’app non applica patch, non filtra il traffico e non certifica la sicurezza del sito.

![Confronto fra due copie di esempio con due siti cambiati e uno con versioni inferiori](docs/variazioni.png)

La 0.5.0 permette di fissare un riferimento per l’intero catalogo. Con **Rileggi**, se l’archivio compresso è invariato, l’app verifica tutti i byte e riusa l’indice in memoria. Trovi le [misure su 100.000 componenti](docs/Prestazioni.md) insieme ai comandi per ripetere la prova.

## Provalo in un minuto

Con Node.js 22.12 o successivo puoi usare il terminale dalla cartella del progetto, senza installare dipendenze.

```sh
node bin/catalogo.mjs --esempio
node scripts/esempi.mjs
node bin/catalogo.mjs --file Esempi/catalogo-di-prova.sql.gz --cerca "woocommerce 9.8.5 attivo"
node bin/catalogo.mjs --file Esempi/catalogo-di-prova.sql.gz --confronta 12 Esempi/negozio-prima.json
node bin/catalogo.mjs --file Esempi/catalogo-di-prova.sql.gz --variazioni Esempi/catalogo-prima.sql.gz
node bin/catalogo.mjs --file Esempi/catalogo-di-prova.sql.gz --rapporto-variazioni Esempi/catalogo-prima.sql.gz
```

La [ricerca](docs/ricerca.png) trova il negozio con ID 12. Il confronto con il JSON mostra l’aggiornamento di WooCommerce e la disattivazione di Contact Form 7. Le due copie includono cinque ID fittizi, di cui tre abbinati. Sulla vetrina con ID 13 trovi due versioni inferiori. Lo script crea la cartella `Esempi` una volta sola.

## Apri la finestra

```sh
npm ci
npm start
```

La preparazione richiede npm e l’accesso alla rete per le dipendenze e il primo avvio di Electron. Dopo la preparazione puoi lavorare offline.

1. In **Apri inventario → Inventario o copia MainWP** apri `Esempi/catalogo-di-prova.sql.gz`.
2. Vai in **Siti → Confronta copie → Scegli una copia precedente** e indica `Esempi/catalogo-prima.sql.gz`.
3. Premi **Con versioni inferiori** e apri la vetrina. **Torna alle variazioni** conserva filtro e pagina. **Rapporto filtrato** raccoglie tutti i risultati del filtro, anche nelle pagine successive.

Per seguire un intervento parti da **Confronta copie → Usa i dati attuali**. Dopo la sincronizzazione in MainWP premi **Ctrl+R**. Il riferimento resta in memoria fino al cambio di origine o alla chiusura del confronto o dell’app.

## Usa i tuoi dati

- Se hai una copia di WordPress sul computer, scegli **Cartella WordPress**.
- Se il sito è su un altro computer, il [connettore PHP da terminale](connettore/rileva.php) produce un inventario JSON senza avviare WordPress. Tienilo fuori dalla radice pubblica insieme al file generato.
- Se usi MainWP, puoi aprire una copia locale nel formato di MainWP Linux oppure i dati JSON supportati. Il programma segnala le sincronizzazioni vecchie o con errori.

La [guida all’uso](docs/Guida-pc.md) descrive i formati, i limiti e il significato dei risultati. Consulta anche [sviluppo e prove](docs/Sviluppo.md) e [segnalazioni riservate](SECURITY.md). In questo repository trovi i sorgenti. Gli archivi di Electron, i modelli e gli eseguibili sono esclusi.

## Licenza e suite

Il codice originale di Histeon Security è distribuito con [GNU GPL versione 3 o successiva](LICENSE) (`GPL-3.0-or-later`). La cornice Carta proviene dal [builder Histeon](https://github.com/Seventhose/histeon). I componenti riutilizzati conservano le rispettive licenze. I caratteri [Bricolage Grotesque](assets/telaio/caratteri/LICENSE-bricolage-grotesque.txt) e [Inter](assets/telaio/caratteri/LICENSE-inter.txt) sono distribuiti con SIL OFL 1.1.

Fanno parte della suite anche il builder e [Histeon Publish](https://github.com/Seventhose/histeon-publish). Per il nome del progetto leggi [TRADEMARKS.md](TRADEMARKS.md).

# Histeon Security

Histeon Security legge sul tuo computer l’inventario di WordPress, confronta due rilevazioni e cerca componenti su più siti. Puoi usarlo su Linux o Windows x64, senza installare un plugin. L’accesso alle origini è in **sola lettura**.

**Anteprima 0.4.1** · Il confronto usa **20 avvisi storici**. Prima di intervenire consulta i bollettini aggiornati del produttore. L’app non applica patch, non filtra il traffico e non certifica la sicurezza del sito.

![Ricerca di WooCommerce fra quattro siti di esempio nella finestra di Histeon Security](docs/ricerca.png)

La 0.4.1 riutilizza le voci identiche all’interno di una lettura, compatta l’indice e ripristina subito i risultati quando torni all’elenco. Se rileggi la fonte, ricalcola le corrispondenze. Trovi le [misure su 100.000 componenti](docs/Prestazioni.md) insieme ai comandi per ripetere la prova.

## Provalo in un minuto

Con Node.js 22.12 o successivo puoi usare il terminale dalla cartella del progetto, senza installare dipendenze.

```sh
node bin/catalogo.mjs --esempio
node scripts/esempi.mjs
node bin/catalogo.mjs --file Esempi/catalogo-di-prova.sql.gz --cerca "woocommerce 9.8.5 attivo"
node bin/catalogo.mjs --file Esempi/catalogo-di-prova.sql.gz --confronta 12 Esempi/negozio-prima.json
```

La ricerca trova il negozio con ID 12. Il confronto mostra l’aggiornamento di WooCommerce e la disattivazione di Contact Form 7. I quattro siti sono inventati. Lo script crea la cartella `Esempi` una volta sola.

## Apri la finestra

```sh
npm ci
npm start
```

La preparazione richiede npm e l’accesso alla rete per le dipendenze e il primo avvio di Electron. Dopo la preparazione puoi lavorare offline. Scegli **Apri inventario → Inventario o copia MainWP** e apri il file compresso appena generato. In **Siti** premi **Ctrl+K** per cercare. In **Confronto** puoi scegliere il JSON precedente.

## Usa i tuoi dati

- Se hai una copia di WordPress sul computer, scegli **Cartella WordPress**.
- Se il sito è su un altro computer, il [connettore PHP da terminale](connettore/rileva.php) produce un inventario JSON senza avviare WordPress. Tienilo fuori dalla radice pubblica insieme al file generato.
- Se usi MainWP, puoi aprire una copia locale nel formato di MainWP Linux oppure i dati JSON supportati. Il programma segnala le sincronizzazioni vecchie o con errori.

La [guida all’uso](docs/Guida-pc.md) descrive i formati, i limiti e il significato dei risultati. Consulta anche [sviluppo e prove](docs/Sviluppo.md) e [segnalazioni riservate](SECURITY.md). In questo repository trovi i sorgenti. Gli archivi di Electron, i modelli e gli eseguibili sono esclusi.

## Licenza e suite

Il codice originale di Histeon Security è distribuito con [GNU GPL versione 3 o successiva](LICENSE) (`GPL-3.0-or-later`). La cornice Carta proviene dal [builder Histeon](https://github.com/Seventhose/histeon). I componenti riutilizzati conservano le rispettive licenze. I caratteri [Bricolage Grotesque](assets/telaio/caratteri/LICENSE-bricolage-grotesque.txt) e [Inter](assets/telaio/caratteri/LICENSE-inter.txt) sono distribuiti con SIL OFL 1.1.

Fanno parte della suite anche il builder e [Histeon Publish](https://github.com/Seventhose/histeon-publish). Per il nome del progetto leggi [TRADEMARKS.md](TRADEMARKS.md).

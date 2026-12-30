# Lavorare sui sorgenti

## Quali strumenti servono

- Per la riga di comando e le prove JavaScript usa Node.js dalla 22.12. Per il connettore occorre PHP CLI dalla 8.1. In ambiente di sviluppo prova la parità fra i due lettori su Linux.
- Per la finestra usa npm e le versioni fissate in [package-lock.json](../package-lock.json). Il primo avvio può scaricare Electron 45.5.0 per il sistema in uso. Il campo `private` evita la pubblicazione accidentale su npm.
- Il codice in `fonti` legge inventari e copie locali. In `motore` trovi normalizzazione, confronto e ricerca. La finestra in `desktop` riceve i riepiloghi e un indice. Il connettore portabile è il solo file `connettore/rileva.php`.
- `dati/avvisi.json` contiene i riferimenti del campione. `dati/azioni.json` e `risultati/consulto.json` contengono indicazioni e risultati storici. Le impronte sono verificate all’apertura. L’app non avvia modelli né interpreta codice proposto da un modello.

## Prove

Dalla radice del progetto, prima di installare qualunque pacchetto, puoi già eseguire le prove seguenti.

```sh
npm test
npm run test:php
npm run esempi
node bin/catalogo.mjs --file Esempi/catalogo-di-prova.sql.gz --rapporto tutti
node bin/catalogo.mjs --file Esempi/catalogo-di-prova.sql.gz --variazioni Esempi/catalogo-prima.sql.gz
node test/cataloghi.mjs --grande
```

La prova PHP usa collegamenti simbolici e fisici in una cartella temporanea. Su Linux con Bubblewrap e gli spazi dei nomi utente disponibili puoi provare i limiti in memoria. Per la finestra prepara le dipendenze con `npm ci` e avvia l’app almeno una volta con `npm start`. Le prove grafiche richiedono anche Xvfb, xauth, fontconfig e le librerie di sistema di Electron. Gli script di isolamento presuppongono una distribuzione con percorsi come quelli di Debian o Ubuntu.

```sh
bash scripts/prova-limiti.sh --estesa
npm run test:pacchetto
bash scripts/prova-desktop.sh
bash scripts/prova-desktop.sh '' durata 30
bash scripts/prova-desktop.sh '' variazioni
```

Il profilo della prova grafica è temporaneo. Il processo di prova gira in uno spazio isolato senza rete e senza accesso alla cartella personale. Non riutilizzare i parametri del test nell’applicazione normale.

## Confronto di più siti

La prova grafica `variazioni` fissa un catalogo di riferimento nella finestra. Alterna 100.000 versioni inferiori, una rilettura invariata, 2.000 ID senza abbinamenti e il ritorno alla copia iniziale. Dopo ciascuna lettura verifica anche gli ID e i conteggi del rapporto esportato.

L’opzione `--variazioni` restituisce un JSON con conteggi e righe per ID. Usa `--rapporto-variazioni` per il testo. Il riferimento dopo l’opzione è sempre un archivio MainWP precedente. L’origine attuale può essere `--file attuale.sql.gz` oppure `--mainwp`. La finestra e il terminale condividono [il confronto](../motore/cataloghi.mjs). L’esempio di carico prova due inventari di 100.000 componenti e un caso con 2.000 ID senza abbinamenti.

Il lettore locale abbina l’ID di MainWP e l’impronta dell’indirizzo di installazione, inclusi schema, porta e percorso. Esclude parametri e frammento. Date invertite o identità dubbie impediscono l’abbinamento. Le righe di un solo inventario rimangono visibili con la loro provenienza. Il rapporto aggregato omette nomi, indirizzi, impronte, identificativi dei componenti e termini di ricerca.

Alla prima apertura di una copia la finestra calcola SHA-256 sugli stessi blocchi compressi mandati al decompressore. In rilettura controlla il contenuto del file, la stabilità del percorso e l’età delle sincronizzazioni. Se il file è invariato riusa l’indice. Quando occorre confrontare nuovi dati il lettore chiede l’indice di riferimento al processo principale solo a lettura avvenuta. Un errore o un annullamento conserva il catalogo aperto.

## MainWP Linux

Puoi sempre scegliere a mano l’archivio `database.sql.gz` di una copia compatibile. Per la lettura automatica su Linux il riferimento è `$HOME/.local/share/mainwp-linux`. Con il pannello già avviato servono il socket `run/mariadb.sock` dello stesso utente e il client atteso in `strumenti/runtime/mariadb-10.11.20-linux-systemd-x86_64/bin/mariadb` sotto quel riferimento.

Il client viene verificato con l’impronta definita in [mainwp.mjs](../fonti/mainwp.mjs). Le selezioni si svolgono in transazioni di sola lettura. Se il pannello non è disponibile, l’app cerca l’ultima copia locale in `snapshot` e controlla i metadati in `info.json`. Per la prova facoltativa `bash scripts/prova-fonti.sh` occorre la distribuzione completa di MariaDB indicata sopra. Il test crea un database temporaneo con dati inventati.

## Costruire e verificare i programmi portabili

Su Linux x64 prepara `npm ci`, Python 3, zip, unzip, diff, binutils, squashfs-tools e ksvgtopng. Procurati gli archivi ufficiali di Electron 45.5.0 per Linux e Windows x64 e gli strumenti AppImage indicati sotto. Tienili separati dai sorgenti tracciati. Gli ZIP sono argomenti del comando e i due strumenti AppImage vanno in `strumenti/runtime` nella radice di questo progetto. Rendi eseguibile appimagetool.

| Ingresso | SHA-256 atteso |
| --- | --- |
| electron-v45.5.0-linux-x64.zip | `36b44cd0c3d355ee74557bea2353e4539f96e1a09733a52a052bd093134a6142` |
| electron-v45.5.0-win32-x64.zip | `20155c8b8aa5b1f575f3757bdf21490e0bac2f19a65a26ce9ba99bcf9f2c69bd` |
| appimagetool-x86_64.AppImage | `ed4ce84f0d9caff66f50bcca6ff6f35aae54ce8135408b3fa33abfc3cb384eb0` |
| runtime-x86_64 | `617aa77314d57c8b8e4fae9c3f0b35af7b30d5529cb69e98f64f92510ed98a46` |

Con gli ZIP nella cartella accanto al progetto scegli una destinazione che ancora non esiste.

```sh
node scripts/pc-pacchetti.mjs ../electron-v45.5.0-linux-x64.zip ../electron-v45.5.0-win32-x64.zip ../pacchetti
node test/pacchetto.mjs ../pacchetti ../electron-v45.5.0-win32-x64.zip
(cd ../pacchetti && sha256sum -c SHA256SUMS)
```

Il controllo esamina gli archivi, i file dell’applicazione e la struttura dell’eseguibile Windows senza avviarlo. I programmi così costruiti servono per prove locali. Una distribuzione richiede anche il collaudo sui sistemi di destinazione e la verifica delle licenze dei componenti inclusi.

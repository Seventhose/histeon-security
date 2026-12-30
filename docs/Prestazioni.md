# Prestazioni della 0.4.1

Il confronto riguarda la [0.4.0](https://github.com/Seventhose/histeon-security/commit/af02e091b9c658b55dcaaeddb11371819f429333) e la 0.4.1. Le prove usano 1.000 siti inventati e 100.000 componenti per catalogo. I risultati sono le mediane di cinque esecuzioni per versione su Linux x64 con Node.js 22.22.1, a ordine alternato. Su un altro computer i tempi possono cambiare.

## Indice e ricerca

Il primo catalogo ripete 400 combinazioni di identificativo, versione e stato. Nel secondo tutte le voci sono diverse, con identificativi di 100 caratteri e versioni lunghe. Ogni esecuzione comprende 120 ricerche, comprese parole assenti, numeri di versione, termini combinati e condizioni che selezionano molti risultati. Le due versioni devono restituire gli stessi siti, nello stesso ordine, con gli stessi conteggi e la stessa prima voce.

| Misura | 0.4.0 | 0.4.1 |
| --- | ---: | ---: |
| Costruzione con voci ripetute | 110 ms | 70 ms |
| Indice serializzato con voci ripetute | 450.410 byte | 243.434 byte |
| 120 ricerche con voci ripetute | 91 ms | 71 ms |
| Costruzione con voci distinte | 451 ms | 171 ms |
| Indice serializzato con voci distinte | 15.477.581 byte | 13.730.927 byte |
| 120 ricerche con voci distinte | 1.059 ms | 522 ms |
| Versione esatta fra voci distinte, mediana di una ricerca | 7,17 ms | 2,22 ms |

La misura riguarda il motore. La preparazione dei dati, la ricostruzione di controllo, la verifica dei risultati e la visualizzazione sono fuori dal cronometro. La dimensione dell’indice è misurata con la serializzazione di V8. Un singolo filtro può avere tempi simili nelle due versioni.

## Memoria dopo la lettura

Una prova separata legge una copia compressa artificiale con 1.000 siti e 100.000 componenti. Dopo la raccolta della memoria inutilizzata, con il catalogo e i riepiloghi ancora aperti, la memoria JavaScript occupata passa da **15,06 a 6,43 MiB**. In entrambe le versioni rimangono accessibili tutte le 100.000 voci. Gli oggetti distinti passano da 100.000 a 2.535. Le voci condivise sono immutabili.

Il dato riguarda la memoria JavaScript in uso a fine lettura. Il picco durante la decompressione e la memoria complessiva della finestra comprendono anche altre allocazioni.

## Ripeti le prove

Da una copia Git con la cronologia del progetto, su Linux con Node.js, Bash e Bubblewrap disponibili, usa una cartella temporanea per i sorgenti di riferimento.

```sh
set -euo pipefail
prima=$(mktemp -d)
git archive af02e091b9c658b55dcaaeddb11371819f429333 -- motore fonti dati risultati | tar -xf - -C "$prima"
bash scripts/misure-indice.sh "$prima" 5
bash scripts/misure-indice.sh "$prima" 5 memoria
```

Ogni programma avvia processi nuovi, genera i dati localmente e scrive i risultati sul terminale. Le prove si interrompono in caso di risultati diversi. Per le altre verifiche consulta la [guida allo sviluppo](Sviluppo.md).

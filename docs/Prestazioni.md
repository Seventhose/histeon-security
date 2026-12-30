# Prestazioni di Histeon Security

## 0.5.0 · Apertura e rilettura di una copia

Abbiamo confrontato la [0.4.1](https://github.com/Seventhose/histeon-security/commit/3cdafed6217d244ecadd8a26015e8d42bf92cdef) e la 0.5.0 su Linux x64 con Electron 45.5.0. Il catalogo sintetico contiene 1.000 siti e 100.000 componenti. I tempi indicano la mediana dal clic fino a due fotogrammi dopo la comparsa delle prime 30 righe. Ogni versione ha aperto sette finestre. In ciascuna abbiamo aperto il file una volta e premuto quattro volte **Rileggi**, lasciandolo inalterato. Abbiamo alternato la versione eseguita per prima.

| Operazione | Prove per versione | 0.4.1 in ms | 0.5.0 in ms | Variazione |
| --- | ---: | ---: | ---: | ---: |
| Apertura del file | 7 | 1.148,30 | 948,70 | −17,4% |
| Rilettura dello stesso file | 28 | 1.010,45 | 335,05 | −66,8% |

La prima apertura comprende la decompressione e la lettura delle tabelle. Durante la lettura la 0.5.0 calcola anche l’impronta dell’archivio. Nella stessa sessione, premendo **Rileggi**, il programma verifica nuovamente tutti i byte. Se l’impronta coincide, può riusare i dati e l’indice in memoria. Se cambia, analizza di nuovo la copia. I tempi dipendono da contenuto, disco e carico del sistema. Le 28 riletture sono raggruppate in sette sessioni.

### Confronto di due cataloghi

Ciascuna copia contiene 1.000 siti e 100.000 componenti. La misura riguarda il calcolo delle variazioni su due indici già in memoria con Node.js 22.22.1. La lettura dei file e la finestra sono escluse. Ogni riga riporta sette prove successive a un primo calcolo di preparazione.

| Identificativi dei plugin | Siti variati | Componenti variati | Mediana in ms | Min–max in ms |
| --- | ---: | ---: | ---: | ---: |
| Ripetuti | 0 | 0 | 17,3 | 12,3–43,5 |
| Ripetuti | 100 | 100 | 35,2 | 29,7–42,3 |
| Ripetuti | 1.000 | 1.000 | 213,2 | 206,1–253,8 |
| Distinti | 0 | 0 | 46,6 | 39,2–59,2 |
| Distinti | 100 | 10.000 | 76,4 | 57,5–84,7 |
| Distinti | 1.000 | 100.000 | 272,9 | 231,3–292,3 |

Con gli identificativi ripetuti cambia solo la versione di WordPress sui siti variati. Con quelli distinti cambiano tutte e cento le versioni su ciascun sito variato. La prova controlla anche il numero di versioni inferiori e di nuove corrispondenze con il campione storico.

### Ripeti le misure della 0.5.0

Usa una copia Git con la cronologia del progetto e l’ambiente Linux indicato nella [guida allo sviluppo](Sviluppo.md). Lo script della finestra stampa cinque misure per avvio. Il primo giro indica l’apertura. I giri dal secondo al quinto indicano le riletture.

```sh
set -euo pipefail
prima=$(mktemp -d)
git archive 3cdafed6217d244ecadd8a26015e8d42bf92cdef -- motore fonti dati risultati desktop assets | tar -xf - -C "$prima"
for giro in 1 2 3 4 5 6 7; do
  if (( giro % 2 )); then versioni=("$prima" ''); else versioni=('' "$prima"); fi
  for versione in "${versioni[@]}"; do
    bash scripts/prova-desktop.sh '' tempi "$versione"
  done
done
node test/tempi-confronto.mjs
```

## 0.4.1 · Indice e memoria

Il confronto riguarda la [0.4.0](https://github.com/Seventhose/histeon-security/commit/af02e091b9c658b55dcaaeddb11371819f429333) e la 0.4.1. Le prove usano 1.000 siti inventati e 100.000 componenti per catalogo. I risultati sono le mediane di cinque esecuzioni per versione su Linux x64 con Node.js 22.22.1, a ordine alternato. Su un altro computer i tempi possono cambiare.

### Indice e ricerca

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

### Memoria dopo la lettura

Una prova separata legge una copia compressa artificiale con 1.000 siti e 100.000 componenti. Dopo la raccolta della memoria inutilizzata, con il catalogo e i riepiloghi ancora aperti, la memoria JavaScript occupata passa da **15,06 a 6,43 MiB**. In entrambe le versioni rimangono accessibili tutte le 100.000 voci. Gli oggetti distinti passano da 100.000 a 2.535. Le voci condivise sono immutabili.

Il dato riguarda la memoria JavaScript in uso a fine lettura. Il picco durante la decompressione e la memoria complessiva della finestra comprendono anche altre allocazioni.

### Ripeti le prove

Da una copia Git con la cronologia del progetto, su Linux con Node.js, Bash e Bubblewrap disponibili, usa una cartella temporanea per i sorgenti di riferimento.

```sh
set -euo pipefail
prima=$(mktemp -d)
git archive af02e091b9c658b55dcaaeddb11371819f429333 -- motore fonti dati risultati | tar -xf - -C "$prima"
bash scripts/misure-indice.sh "$prima" 5
bash scripts/misure-indice.sh "$prima" 5 memoria
```

Ogni programma avvia processi nuovi, genera i dati localmente e scrive i risultati sul terminale. Le prove si interrompono in caso di risultati diversi. Per le altre verifiche consulta la [guida allo sviluppo](Sviluppo.md).

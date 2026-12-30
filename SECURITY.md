# Segnalazioni di sicurezza

Per segnalare un problema riservato, usa **Security → Report a vulnerability** su GitHub se l’opzione è disponibile. In alternativa chiedi un recapito privato con una segnalazione pubblica generica. Aspetta di avere un canale riservato prima di inviare dettagli tecnici.

Indica la versione o il commit, il sistema operativo e il risultato atteso. Prepara un caso minimo con dati inventati. Tieni fuori dalle segnalazioni gli archivi SQL, i dati di accesso, i nomi dei clienti e gli inventari reali.

## Precauzioni per l’anteprima

- Usa copie stabili, preferibilmente montate in sola lettura. Non eseguire il connettore con privilegi superiori a quelli necessari per leggere i file.
- Conserva inventari e rapporti in una cartella privata, separata dai sorgenti. Anche un elenco senza indirizzi può indicare versioni, identificativi e date di sincronizzazione.
- Tratta la copia di MainWP come un backup riservato. L’app ne estrae solo i campi necessari all’inventario. Per trasferire un singolo sito preferisci il JSON.
- Controlla la data dell’ultima sincronizzazione, l’edizione e lo stato del componente. Il campione storico è limitato e può mancare un avviso rilevante.
- Le istruzioni per creare pacchetti locali producono eseguibili privi di firma digitale. Mantieni attive le protezioni del sistema operativo.
- Confronta copie provenienti dallo stesso pannello. Un ID e un indirizzo coincidenti non dimostrano che si tratti della stessa installazione dopo una migrazione o un ripristino. L’impronta della copia permette di riconoscere una rilettura invariata nella sessione e non autentica la fonte.

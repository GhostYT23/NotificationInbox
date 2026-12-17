# Sviluppo e test

[English](../CONTRIBUTING.md) · [Guida in italiano](italiano.md)

NotificationInbox è un plugin indipendente per Vencord. Il file di ingresso è nella radice del repository, che puoi clonare direttamente in `src/userplugins/notificationInbox`. Il plugin carica soltanto i sorgenti e il foglio di stile.

## Come arriva un avviso nell’inbox

1. **Acquisizione** — `index.tsx` ascolta `RPC_NOTIFICATION_CREATE` e gli eventi delle chiamate. Due patch di Vencord osservano il suono della chat selezionata e il percorso dei banner in `NotificationStore`. Conservano il destinatario della chiamata, gli argomenti e il risultato originali. Per i canali in attesa di conferma, il gestore di `MESSAGE_CREATE` filtra gli eventi ricevuti usando i metadati. Verifica idoneità, visibilità, impostazioni di notifica e menzioni. Non legge il testo, non richiede altri messaggi e non cambia lo stato della conferma.
2. **Destinazione** — `capture.ts` ricava titolo, origine, anteprima e identificativi della destinazione. Per gli avvisi generici estrae gli ID dai percorsi dei canali. L’interfaccia costruisce il percorso interno senza aprire direttamente gli URL ricevuti. Per i messaggi con anteprima, `media.ts` classifica gli allegati in base al tipo MIME o all’estensione e raggruppa i tipi nella lingua dell’interfaccia. Verifica che gli avvisi in attesa di conferma non contengano dettagli degli allegati.
3. **Archivio** — `history.ts` inserisce ogni nuovo avviso in cima, elimina i duplicati di messaggi e chiamate tramite ID e mantiene fino a 500 voci per account. Accoda le scritture e impedisce che il caricamento di un account precedente sovrascriva la vista corrente. Le chiavi hanno la forma `NotificationInbox:v1:<accountId>`.
4. **Navigazione** — La finestra usa il sistema di navigazione di Discord. La riga apre il messaggio se è disponibile, mentre **#** omette l’ID del messaggio. Il cestino rimuove una voce locale tramite la sua chiave senza aprire la chat.
5. **Lettura** — Il plugin osserva `ReadStateStore` e confronta `ackMessageId` del canale con gli ID dei messaggi tramite `BigInt`. Non invia conferme di lettura a Discord. Solo le voci dei messaggi partecipano alla sincronizzazione. La preferenza della campanella è salvata in `NotificationInbox:bellHidden:<accountId>` e si azzera al primo nuovo avviso.

## Lingue

L’inglese è la lingua predefinita. Mantieni allineati i dizionari inglese e italiano in `i18n.ts`. TypeScript controlla le chiavi. Usa la lingua del plugin per le etichette, le date, i suggerimenti, i testi per i lettori di schermo e la ricerca. Assegna una chiave di traduzione soltanto al testo generato dal plugin. Mantieni intatti nomi, messaggi e titoli ricevuti da Discord.

La versione 1.0.0 salvava stringhe semplici. La chiave identifica le chiamate anche nello storico, ma altre voci possono contenere testo arbitrario. Conserva queste stringhe senza tentare di dedurne il significato.

## Verifiche ripetibili

Esegui il comando seguente nella radice del plugin con Node.js 24. Usa il supporto nativo per TypeScript e il sistema di test di Node. Non richiede pacchetti aggiuntivi, credenziali Discord o accesso alla rete.

```sh
node --test tests/inbox.test.mjs tests/windows.test.mjs tests/triage.test.mjs
```

I test sostituiscono le dipendenze Vencord con dati e funzioni in memoria. Verificano ordinamento, duplicati, destinazioni non valide, chiamate, reazioni, discussioni, promemoria, anteprime, separazione degli account, limite di voci, cancellazione, errori di scrittura, cambio lingua e compatibilità con lo storico. Non verificano i moduli Webpack del client in esecuzione o i permessi di notifica del sistema operativo.

Per la versione desktop segui le [istruzioni di installazione](italiano.md#installazione). Installa le dipendenze ed esegui questi comandi dalla radice di **Vencord**.

```sh
pnpm test:ts
pnpm build --dev
```

### Script Windows

Dopo le modifiche a sorgenti, CSS o `windows/bridge.template.txt`, esegui `node windows/build.mjs /percorso/Vencord` dalla radice del plugin. Usa esbuild dalle dipendenze di Vencord. Includi nel commit `windows/plugin.txt` e `windows/plugin.sha256`. Il checksum rileva danni accidentali e non autentica lo ZIP.

Il file batch richiama `windows/setup.js` con il motore JScript di Windows. Il codice cerca un solo punto di inserimento prima dell’avvio del gestore dei plugin. La rimozione elimina il blocco delimitato dai marcatori. Mantieni il file di configurazione compatibile con JScript classico.

Abbiamo provato gli aggiornamenti dalla v1.2.0 alla v1.5.0 su tre copie di Vencord, una standard, una con il plugin OrionQuests e una compilata dai sorgenti. Ogni file ripristinato era identico all’originale byte per byte. Altri test coprono più plugin contemporaneamente, codice aggiunto in fondo al file e plugin installati in seguito. Dalla v1.5.1 un checksum rileva modifiche accidentali al blocco di NotificationInbox. Per i blocchi precedenti si controlla solo la struttura. Su Windows i test usano Windows Script Host, ADO e MSXML per leggere un file ASAR di prova e controllare la scrittura in UTF-8. GitHub Actions esegue questa verifica su Windows. I test dei processi simulano Discord. Chiusura e riapertura di Discord su Windows reale restano da verificare.

### Verifica manuale

| Prova | Risultato atteso |
| --- | --- |
| Passa dall’inglese all’italiano e viceversa | Cambiano etichette e date. Le voci e lo stato di lettura restano invariati |
| Ricevi un DM con notifiche attive mentre visualizzi un’altra chat | Una riga e un solo incremento del contatore anche in presenza sia del suono sia del banner |
| Disattiva i banner mantenendo i suoni e ricevi un avviso | La nuova riga ne indica l’origine |
| Clicca una menzione e poi usa **#** su un’altra riga | La prima azione apre il messaggio, la seconda la chat |
| Attiva il filtro degli avvisi da leggere e cerca una parola | Entrambi i filtri si applicano allo stesso elenco |
| Disattiva le anteprime e ricevi un messaggio | La nuova voce non mostra il testo. Le anteprime precedenti restano fino alla cancellazione |
| Riavvia, cambia account e torna al precedente | Ogni account mostra la propria cronologia |
| Annulla lo svuotamento e poi confermalo | L’annullamento conserva le voci. La conferma le elimina per l’account corrente |

### Compatibilità

La versione di riferimento è [Vencord 1.15.22, commit a272554](https://github.com/Vendicated/Vencord/commit/a27255465f7c22389c6347a666dce4d70153e520). Le patch sono state verificate su un modulo di Discord web Stable con dipendenze simulate in 256 combinazioni di impostazioni e stato. Un ambiente di prova separato in Chromium ha verificato l’interfaccia React e IndexedDB con utenti fittizi e navigazione simulata. Da lì provengono le schermate della guida. Queste verifiche sono distinte dai test Node inclusi nel repository. Nessun test ha usato un account Discord reale.

Discord può cambiare nomi degli eventi, dati e gestione dei suoni. Quando aggiorni una patch, controlla che intercetti ancora la chiamata prevista, mantenga il comportamento normale di Discord e produca una sola riga per messaggio. Escludi dal repository i file del client Discord, i messaggi privati, i token e le copie dell’archivio locale.

## Segnalazioni

Indica sistema operativo, versione di Vencord, tipo di avviso, stato della finestra, presenza del suono o del banner e passaggi per riprodurre il problema. Oscura i contenuti personali nelle immagini e nei log. Se modifichi il codice, aggiungi un test mirato quando possibile e descrivi le prove manuali effettuate.

Per aprire una segnalazione usa i [moduli GitHub](https://github.com/GhostYT23/NotificationInbox/issues/new/choose). Trovi esempi nella [guida all’assistenza](../.github/SUPPORT.md#italiano).

### Gestione delle segnalazioni

1. [Controlla le nuove segnalazioni](https://github.com/GhostYT23/NotificationInbox/issues?q=is%3Aissue+is%3Aopen+label%3A%22needs+triage%22). Collega i duplicati alla segnalazione originale e chiudili.
2. Dopo il primo controllo rimuovi `needs triage`. Se manca un dettaglio, chiedilo e applica `needs info` fino alla risposta. Aggiungi `confirmed` quando hai verificato il bug.
3. Collega la correzione alla segnalazione. Indica la prima release che la contiene e come verificarla.

### Classificazione e priorità

[Tutte le etichette](https://github.com/GhostYT23/NotificationInbox/labels) · [Priorità alta](https://github.com/GhostYT23/NotificationInbox/issues?q=is%3Aissue+is%3Aopen+label%3A%22priority%3A+high%22) · [In attesa di dettagli](https://github.com/GhostYT23/NotificationInbox/issues?q=is%3Aissue+is%3Aopen+label%3A%22needs+info%22)

I moduli assegnano il tipo di segnalazione e l’etichetta per l’italiano. All’apertura, il workflow usa i primi due menu per riconoscere area, tipo di installazione e script Windows. Il campo facoltativo **Plugin aggiuntivi** accetta più nomi. Se compilato, aggiunge l’etichetta generica `additional plugins`. Non assegna priorità né chiude segnalazioni. Dopo eventuali modifiche correggi le etichette a mano. Se cambi i campi aggiorna anche lo [script di classificazione](../.github/scripts/triage.mjs).

Scegli una sola priorità dopo aver controllato impatto e riproducibilità.

| Etichetta | Quando usarla |
| --- | --- |
| `priority: critical` | Perdita di dati confermata o avvio di Discord bloccato senza rimedio temporaneo |
| `priority: high` | Funzione essenziale inutilizzabile per molti utenti o regressione importante confermata |
| `priority: normal` | Problema riproducibile con impatto limitato o rimedio temporaneo |
| `priority: low` | Ritocco estetico o miglioramento non bloccante |

Usa `regression` se la funzione era operativa in una versione precedente. Passa da `in progress` a `needs testing` quando la correzione è pronta da provare. Per `upstream` aggiungi il link al problema esterno. Per le vulnerabilità segui le [istruzioni di sicurezza](../.github/SECURITY.md#italiano).

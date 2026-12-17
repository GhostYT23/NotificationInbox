# NotificationInbox

[![Test inbox e moduli](https://github.com/GhostYT23/NotificationInbox/actions/workflows/inbox.yml/badge.svg?branch=main)](https://github.com/GhostYT23/NotificationInbox/actions/workflows/inbox.yml) [![Test Windows](https://github.com/GhostYT23/NotificationInbox/actions/workflows/windows-reader.yml/badge.svg?branch=main)](https://github.com/GhostYT23/NotificationInbox/actions/workflows/windows-reader.yml)

**Hai sentito un ping su Discord ma non sai da dove arriva?** Con NotificationInbox per Vencord puoi cercare nella cronologia locale, aprire il messaggio originale e sincronizzare lo stato di lettura. Disponibile in inglese e italiano. *Di [GhostYT23](https://github.com/GhostYT23)*

**[Scarica v1.5.2 (.zip)](https://github.com/GhostYT23/NotificationInbox/archive/refs/tags/v1.5.2.zip)** · [Installazione](#installazione) · [English](../README.md) · [Test e sviluppo](sviluppo.md) · [Segnala un problema](https://github.com/GhostYT23/NotificationInbox/issues/new/choose) · [MIT](../LICENSE)

**Premi Alt + Maiusc + N** o clicca la campanella sotto Home. Le notifiche più recenti sono in alto, anche se hai sentito solo il suono. La cronologia conserva fino a 500 avvisi per account sul dispositivo.

La lingua predefinita è l’inglese.

**Per passare all’italiano**, apri le impostazioni di Vencord, vai su **Plugin → NotificationInbox → ⚙ → Language**, scegli **Italiano** e salva. La scelta vale solo per questo plugin. Cambiano anche le date, le descrizioni dei pulsanti e le etichette degli avvisi registrati dalla versione 1.1.0. I messaggi, i nomi e i testi forniti da Discord restano nella lingua originale. Alcune voci della versione 1.0.0 conservano le etichette italiane originali.

![Inbox con un avviso NSFW, due foto e un video con didascalia, una GIF e una chiamata.](preview-it.png)

*Anteprima del componente in un ambiente di prova con dati fittizi. Il tema di Discord può modificarne l’aspetto.*

## Installazione

### Windows con Vencord già installato

1. [Scarica lo ZIP](https://github.com/GhostYT23/NotificationInbox/archive/refs/tags/v1.5.2.zip), fai clic destro e scegli **Estrai tutto**. Apri la cartella contenente `INSTALL.cmd` e la sottocartella `windows`. Tienile insieme.
2. **Termina le chiamate e salva il lavoro.** Fai doppio clic su **`INSTALL.cmd`**. Lo script forza la chiusura di Discord e lo riapre. Non servono PowerShell, Git, Node.js o privilegi di amministratore.
3. Premi **Alt + Maiusc + N** in Discord. Se avevi disattivato il plugin, riattivalo nelle impostazioni di Vencord e riavvia Discord.

**Verifica facoltativa.** Lascia aperta la versione di Discord che usi e fai doppio clic su `CHECK.cmd`. Verifica lo stesso checksum SHA-256 di `INSTALL.cmd` e controlla la compatibilità senza chiudere Discord né modificare file. Se vedi `Ready for INSTALL.cmd`, puoi avviare lo script di installazione.

Lo script legge il collegamento di Discord a Vencord. Riconosce la cartella standard in AppData, i sorgenti collegati con `pnpm inject` e i percorsi configurati con `VENCORD_USER_DATA_DIR` o `DISCORD_USER_DATA_DIR`. Se Discord usa una build compilata dai sorgenti, lascia intatta l’eventuale copia in AppData. La riga `source / pnpm inject` indica questa configurazione. Una ricompilazione può rimuovere il plugin. In tal caso esegui di nuovo `INSTALL.cmd` oppure integra il plugin nei sorgenti seguendo la guida sotto.

Prima di chiudere Discord lo script verifica il pacchetto, prepara la modifica e controlla il backup. Modifica solo `dist\renderer.js` nella build in uso. Lascia intatti i backup degli altri plugin, i temi e le impostazioni. Nella cartella di Vencord attiva, i backup sono in `dist.notificationInbox-backup` oppure, per i sorgenti, in `dist\notificationInbox-backup`.

**Usi altri plugin?** Lo script confronta il codice di Vencord prima e dopo la modifica, escludendo solo il blocco di NotificationInbox. Il controllo vale per tutti i plugin, indipendentemente dal nome. Se un plugin cambia la sequenza di avvio di Vencord, lo script potrebbe fermarsi prima di chiudere Discord. In quel caso usa la guida per i sorgenti. Il controllo verifica che il resto del codice rimanga invariato. Due plugin che modificano la stessa funzione di Discord possono comunque entrare in conflitto durante l’uso.

Sono supportate le installazioni riconosciute di Discord Stable, PTB e Canary in `%LOCALAPPDATA%`. Lo script riapre le versioni che erano in esecuzione. Se sono tutte chiuse e ne trova una sola compatibile, la avvia. Se ne trova diverse, apri prima quella che usi. Se un aggiornamento è in corso, attendi e riprova. Per una build non riconosciuta o se Windows Script Host è disabilitato, usa i sorgenti.

### Compilazione dai sorgenti

Alternativa per Windows, macOS e Linux. Usa un solo metodo. Le modifiche al client possono violare i [termini di Discord](https://discord.com/terms).

#### Se compili già Vencord

Dalla cartella principale di Vencord esegui questi comandi una sola volta per installare il plugin.

```sh
git clone https://github.com/GhostYT23/NotificationInbox.git src/userplugins/notificationInbox
pnpm build --dev
```

Se hai già collegato Discord a questa copia dei sorgenti, passa all’[attivazione](#attivazione). Se è il primo collegamento, chiudi Discord anche dall’area di notifica ed esegui `pnpm inject`.

#### Per compilare Vencord per la prima volta

Installa [Git](https://git-scm.com/downloads), [Node.js](https://nodejs.org/) 22 o successivo e [pnpm](https://pnpm.io/installation). Apri un terminale nella cartella in cui vuoi conservare Vencord.

```sh
git clone https://github.com/Vendicated/Vencord.git
cd Vencord
pnpm install --frozen-lockfile
git clone https://github.com/GhostYT23/NotificationInbox.git src/userplugins/notificationInbox
pnpm build --dev
```

Chiudi Discord completamente ed esegui `pnpm inject` dalla stessa cartella. Seleziona la tua installazione di Discord. Conserva la cartella Vencord nella stessa posizione perché il client usa la build locale.

#### Usare lo ZIP per compilare il plugin

Lo [ZIP della release v1.5.2](https://github.com/GhostYT23/NotificationInbox/archive/refs/tags/v1.5.2.zip) contiene la cartella `NotificationInbox-1.5.2`. Sostituisci il comando di clonazione del **plugin** con l’estrazione dello ZIP. Copia la cartella contenente `index.tsx` in `Vencord/src/userplugins/` e chiamala `notificationInbox`. Il percorso corretto è `Vencord/src/userplugins/notificationInbox/index.tsx`. Evita di annidare due cartelle con lo stesso nome. Esegui i passaggi di compilazione e installazione indicati sopra.

#### Attivazione

1. Riapri Discord e vai in **Impostazioni utente → Vencord → Plugin**.
2. Cerca **NotificationInbox**, attivalo e riavvia Discord per applicare le patch.
3. Per provarlo, apri un altro canale e fatti inviare un DM con le notifiche abilitate. Controlla la campanella e clicca la prima riga.

## Come si usa

| Comando | Risultato |
| --- | --- |
| Campanella o **Alt + Maiusc + N** | Apre l’inbox con Discord in primo piano. Il badge conta le voci da leggere. |
| **Nascondi campanella** | La nasconde per questo account fino alla prossima notifica, anche dopo un riavvio. Per ripristinarla prima, premi **Alt + Maiusc + N** e scegli **Mostra campanella**. |
| Cestino a destra della riga | Rimuove solo quella notifica dal dispositivo. Il messaggio su Discord resta nella chat. |
| Clic su una riga | Apre il messaggio, quando ha un ID, oppure la chat o il server. Una chiamata si apre in chat senza rispondere. |
| **#** | Apre solo la chat. Utile se il messaggio è stato eliminato. |
| Cerca / Solo da leggere | Filtra per autore, server, canale, anteprima o stato di lettura. |
| Segna tutte come lette | Aggiorna tutte le voci dell’inbox, comprese quelle nascoste dal filtro. |
| Svuota inbox → Elimina tutto | Cancella la cronologia locale dell’account corrente, anche se è attivo un filtro. |

**L’inbox segue le letture di Discord.** Quando leggi un messaggio in un canale o in una chat privata, il contatore si aggiorna. L’inbox segna come lette le notifiche fino all’ultimo messaggio che Discord indica come letto in quella chat. I messaggi successivi, le chiamate, le reazioni e i promemoria mantengono il proprio stato.

Se Discord non indica fino a dove hai letto, puoi cliccare sulla voce o usare **Segna tutte come lette**. Questo pulsante agisce solo sull’inbox. Se segni una chat come da leggere su Discord, le vecchie notifiche nell’inbox restano lette.

## Quali avvisi raccoglie

- Messaggi che Discord seleziona per le notifiche, inclusi DM, gruppi, menzioni e canali impostati su tutti i messaggi. Comprende il percorso del suono senza banner e il suono dedicato alla chat aperta.
- Chiamate in arrivo che squillano per il tuo account, reazioni notificate, promemoria, nuove discussioni, eventi e altri avvisi per cui il client fornisce una destinazione. Alcuni avvisi sugli amici aprono la sezione Amici.
- La registrazione inizia con il plugin attivo e Discord aperto. Non recupera notifiche precedenti, avvisi ricevuti soltanto sul telefono, eventi bloccati a monte o suoni come ingresso e uscita da una chat vocale.
- Discord può generare un evento anche con audio disattivato. La presenza di una voce non dimostra che dagli altoparlanti sia uscito un suono.

### Allegati

Con **Anteprime delle notifiche** attivo, i nuovi messaggi possono mostrare il tipo e il numero degli allegati accanto al testo. Ad esempio, **Foto ×2 · Video** indica due immagini e un video. L’inbox riconosce anche GIF, file audio, messaggi vocali, PDF, documenti, archivi e adesivi. Puoi cercare **Foto**, **GIF** o **NSFW** nella barra di ricerca.

Il plugin usa i metadati ricevuti da Discord e riconosce anche i singoli link alle GIF di Tenor e Giphy. Se il formato è sconosciuto, mostra **Allegato**. Non scarica i file. Disattivando le anteprime, i nuovi avvisi non conserveranno né il testo né il tipo di allegato.

### Canali con limiti di età

**Avvisi dai canali con limiti di età** è attivo per impostazione predefinita. Se Discord consente l’accesso al tuo account e invia l’evento al client, l’inbox può mostrare server, canale e orario prima che tu prema **Continua**. Vale per le menzioni consentite e i canali impostati su **Tutti i messaggi**. Queste voci aggiornano il contatore senza generare suoni o banner aggiuntivi.

Il badge **NSFW** identifica il canale. **Clicca sulla notifica** per aprire il messaggio e premi **Continua** se Discord lo richiede. Il pulsante **#** apre solo la chat. Prima della conferma l’avviso conserva gli ID necessari alla navigazione, senza mittente, testo o tipo di allegato. Dopo la conferma le nuove notifiche seguono le tue preferenze. Le voci precedenti senza anteprima restano tali. Lo stesso controllo vale per promemoria, reazioni e avvisi generici dei messaggi. In attesa della conferma, il plugin nasconde le vecchie anteprime riservate nella lista e nella ricerca. Per eliminare quelle salvate dalle versioni precedenti, svuota l’inbox.

Sono esclusi canali nascosti o silenziati, mittenti bloccati, messaggi silenziosi, modalità Non disturbare e orari con restrizioni. Puoi disattivare la funzione nelle impostazioni di NotificationInbox.

## Privacy e conservazione

Il plugin salva le ultime **500 voci per account** nel DataStore locale di Vencord, basato su IndexedDB. Conserva orario, stato di lettura, origine, titolo, identificativi per la navigazione e, per impostazione predefinita, un’anteprima di massimo 180 caratteri. Non invia la cronologia a servizi esterni.

Se Discord segnala lo stesso messaggio in più modi, l’inbox mantiene una sola voce con un unico stato di lettura. Dopo la rimozione o lo svuotamento, il plugin ricorda in memoria fino a 500 identificativi di eventi eliminati nella sessione dell’account attivo. Questo elenco impedisce le riconsegne e non contiene il testo eliminato.

Le anteprime possono restare visibili dopo la cancellazione del messaggio originale. Chi ha accesso al profilo locale potrebbe leggerle. Per evitare nuove anteprime, disattiva **Anteprime delle notifiche** nell’ingranaggio di **NotificationInbox**. Per rimuovere quelle esistenti, usa **Svuota inbox**. Disattivare il plugin o uscire dall’account non cancella l’archivio.

## Aggiornamento e rimozione

**Script Windows.** Esegui `INSTALL.cmd` della nuova release per aggiornare il plugin. Ripeti il passaggio se un aggiornamento di Vencord o un altro plugin sostituisce il file. Se il plugin è già aggiornato, Discord resta aperto. Per rimuovere soltanto il plugin fai doppio clic su `UNINSTALL.cmd`. Anche questa operazione riavvia Discord. La cronologia resta sul PC. Usa **Svuota inbox** prima di rimuovere il plugin se vuoi cancellarla.

Se la verifica finale fallisce, lo script tenta il ripristino automatico. Se Discord non si apre più, chiudilo anche dall’area di notifica e copia il file `renderer.js` dal backup indicato dallo script nella cartella `dist` della stessa build di Vencord. Usa solo la copia creata subito prima della modifica e relativa alla stessa versione di Vencord.

Per aggiornare un’installazione fatta con Git, dalla radice di Vencord esegui i comandi seguenti e riavvia Discord.

```sh
git -C src/userplugins/notificationInbox pull --ff-only
pnpm build --dev
```

Se compili dallo ZIP, sostituisci la cartella del plugin e ricompila. Per rimuoverlo, svuota prima l’inbox se vuoi eliminare i dati, disattiva il plugin, sposta la cartella fuori da `src/userplugins`, ricompila e riavvia.

## Risoluzione dei problemi

| Problema | Controllo |
| --- | --- |
| Lo script non trova Vencord | Riavvia Discord dopo gli aggiornamenti, poi avvia `CHECK.cmd`. Se fallisce, indica l’errore nel [modulo per l’installazione](https://github.com/GhostYT23/NotificationInbox/issues/new?template=02-setup-it.yml) oscurando i percorsi personali. |
| «Prevista VBArray» o «VBArray expected» al primo passaggio | Estrai la versione 1.2.1 o successiva in una nuova cartella e avvia il suo `INSTALL.cmd`. Serve il pacchetto completo, incluso `windows/setup.js`. Non occorre disinstallare o ripristinare il backup. |
| Git segnala un errore relativo a SHA-256 | Aggiorna Git oppure usa lo ZIP della release. |
| Il plugin non appare | Su Windows ripeti `INSTALL.cmd` dopo gli aggiornamenti. Se compili dai sorgenti controlla il percorso di `index.tsx` e l’esito di `pnpm build --dev`. Verifica che `pnpm inject` sia stato eseguito dalla stessa copia di Vencord. |
| La campanella è nascosta | Prova **Alt + Maiusc + N** con Discord attivo e disattiva temporaneamente i temi che modificano la barra dei server. |
| Mancano alcuni avvisi | Controlla le impostazioni del canale e riprova dopo un riavvio completo. Gli aggiornamenti di Discord possono cambiare gli eventi interni. |
| La riga non trova il messaggio | Prova **#**. Il messaggio potrebbe essere stato eliminato oppure potresti aver perso l’accesso. |
| Errore dell’archivio | Controlla lo spazio disponibile e i permessi di archiviazione del profilo. Se il caricamento fallisce, lascia Discord aperto. Il plugin riprova e unisce le nuove notifiche alla cronologia salvata. Finché l’archivio non torna disponibile le nuove voci restano in memoria. |

## Assistenza e segnalazioni

[Cerca tra le segnalazioni](https://github.com/GhostYT23/NotificationInbox/issues?q=is%3Aissue) prima di aprirne una nuova. Se trovi lo stesso problema, aggiungi la tua versione ed eventuali nuovi passaggi nella discussione esistente.

[Segnala un bug](https://github.com/GhostYT23/NotificationInbox/issues/new?template=01-bug-it.yml) · [Problemi di installazione](https://github.com/GhostYT23/NotificationInbox/issues/new?template=02-setup-it.yml) · [Proponi una funzione](https://github.com/GhostYT23/NotificationInbox/issues/new?template=03-feature-it.yml) · [Chiedi aiuto](https://github.com/GhostYT23/NotificationInbox/issues/new?template=04-help-it.yml)

[Segnala un errore nella guida o nella traduzione](https://github.com/GhostYT23/NotificationInbox/issues/new?template=05-docs.md) · [Sicurezza](../.github/SECURITY.md#italiano) · [Regole della community](../.github/CODE_OF_CONDUCT.md#italiano) · [Novità](../CHANGELOG.md#italiano)

**Le segnalazioni sono pubbliche.** Oscura nomi utente, token, messaggi privati e percorsi personali nelle schermate e nei testi di errore. [Consigli per le segnalazioni](../.github/SUPPORT.md#italiano)

## Licenza

Il codice originale e la documentazione di NotificationInbox sono distribuiti con [licenza MIT](../LICENSE). Vencord è un progetto separato con [licenza GPL-3.0-or-later](https://github.com/Vendicated/Vencord/blob/main/LICENSE). Questo repository non distribuisce build di Vencord né il codice del client Discord.

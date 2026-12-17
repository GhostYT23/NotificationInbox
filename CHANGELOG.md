# Changelog

[English](#english) · [Italiano](#italiano)

## English

### 1.5.2

- Retry failed history reads and merge buffered alerts before saving. A temporary read error can no longer replace the archive with an empty list.
- Check channel restrictions before reading reminders, reactions and generic message alerts. Hide older restricted previews in the inbox and search while confirmation is pending.
- Combine repeat message deliveries into one entry and keep its read status.
- Suppress repeat deliveries after clearing the inbox during the current account session.
- Use the same SHA-256 verification in `CHECK.cmd` and `INSTALL.cmd`.

### 1.5.1

- Windows setup now checks all surrounding Vencord code without looking for specific plugin names. It accepts larger additions and preserves the order of plugins installed later.
- Setup stops if it detects an ambiguous startup sequence or an edited NotificationInbox block written by v1.5.1.
- Bug and setup forms now separate the Vencord installation method from an optional list of additional plugins.

### 1.5.0

- **Hide bell** removes the bell from the server list until a new notification arrives. Press **Alt + Shift + N** and select **Show bell** to restore it sooner.
- Reading messages directly in Discord now marks the corresponding inbox entries as read, up to the last message Discord reports as read in each chat.
- The trash icon removes one local notification without deleting the Discord message.

### 1.4.0

- Added a searchable **NSFW** badge and instructions for opening messages that require confirmation in Discord.
- Show attachment types and counts alongside captions in new message previews. Search by type in either interface language.
- Added GhostYT23 credits to Windows scripts, the inbox and both guides.

### 1.3.0

- Show the source and time of eligible age-restricted channel alerts before selecting **Continue**. Discord handles access and confirmation as usual.
- Added an optional setting, enabled by default, and tests for permissions, mute settings, mentions, duplicates and preview privacy.

### 1.2.3

- Windows scripts now follow Discord’s active Vencord installation, including verified source checkouts linked with `pnpm inject`.
- Added a read-only `CHECK.cmd` and checks for conflicting builds before replacement.
- Added English and Italian forms for bugs, setup, feature requests and questions.

### 1.2.2

- Aligned the bell with Home and the server icons. The button follows Discord’s server list width, avatar size and row spacing.

### 1.2.1

- Fixed “VBArray expected” during Windows setup and removal. The script now reads the Discord loader through MSXML and still checks the full path to Vencord.
- Added a regression test with a binary loader and a Windows Script Host check for native file handling.

### 1.2.0

- Added `INSTALL.cmd` and `UNINSTALL.cmd` for compatible Windows Vencord installations, including those with extra plugins.
- Added per-change backups, package checks, automatic restart and recovery tests.

### 1.1.0

- English is now the default. Choose **Italiano** in the plugin’s **Language** setting.
- Localized controls, settings, timestamps, screen reader text and built-in alert labels. Search follows the displayed language.
- Preserved existing history, read status and original Discord content.
- Added language and upgrade tests, bilingual guides and a preview for each language.

### 1.0.0

- Added an Italian notification inbox with a server-list bell and **Alt + Shift + N** shortcut.
- Added direct message navigation, a chat-only fallback, search and unread filters.
- Added account-specific local history for 500 entries, optional previews and confirmed clearing.
- Included bilingual setup guides, a simulated UI preview and offline regression tests.

## Italiano

### 1.5.2

- Se la lettura fallisce, il plugin riprova e unisce le notifiche in memoria alla cronologia prima di salvarla. Un errore temporaneo non sovrascrive più l’archivio.
- Il controllo sui canali con limiti di età ora precede la lettura di promemoria, reazioni e notifiche generiche. In attesa della conferma, le vecchie anteprime riservate restano nascoste anche nella ricerca.
- Le notifiche dello stesso messaggio condividono una sola voce e lo stesso stato di lettura.
- Dopo lo svuotamento dell’inbox, il plugin ignora le riconsegne degli eventi eliminati durante la sessione dell’account.
- `CHECK.cmd` e `INSTALL.cmd` eseguono la stessa verifica SHA-256.

### 1.5.1

- Lo script Windows controlla tutto il codice di Vencord esterno al blocco di NotificationInbox, indipendentemente dai nomi dei plugin. Accetta aggiunte più grandi e mantiene l’ordine dei plugin installati in seguito.
- Lo script si ferma se la sequenza di avvio è ambigua o se rileva modifiche al blocco di NotificationInbox creato dalla v1.5.1.
- I moduli per bug e installazione separano il metodo di installazione di Vencord dall’elenco facoltativo dei plugin aggiuntivi.

### 1.5.0

- **Nascondi campanella** la rimuove dalla barra dei server fino alla prossima notifica. Per farla riapparire prima, premi **Alt + Maiusc + N** e scegli **Mostra campanella**.
- Quando leggi i messaggi direttamente in chat, l’inbox segna come lette le notifiche fino all’ultimo messaggio che Discord indica come letto in quella chat.
- Il cestino rimuove una singola notifica dall’inbox. Il messaggio su Discord resta intatto.

### 1.4.0

- Aggiunti il badge **NSFW**, ricercabile nell’inbox, e le istruzioni per aprire i messaggi che richiedono la conferma di Discord.
- Le nuove anteprime mostrano il tipo e il numero degli allegati insieme alla didascalia. Puoi cercare il tipo di allegato nella lingua dell’interfaccia.
- Aggiunti i crediti di GhostYT23 agli script Windows, all’inbox e a entrambe le guide.

### 1.3.0

- L’inbox mostra origine e orario degli avvisi consentiti dai canali con limiti di età prima di premere **Continua**. Discord gestisce accesso e conferma come prima.
- Aggiunta un’opzione attiva per impostazione predefinita e test per permessi, silenziamento, menzioni, duplicati e riservatezza delle anteprime.

### 1.2.3

- Gli script Windows riconoscono la copia di Vencord usata da Discord, inclusi i sorgenti verificati e collegati con `pnpm inject`.
- Aggiunti `CHECK.cmd` per la sola verifica e controlli sulle build in conflitto prima della sostituzione.
- Aggiunti moduli in inglese e italiano per bug, installazione, proposte e domande.

### 1.2.2

- Allineata la campanella con Home e le icone dei server. Il pulsante segue la larghezza della barra, la dimensione delle icone e la spaziatura di Discord.

### 1.2.1

- Corretto l’errore «Prevista VBArray» durante l’installazione e la rimozione su Windows. Lo script legge il file di avvio di Discord con MSXML e continua a verificare il percorso completo di Vencord.
- Aggiunti un test di regressione con un file binario e una prova di lettura e scrittura con Windows Script Host.

### 1.2.0

- Aggiunti `INSTALL.cmd` e `UNINSTALL.cmd` per installazioni Windows compatibili di Vencord, anche con plugin aggiuntivi.
- Aggiunti backup per ogni modifica, verifica del pacchetto, riavvio automatico e test di ripristino.

### 1.1.0

- L’inglese è la lingua predefinita. Seleziona **Italiano** nell’opzione **Language** del plugin.
- Tradotti comandi, impostazioni, date, testi per i lettori di schermo ed etichette degli avvisi. La ricerca usa la lingua visualizzata.
- Conservati cronologia, stato di lettura e contenuti originali di Discord.
- Aggiunti test per le lingue e l’aggiornamento, guide bilingui e una schermata per ogni lingua.

### 1.0.0

- Prima inbox in italiano con campanella nella barra dei server e scorciatoia **Alt + Maiusc + N**.
- Apertura del messaggio o della sola chat, ricerca e filtro per gli avvisi da leggere.
- Cronologia locale di 500 voci per account, anteprime facoltative e conferma della cancellazione.
- Guide di installazione bilingui, anteprima con dati simulati e test automatici offline.

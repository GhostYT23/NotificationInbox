// SPDX-License-Identifier: MIT
// Copyright (c) 2026 GhostYT23

import type { Entry } from "./history";

const en = {
    locale: "en-US",
    description: "See where each notification came from. Click the bell or press Alt + Shift + N.",
    language: "Language",
    languageHelp: "Choose the language for the inbox. Messages keep their original text.",
    restrictedNotices: "Age-restricted channel alerts",
    restrictedHelp: "Show the server and channel for eligible messages before you select Continue. No sender or message preview is saved.",
    previews: "Notification previews",
    previewHelp: "Save up to 180 characters per new notification on this device. Clear the inbox to remove existing previews.",
    inbox: "Notification inbox",
    shortcut: "Alt + Shift + N",
    unread: "unread",
    order: "Newest first",
    search: "Search notifications",
    placeholder: "Search people, servers or messages",
    unreadOnly: "Unread only",
    storageError: "Couldn’t access local storage. Some notifications may be missing.",
    navigationError: "Discord couldn’t open this notification. Try the # button to open the chat.",
    loading: "Loading…",
    empty: "New notifications will appear here.",
    noResults: "No matching notifications.",
    caughtUp: "You’re all caught up.",
    hideBell: "Hide bell",
    showBell: "Show bell",
    hideHint: "Hide the bell until the next notification",
    hiddenHint: "The bell will return with the next notification. Open the inbox with",
    remove: "Remove from inbox",
    openChat: "Open chat only",
    openRestricted: "Click here to open the message. Select Continue if prompted.",
    credit: "By GhostYT23",
    confirm: "Delete all local notifications for this account?",
    cancel: "Cancel",
    deleteAll: "Delete all",
    markRead: "Mark all as read",
    clear: "Clear inbox",
    labels: {
        restricted: "Age-restricted channel",
        message: "Message",
        gif: "GIF",
        photo: "Photo",
        video: "Video",
        audio: "Audio",
        voice: "Voice message",
        pdf: "PDF",
        document: "Document",
        archive: "Archive",
        attachment: "Attachment",
        sticker: "Sticker",
        call: "Incoming call",
        reaction: "Reaction",
        reminder: "Reminder",
        thread: "New thread",
        stage: "Stage is live",
        invite: "Invitation to speak",
        activity: "Activity",
        notification: "Notification",
        event: "Event started",
        friends: "Friends",
        group: "Group"
    }
};

const it: typeof en = {
    locale: "it-IT",
    description: "Scopri da dove arriva ogni notifica. Clicca la campanella o premi Alt + Maiusc + N.",
    language: "Lingua",
    languageHelp: "Scegli la lingua dell’inbox. I messaggi mantengono il testo originale.",
    restrictedNotices: "Avvisi dai canali con limiti di età",
    restrictedHelp: "Mostra server e canale per gli avvisi consentiti prima di premere Continua. Non salva il mittente o il testo.",
    previews: "Anteprime delle notifiche",
    previewHelp: "Salva sul dispositivo fino a 180 caratteri per ogni nuovo avviso. Svuota l’inbox per eliminare le anteprime precedenti.",
    inbox: "Inbox notifiche",
    shortcut: "Alt + Maiusc + N",
    unread: "da leggere",
    order: "Più recenti in alto",
    search: "Cerca nelle notifiche",
    placeholder: "Cerca persona, server o messaggio",
    unreadOnly: "Solo da leggere",
    storageError: "Problema con l’archivio locale. La cronologia potrebbe essere incompleta.",
    navigationError: "Discord non ha aperto la notifica. Prova il pulsante # per aprire la chat.",
    loading: "Caricamento…",
    empty: "Le nuove notifiche compariranno qui.",
    noResults: "Nessun risultato.",
    caughtUp: "Hai letto tutto.",
    hideBell: "Nascondi campanella",
    showBell: "Mostra campanella",
    hideHint: "Nascondi la campanella fino alla prossima notifica",
    hiddenHint: "La campanella tornerà alla prossima notifica. Apri l’inbox con",
    remove: "Rimuovi dall’inbox",
    openChat: "Apri solo la chat",
    openRestricted: "Clicca qui per aprire il messaggio. Se richiesto, premi Continua.",
    credit: "Di GhostYT23",
    confirm: "Eliminare tutte le notifiche locali di questo account?",
    cancel: "Annulla",
    deleteAll: "Elimina tutto",
    markRead: "Segna tutte come lette",
    clear: "Svuota inbox",
    labels: {
        restricted: "Canale con limiti di età",
        message: "Messaggio",
        gif: "GIF",
        photo: "Foto",
        video: "Video",
        audio: "Audio",
        voice: "Messaggio vocale",
        pdf: "PDF",
        document: "Documento",
        archive: "Archivio",
        attachment: "Allegato",
        sticker: "Adesivo",
        call: "Chiamata in arrivo",
        reaction: "Reazione",
        reminder: "Promemoria",
        thread: "Nuova discussione",
        stage: "Palco in diretta",
        invite: "Invito a parlare",
        activity: "Attività",
        notification: "Notifica",
        event: "Evento iniziato",
        friends: "Amici",
        group: "Gruppo"
    }
};

export type Label = keyof typeof en.labels;

export function strings(language?: string) {
    return language === "it" ? it : en;
}

// Only translate labels generated by the plugin. Never match against user text.
export function localize(entry: Entry, labels: typeof en.labels): Entry {
    const titleKey = entry.titleKey ?? (entry.key.startsWith("call:") ? "call" : undefined);
    return {
        ...entry,
        title: titleKey ? labels[titleKey] : entry.title,
        preview: entry.previewKey ? labels[entry.previewKey] : entry.preview,
        source: entry.sourceKey ? labels[entry.sourceKey] : entry.source
    };
}

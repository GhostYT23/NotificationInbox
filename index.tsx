// SPDX-License-Identifier: MIT
// Copyright (c) 2026 GhostYT23

import "./style.css";

import { addServerListElement, removeServerListElement, ServerListRenderPosition } from "@api/ServerList";
import ErrorBoundary from "@components/ErrorBoundary";
import definePlugin from "@utils/types";
import { RenderModalProps } from "@vencord/discord-types";
import { closeModal, Modal, NavigationRouter, openModal, React, UserStore, useState } from "@webpack/common";

import { capture, settings } from "./capture";
import { activate, clearHistory, Entry, markRead, useHistory } from "./history";

const modalKey = "vc-notification-inbox";
const stamp = new Intl.DateTimeFormat("it-IT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });

function openInbox() {
    if (!UserStore.getCurrentUser()) return;
    openModal(props => <Inbox {...props} />, { modalKey });
}

function shortcut(e: KeyboardEvent) {
    if (e.repeat || e.isComposing || e.defaultPrevented || e.ctrlKey || e.metaKey || !e.altKey || !e.shiftKey || e.code !== "KeyN") return;
    e.preventDefault();
    openInbox();
}

const InboxButton = ErrorBoundary.wrap(() => {
    const { items } = useHistory();
    const count = items.filter(e => !e.read).length;
    return (
        <div className="vc-ni-anchor">
            <button type="button" className="vc-ni-bell" aria-label={`Inbox notifiche, ${count} da leggere`} title="Inbox notifiche · Alt + Maiusc + N" onClick={openInbox}>
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 10a7 7 0 1 1 14 0c0 3 1 5 2 7H3c1-2 2-4 2-7ZM10 20a2.5 2.5 0 0 0 4 0" />
                </svg>
                {count > 0 && <span>{count > 99 ? "99+" : count}</span>}
            </button>
        </div>
    );
}, { noop: true });

const Inbox = ErrorBoundary.wrap((props: RenderModalProps) => {
    const { items, loading, error, account } = useHistory();
    const [query, setQuery] = useState("");
    const [unread, setUnread] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const [failed, setFailed] = useState(false);
    const needle = query.trim().toLowerCase();
    const filtered = items.filter(e => (!unread || !e.read) && (!needle || [e.title, e.source, e.preview].some(s => s.toLowerCase().includes(needle))));
    const count = items.filter(e => !e.read).length;

    function go(entry: Entry, channelOnly = false) {
        if (account !== UserStore.getCurrentUser()?.id) return;
        const { guildId, channelId, messageId } = entry;
        try {
            if (channelId) {
                const suffix = !channelOnly && messageId ? "/" + messageId : "";
                NavigationRouter.transitionTo(`/channels/${guildId}/${channelId}${suffix}`);
            } else {
                NavigationRouter.transitionToGuild(guildId);
            }
            markRead(entry.key);
            props.onClose();
        } catch {
            setFailed(true);
        }
    }

    return (
        <Modal {...props} size="lg" title="Inbox notifiche" subtitle={`${count} da leggere · Più recenti in alto`}>
            <div className="vc-ni">
                <div className="vc-ni-tools">
                    <input type="search" aria-label="Cerca nelle notifiche" placeholder="Cerca persona, server o messaggio" value={query} onChange={e => setQuery(e.target.value)} />
                    <button type="button" aria-pressed={unread} onClick={() => setUnread(!unread)}>Solo da leggere</button>
                </div>
                {error && <div role="alert">Problema con l’archivio locale. La cronologia potrebbe essere incompleta.</div>}
                {failed && <div role="alert">Discord non ha aperto la destinazione. Prova il pulsante del canale.</div>}
                <div className="vc-ni-list">
                    {!filtered.length && <div className="vc-ni-empty">
                        {loading ? "Caricamento…" : !items.length ? "Le nuove notifiche compariranno qui." : needle ? "Nessun risultato." : "Hai letto tutto."}
                    </div>}
                    {filtered.map(e => (
                        <div key={e.key} className="vc-ni-row" data-new={!e.read}>
                            <button type="button" className="vc-ni-entry" onClick={() => go(e)}>
                                <span className="vc-ni-line">
                                    <strong dir="auto">{e.title}</strong>
                                    <time title={new Date(e.time).toLocaleString("it-IT")}>{stamp.format(e.time)}</time>
                                </span>
                                <span className="vc-ni-source" dir="auto">{e.source}</span>
                                {e.preview && <span className="vc-ni-preview" dir="auto">{e.preview}</span>}
                            </button>
                            {e.messageId && <button type="button" className="vc-ni-channel" title="Apri solo la chat" aria-label={`Apri solo la chat · ${e.source}`} onClick={() => go(e, true)}>#</button>}
                        </div>
                    ))}
                </div>
                <div className="vc-ni-tools vc-ni-footer">
                    {confirm ? <>
                        <span>Eliminare tutta la cronologia locale?</span>
                        <button type="button" onClick={() => setConfirm(false)}>Annulla</button>
                        <button type="button" className="vc-ni-danger" onClick={() => { clearHistory(); setConfirm(false); }}>Elimina tutto</button>
                    </> : <>
                        <button type="button" disabled={!count || loading} onClick={() => markRead()}>Segna tutte come lette</button>
                        <button type="button" disabled={!items.length || loading} onClick={() => setConfirm(true)}>Svuota inbox</button>
                    </>}
                </div>
            </div>
        </Modal>
    );
}, { noop: false });

function syncAccount() {
    void activate(UserStore.getCurrentUser()?.id ?? "");
}

export default definePlugin({
    name: "NotificationInbox",
    description: "Raccoglie le notifiche in ordine di arrivo. Apri la campanella o premi Alt + Maiusc + N.",
    authors: [{ name: "GhostYT23", id: 0n }],
    tags: ["Notifications"],
    dependencies: ["ServerListAPI"],
    settings,
    patches: [{
        find: '"NotificationStore"',
        replacement: [
            {
                // The selected chat can play its own sound without sending an RPC notification.
                match: /(\i\.\i)(?=\.playNotificationSound\("message3")/,
                replace: "($self.capture(arguments[0]),$1)"
            },
            {
                // Observe events only after Discord's filters. Keep the receiver and arguments intact.
                match: /(\i\.\i)(?=\.showNotification\()/g,
                replace: "($self.capture(arguments[0]),$1)"
            }
        ]
    }],
    capture,
    flux: {
        RPC_NOTIFICATION_CREATE: capture,
        CALL_CREATE: capture,
        CALL_UPDATE: capture,
        CONNECTION_OPEN: syncAccount,
        LOGOUT() {
            void activate("");
            closeModal(modalKey);
        }
    },
    start() {
        syncAccount();
        addServerListElement(ServerListRenderPosition.Above, InboxButton);
        document.addEventListener("keydown", shortcut);
    },
    stop() {
        document.removeEventListener("keydown", shortcut);
        removeServerListElement(ServerListRenderPosition.Above, InboxButton);
        closeModal(modalKey);
        void activate("");
    }
});

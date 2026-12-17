// SPDX-License-Identifier: MIT
// Copyright (c) 2026 GhostYT23

import "./style.css";

import { addServerListElement, removeServerListElement, ServerListRenderPosition } from "@api/ServerList";
import ErrorBoundary from "@components/ErrorBoundary";
import definePlugin from "@utils/types";
import { RenderModalProps } from "@vencord/discord-types";
import { closeModal, Modal, NavigationRouter, openModal, React, ReadStateStore, UserStore, useState } from "@webpack/common";

import { capture, captureRestricted, currentStrings, forDisplay, settings } from "./capture";
import { activate, clearHistory, Entry, markRead, removeEntry, setBellHidden, syncReads, useHistory } from "./history";
import { localize, strings } from "./i18n";
import { mediaSummary } from "./media";

const modalKey = "vc-notification-inbox";
const timestampOptions = { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" } as const;

function useStrings() {
    return strings(settings.use(["language"]).language);
}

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
    const t = useStrings();
    const { items, bellHidden, loading, error } = useHistory();
    if (bellHidden || (loading && !error)) return null;
    const count = items.filter(e => !e.read).length;
    return (
        <div className="vc-ni-anchor">
            <button type="button" className="vc-ni-bell" aria-label={`${t.inbox}, ${count} ${t.unread}`} title={`${t.inbox} · ${t.shortcut}`} onClick={openInbox}>
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 10a7 7 0 1 1 14 0c0 3 1 5 2 7H3c1-2 2-4 2-7ZM10 20a2.5 2.5 0 0 0 4 0" />
                </svg>
                {count > 0 && <span>{count > 99 ? "99+" : count}</span>}
            </button>
        </div>
    );
}, { noop: true });

const Inbox = ErrorBoundary.wrap((props: RenderModalProps) => {
    const t = useStrings();
    const stamp = React.useMemo(() => new Intl.DateTimeFormat(t.locale, timestampOptions), [t]);
    const history = useHistory();
    const { loading, error, account, bellHidden } = history;
    const items = React.useMemo(() => history.items.map(forDisplay).map(e => ({
        ...localize(e, t.labels),
        nsfw: e.nsfw || e.titleKey === "restricted",
        mediaText: mediaSummary(e.media, t.labels)
    })), [history.items, t]);
    const [query, setQuery] = useState("");
    const [unread, setUnread] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const [failed, setFailed] = useState(false);
    const needle = query.trim().toLowerCase();
    const filtered = items.filter(e => (!unread || !e.read) && (!needle || [e.title, e.source, e.preview, e.mediaText, e.nsfw ? "NSFW" : ""].some(s => s.toLowerCase().includes(needle))));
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
        <Modal {...props} size="lg" title={t.inbox} subtitle={`${count} ${t.unread} · ${t.order}`}>
            <div className="vc-ni" lang={t.locale}>
                <div className="vc-ni-tools">
                    <input type="search" aria-label={t.search} placeholder={t.placeholder} value={query} onChange={e => setQuery(e.target.value)} />
                    <button type="button" aria-pressed={unread} onClick={() => setUnread(!unread)}>{t.unreadOnly}</button>
                    <button type="button" className="vc-ni-toggle" disabled={loading} title={bellHidden ? t.showBell : t.hideHint} onClick={() => setBellHidden(!bellHidden)}>
                        {bellHidden ? t.showBell : t.hideBell}
                    </button>
                </div>
                {bellHidden && <div role="status" className="vc-ni-hidden">{t.hiddenHint} <kbd>{t.shortcut}</kbd></div>}
                {error && <div role="alert">{t.storageError}</div>}
                {failed && <div role="alert">{t.navigationError}</div>}
                <div className="vc-ni-list">
                    {!filtered.length && <div className="vc-ni-empty">
                        {loading ? t.loading : !items.length ? t.empty : needle ? t.noResults : t.caughtUp}
                    </div>}
                    {filtered.map(e => (
                        <div key={e.key} className="vc-ni-row" data-new={!e.read}>
                            <button type="button" className="vc-ni-entry" onClick={() => go(e)}>
                                <span className="vc-ni-line">
                                    <span className="vc-ni-heading">
                                        {e.nsfw && <span className="vc-ni-nsfw">NSFW</span>}
                                        <strong dir="auto">{e.title}</strong>
                                    </span>
                                    <time title={new Date(e.time).toLocaleString(t.locale)}>{stamp.format(e.time)}</time>
                                </span>
                                <span className="vc-ni-source" dir="auto">{e.source}</span>
                                {e.titleKey === "restricted" && <span className="vc-ni-open">{t.openRestricted}</span>}
                                {e.mediaText && <span className="vc-ni-media">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                                        <path d="M21 11.5 12 20.5a6.36 6.36 0 0 1-9-9l9-9a4.24 4.24 0 0 1 6 6l-9 9a2.12 2.12 0 0 1-3-3l8-8" />
                                    </svg>
                                    {e.mediaText}
                                </span>}
                                {e.preview && <span className="vc-ni-preview" dir="auto">{e.preview}</span>}
                            </button>
                            {e.messageId && <button type="button" className="vc-ni-channel" title={t.openChat} aria-label={`${t.openChat} · ${e.source}`} onClick={() => go(e, true)}>#</button>}
                            <button type="button" className="vc-ni-remove" disabled={loading} title={t.remove} aria-label={`${t.remove} · ${e.title} · ${e.source}`} onClick={() => removeEntry(e.key)}>
                                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7" />
                                </svg>
                            </button>
                        </div>
                    ))}
                </div>
                <div className="vc-ni-tools vc-ni-footer">
                    {confirm ? <>
                        <span>{t.confirm}</span>
                        <button type="button" onClick={() => setConfirm(false)}>{t.cancel}</button>
                        <button type="button" className="vc-ni-danger" onClick={() => { clearHistory(); setConfirm(false); }}>{t.deleteAll}</button>
                    </> : <>
                        <button type="button" disabled={!count || loading} onClick={() => markRead()}>{t.markRead}</button>
                        <span className="vc-ni-credit">{t.credit}</span>
                        <button type="button" disabled={!items.length || loading} onClick={() => setConfirm(true)}>{t.clear}</button>
                    </>}
                </div>
            </div>
        </Modal>
    );
}, { noop: false });

let observedStore: typeof ReadStateStore | undefined;
let readTimer: ReturnType<typeof setTimeout> | undefined;

// Coalesce bursts of store updates without delaying the first change indefinitely.
function scheduleReadSync() {
    if (readTimer != null) return;
    readTimer = setTimeout(() => {
        readTimer = undefined;
        syncReads();
    }, 100);
}

function stopReadSync() {
    observedStore?.removeChangeListener(scheduleReadSync);
    observedStore = undefined;
    clearTimeout(readTimer);
    readTimer = undefined;
}

function syncAccount() {
    if (ReadStateStore !== observedStore) {
        stopReadSync();
        if (typeof ReadStateStore?.addChangeListener === "function") {
            observedStore = ReadStateStore;
            observedStore.addChangeListener(scheduleReadSync);
        }
    }
    void activate(UserStore.getCurrentUser()?.id ?? "").then(syncReads);
}

export default definePlugin({
    name: "NotificationInbox",
    get description() { return currentStrings().description; },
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
        MESSAGE_CREATE: captureRestricted,
        RPC_NOTIFICATION_CREATE: capture,
        CALL_CREATE: capture,
        CALL_UPDATE: capture,
        CONNECTION_OPEN: syncAccount,
        LOGOUT() {
            stopReadSync();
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
        stopReadSync();
        document.removeEventListener("keydown", shortcut);
        removeServerListElement(ServerListRenderPosition.Above, InboxButton);
        closeModal(modalKey);
        void activate("");
    }
});

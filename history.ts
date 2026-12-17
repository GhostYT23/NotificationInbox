// SPDX-License-Identifier: MIT
// Copyright (c) 2026 GhostYT23

import * as DataStore from "@api/DataStore";
import { React } from "@webpack/common";

import type { Label } from "./i18n";
import type { MediaKind } from "./media";

export interface Entry {
    key: string;
    time: number;
    read: boolean;
    guildId: string;
    channelId?: string;
    messageId?: string;
    source: string;
    title: string;
    preview: string;
    nsfw?: boolean;
    media?: MediaKind[];
    titleKey?: Label;
    previewKey?: Label;
    sourceKey?: Label;
}

const limit = 500;
const listeners = new Set<() => void>();
let state = { account: "", items: [] as Entry[], loading: false, error: false };
let generation = 0;
let writes = Promise.resolve();

function publish(change: Partial<typeof state>) {
    state = { ...state, ...change };
    for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function useHistory() {
    return React.useSyncExternalStore(subscribe, () => state);
}

function storageKey(account: string) {
    return "NotificationInbox:v1:" + account;
}

function merge(recent: Entry[], old: Entry[] = []) {
    const ids = new Set(recent.map(e => e.key));
    return [...recent, ...old.filter(e => !ids.has(e.key))].slice(0, limit);
}

function save(leaving = false) {
    const { account, items, loading } = state;
    if (!account || (loading && !leaving)) return;
    const token = generation;
    writes = writes.then(async () => {
        try {
            if (loading) {
                await DataStore.update<Entry[]>(storageKey(account), old => merge(items, old));
            } else {
                await DataStore.set(storageKey(account), items);
            }
            if (token === generation && state.error) publish({ error: false });
        } catch {
            if (token === generation) publish({ error: true });
        }
    });
}

export async function activate(account: string) {
    if (account === state.account) return;
    if (state.loading && state.items.length) save(true);
    const token = ++generation;
    publish({ account, loading: !!account, items: [], error: false });
    if (!account) return;

    try {
        await writes;
        const old = await DataStore.get<Entry[]>(storageKey(account)) ?? [];
        if (token !== generation) return;
        const pending = state.items;
        publish({ items: merge(pending, old), loading: false });
        if (pending.length) save();
    } catch {
        if (token === generation) publish({ error: true, loading: false });
    }
}

export function add(entry: Entry) {
    if (!state.account || state.items.some(e => e.key === entry.key)) return;
    publish({ items: [entry, ...state.items.slice(0, limit - 1)] });
    save();
}

export function markRead(key?: string) {
    publish({ items: state.items.map(e => !e.read && (!key || e.key === key) ? { ...e, read: true } : e) });
    save();
}

export function clearHistory() {
    publish({ items: [] });
    save();
}

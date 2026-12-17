// SPDX-License-Identifier: MIT
// Copyright (c) 2026 GhostYT23

import * as DataStore from "@api/DataStore";
import { React, ReadStateStore, UserStore } from "@webpack/common";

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
    generic?: boolean;
    nsfw?: boolean;
    media?: MediaKind[];
    titleKey?: Label;
    previewKey?: Label;
    sourceKey?: Label;
}

const limit = 500;
const listeners = new Set<() => void>();
const removed = new Set<string>();
let state = { bellHidden: false, account: "", items: [] as Entry[], loading: false, error: false };
let generation = 0;
let writes = Promise.resolve();
let retry: ReturnType<typeof setTimeout> | undefined;
const retryDelay = 1000;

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

function bellKey(account: string) {
    return "NotificationInbox:bellHidden:" + account;
}

function merge(recent: Entry[], old: Entry[] = []) {
    const ids = new Set(recent.map(e => e.key));
    return [...recent, ...old.filter(e => !ids.has(e.key))].slice(0, limit);
}

function save(leaving = false) {
    const { account, items, loading, bellHidden } = state;
    if (!account || (loading && !leaving)) return;
    const token = generation;
    writes = writes.then(async () => {
        try {
            if (loading) {
                await DataStore.update<Entry[]>(storageKey(account), old => merge(items, old));
                await DataStore.set(bellKey(account), false);
            } else {
                await DataStore.setMany([[storageKey(account), items], [bellKey(account), bellHidden]]);
            }
            if (token === generation && state.error) publish({ error: false });
        } catch {
            if (token === generation) publish({ error: true });
        }
    });
}

export async function activate(account: string) {
    if (account === state.account) {
        if (retry != null) {
            clearTimeout(retry);
            retry = undefined;
            await loadHistory(account, generation, retryDelay);
        }
        return;
    }
    clearTimeout(retry);
    retry = undefined;
    if (state.loading && state.items.length) save(true);
    const token = ++generation;
    removed.clear();
    publish({ account, bellHidden: false, loading: !!account, items: [], error: false });
    if (account) await loadHistory(account, token, retryDelay);
}

async function loadHistory(account: string, token: number, delay: number) {
    try {
        await writes;
        if (token !== generation) return;
        const [old = [], hidden] = await Promise.all([
            DataStore.get<Entry[]>(storageKey(account)),
            DataStore.get<boolean>(bellKey(account))
        ]);
        if (token !== generation) return;
        const known = new Set(old.map(e => e.key));
        const pending = state.items.filter(e => !known.has(e.key));
        const items = merge(pending, old);
        const synced = applyReads(items);
        publish({ items: synced, bellHidden: hidden === true && !pending.length, loading: false, error: false });
        if (pending.length || synced !== items) save();
    } catch {
        if (token !== generation) return;
        // A failed read is not an empty archive. Keep buffering in memory and
        // prevent snapshot writes until we can merge with the existing rows.
        publish({ error: true });
        retry = setTimeout(() => {
            retry = undefined;
            if (token === generation) void loadHistory(account, token, Math.min(delay * 2, 30000));
        }, delay);
    }
}

export function add(entry: Entry) {
    if (!state.account || removed.has(entry.key)) return;
    const existing = state.items.find(e => e.key === entry.key);
    if (existing) {
        // A generic desktop alert can arrive before the full message. Enrich
        // that row in place without waking the bell or resetting its timestamp.
        if (existing.generic && !entry.generic && existing.channelId === entry.channelId) {
            const updated = { ...entry, time: existing.time, read: existing.read };
            publish({ items: state.items.map(e => e === existing ? updated : e) });
            save();
        }
        return;
    }
    publish({ bellHidden: false, items: [...applyReads([entry]), ...state.items.slice(0, limit - 1)] });
    save();
}

// Only Discord's per-channel read cursor counts. Other alerts can reference an
// old message (e.g. a reaction) without being read themselves.
function applyReads(items: Entry[]) {
    if (!ReadStateStore?.ackMessageId || UserStore.getCurrentUser()?.id !== state.account) return items;
    const cursors = new Map<string, string | null>();
    let result = items;
    for (const [index, entry] of items.entries()) {
        const { read, channelId, messageId, key } = entry;
        if (read || !channelId || !messageId || key !== "message:" + messageId || !/^\d{1,20}$/.test(messageId)) continue;
        if (!cursors.has(channelId)) {
            try {
                cursors.set(channelId, ReadStateStore.ackMessageId(channelId));
            } catch {
                // A missing channel or unavailable store leaves the entry unchanged.
                cursors.set(channelId, null);
            }
        }
        const cursor = cursors.get(channelId);
        if (typeof cursor !== "string" || !/^\d{1,20}$/.test(cursor) || BigInt(cursor) < BigInt(messageId)) continue;
        if (result === items) result = items.slice();
        result[index] = { ...entry, read: true };
    }
    return result;
}

export function syncReads() {
    if (state.loading || !state.account) return;
    const items = applyReads(state.items);
    if (items === state.items) return;
    publish({ items });
    save();
}

export function setBellHidden(hidden: boolean) {
    if (state.loading || !state.account || state.account !== UserStore.getCurrentUser()?.id) return;
    publish({ bellHidden: hidden });
    save();
}

export function removeEntry(key: string) {
    if (state.loading || !state.account || state.account !== UserStore.getCurrentUser()?.id) return;
    const items = state.items.filter(entry => entry.key !== key);
    if (items.length === state.items.length) return;
    rememberRemoval(key);
    publish({ items });
    save();
}

// Keep only recent event keys in memory, never previews or deleted entries.
function rememberRemoval(key: string) {
    if (removed.size >= limit) removed.delete(removed.values().next().value!);
    removed.add(key);
}

export function markRead(key?: string) {
    if (!state.account || state.account !== UserStore.getCurrentUser()?.id || (state.loading && !key)) return;
    publish({ items: state.items.map(e => !e.read && (!key || e.key === key) ? { ...e, read: true } : e) });
    save();
}

export function clearHistory() {
    if (state.loading || !state.account || state.account !== UserStore.getCurrentUser()?.id) return;
    for (const entry of state.items) rememberRemoval(entry.key);
    publish({ items: [] });
    save();
}

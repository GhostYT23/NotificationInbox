// SPDX-License-Identifier: MIT
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { session, storage } from "./fixtures.mjs";

const aliases = new Set(["@webpack", "@webpack/common", "@api/DataStore", "@api/Settings", "@utils/types"]);
const hooks = registerHooks({
    resolve(name, context, next) {
        if (aliases.has(name)) return next(new URL("./fixtures.mjs", import.meta.url).href, context);
        return next(["./history", "./i18n", "./media"].includes(name) ? name + ".ts" : name, context);
    }
});
const { capture, captureRestricted, settings } = await import("../capture.ts");
const { activate, clearHistory, markRead, removeEntry, setBellHidden, syncReads, useHistory } = await import("../history.ts");
const { strings, localize } = await import("../i18n.ts");
const { mediaSummary } = await import("../media.ts");
hooks.deregister();

const defaultLanguage = settings.store.language;

function message(id, channel = "10", content = "Ciao") {
    return {
        type: "RPC_NOTIFICATION_CREATE",
        message: { id: String(id), channel_id: channel, author: { id: "42" }, content }
    };
}

beforeEach(async () => {
    await activate("");
    await setImmediate();
    storage.clear();
    session.failWrites = false;
    settings.store.language = defaultLanguage;
    settings.store.previews = true;
    settings.store.restrictedNotices = true;
    session.gate = {};
    session.cursors = {};
    await activate(session.id = "100");
});

test("one row for RPC and sound/banner paths, newest first", () => {
    capture(message(1));
    capture(message(2, "11"));
    capture({ ...message(1), type: "MESSAGE_CREATE" });
    assert.deepEqual(useHistory().items.map(e => e.messageId), ["2", "1"]);
    assert.equal(useHistory().items[0].source, "DM · Giulia");
    assert.equal(useHistory().items[1].source, "Officina › #generale");
});

test("ignore self messages and external or missing destinations", () => {
    const own = message(3);
    own.message.author.id = session.id;
    capture(own);
    capture({ type: "GENERIC_PUSH_NOTIFICATION_SENT", route: "https://example.org/channels/55/10/4" });
    capture({ type: "NOTIFICATION_CREATE" });
    assert.equal(useHistory().items.length, 0);
});

test("reactions, reminders and threads keep the original destination", () => {
    const original = message(8, "12").message;
    capture({ type: "REACTION_NOTIFICATION_SENT", message: original });
    capture({ type: "MESSAGE_REMINDER_DUE", savedMessage: { message: original } });
    capture({ type: "THREAD_CREATE", channel: { id: "88", name: "Topic", guild_id: "55" } });
    assert.deepEqual(useHistory().items.map(e => [e.guildId, e.channelId, e.messageId]),
        [["55", "88", undefined], ["@me", "12", "8"], ["@me", "12", "8"]]);
});

test("only calls ringing this account, with no duplicate on update", () => {
    const call = { type: "CALL_CREATE", channelId: "11", messageId: "25", ongoingRings: { "100": {} } };
    capture(call);
    capture({ ...call, type: "CALL_UPDATE" });
    capture({ ...call, messageId: "26", ongoingRings: { "200": {} } });
    assert.equal(useHistory().items.length, 1);
    assert.equal(useHistory().items[0].key, "call:25");
});

test("preview cap and opt-out for new entries", () => {
    capture(message(1, "10", "x".repeat(220)));
    settings.store.previews = false;
    capture(message(2));
    assert.deepEqual(useHistory().items.map(e => e.preview.length), [0, 180]);
});

test("history is bounded even when many events arrive during loading", async () => {
    const loading = activate(session.id = "200");
    for (let i = 0; i < 510; i++) capture(message(i));
    await loading;
    assert.equal(useHistory().items.length, 500);
    assert.equal(useHistory().items.at(-1).messageId, "10");
});

test("read state and clear survive account switches", async () => {
    capture(message(1));
    capture(message(2));
    markRead("message:1");
    await activate(session.id = "200");
    assert.equal(useHistory().items.length, 0);
    capture(message(3));
    await activate(session.id = "100");
    assert.deepEqual(useHistory().items.map(e => e.read), [false, true]);
    clearHistory();
    await activate(session.id = "200");
    assert.equal(useHistory().items[0].messageId, "3");
    await activate(session.id = "100");
    assert.equal(useHistory().items.length, 0);
});

test("switching away during a pending load preserves new entries", async () => {
    const loading = activate(session.id = "200");
    capture(message(9));
    await activate(session.id = "100");
    await loading;
    assert.equal(useHistory().items.length, 0);
    await activate(session.id = "200");
    assert.equal(useHistory().items[0].messageId, "9");
});

test("failed writes leave the inbox usable and show an error until retry", async () => {
    session.failWrites = true;
    capture(message(1));
    await setImmediate();
    assert.equal(useHistory().error, true);
    session.failWrites = false;
    markRead();
    await setImmediate();
    assert.equal(useHistory().error, false);
    assert.equal(useHistory().items[0].read, true);
});

test("English is the default and Italian is the second setting", () => {
    assert.equal(defaultLanguage, "en");
    assert.deepEqual(settings.def.language.options.map(o => o.label), ["English", "Italiano"]);
    assert.equal(settings.def.language.displayName, "Language");
    assert.equal(strings("unknown").inbox, "Notification inbox");
    settings.store.language = "it";
    assert.equal(settings.def.language.displayName, "Lingua");
    assert.equal(settings.def.previews.displayName, "Anteprime delle notifiche");
    assert.deepEqual(Object.keys(strings("it").labels), Object.keys(strings("en").labels));
});

test("saved labels follow the current language without changing Discord content", async () => {
    settings.store.language = "it";
    capture({ type: "THREAD_CREATE", channel: { id: "77", guild_id: "55", name: "Chiamata in arrivo" } });
    capture({ type: "CALL_UPDATE", messageId: "5", channelId: "11", ongoingRings: { "100": {} } });
    capture(message(6, "11", "Nuova discussione"));
    await activate("");
    settings.store.language = "en";
    await activate(session.id);
    const entries = useHistory().items;
    const [dm, call, thread] = entries.map(e => localize(e, strings("en").labels));
    assert.equal(call.title, "Incoming call");
    assert.equal(thread.title, "New thread");
    assert.equal(thread.preview, "Chiamata in arrivo");
    assert.equal(dm.preview, "Nuova discussione");
    assert.equal(localize(thread, strings("it").labels).title, "Nuova discussione");
    assert.equal(entries[1].title, "Chiamata in arrivo");
});

test("attachment labels follow the selection and respect disabled previews", () => {
    const event = message(7, "11", "");
    event.message.attachments = [{}];
    capture(event);
    assert.equal(useHistory().items[0].preview, "Attachment");
    assert.equal(localize(useHistory().items[0], strings("it").labels).preview, "Allegato");
    settings.store.previews = false;
    event.message.id = "8";
    capture(event);
    assert.equal(localize(useHistory().items[0], strings("it").labels).preview, "");
});

test("legacy entries preserve user-supplied strings and recognize call IDs", () => {
    const legacy = { key: "message:4", source: "Amici", title: "Gruppo", preview: "Allegato" };
    assert.deepEqual(localize(legacy, strings().labels), legacy);
    assert.equal(localize({ ...legacy, key: "call:5", title: "Chiamata in arrivo" }, strings().labels).title, "Incoming call");
});

function gated(id = 1, channel = "13") {
    const event = message(id, channel, "private text");
    event.type = "MESSAGE_CREATE";
    event.message.mentions = [{ id: session.id }];
    return event;
}

test("pending confirmation saves only the source and routing IDs, once per message", async () => {
    const event = gated();
    let reads = 0;
    Object.defineProperty(event.message, "content", { get() { reads++; return "private text"; } });
    captureRestricted(event);
    capture({ ...event, type: "RPC_NOTIFICATION_CREATE", title: "Giulia", body: "private text" });
    capture(event);
    await setImmediate();
    const [item] = useHistory().items;
    assert.equal(useHistory().items.length, 1);
    assert.deepEqual([item.guildId, item.channelId, item.messageId], ["55", "13", "1"]);
    assert.equal(item.source, "Officina › #riservato");
    assert.equal(item.title, "Age-restricted channel");
    assert.equal(localize(item, strings("it").labels).title, "Canale con limiti di età");
    assert.equal(reads, 0);
    assert.equal(item.preview, "");
    assert.doesNotMatch(JSON.stringify([...storage.values()]), /private text|Giulia/);
});

test("restricted alerts respect account, channel and notification limits", () => {
    for (const key of ["ineligible", "hidden", "blocked", "muted", "none", "quiet", "action", "dnd"]) {
        session.gate = { [key]: true, all: true };
        captureRestricted(gated());
        assert.equal(useHistory().items.length, 0, key);
    }
    session.gate = { all: true };
    captureRestricted({ ...gated(), optimistic: true });
    captureRestricted({ ...gated(), channelId: "10" });
    captureRestricted({ message: { ...gated().message, flags: 4096 } });
    captureRestricted({ message: { ...gated().message, author: { id: session.id } } });
    captureRestricted(gated(4, "10"));
    settings.store.restrictedNotices = false;
    captureRestricted(gated());
    assert.equal(useHistory().items.length, 0);
});

test("role, everyone, all messages, threads and restricted servers follow notification choices", () => {
    const event = gated();
    event.message.mentions = [];
    captureRestricted(event);
    session.gate = { suppressEveryone: true, suppressRoles: true };
    event.message.mention_roles = ["234"];
    event.message.mention_everyone = true;
    captureRestricted(event);
    assert.equal(useHistory().items.length, 0);
    session.gate.suppressRoles = false;
    captureRestricted(event);
    session.gate = { suppressRoles: true };
    event.message.id = "2";
    captureRestricted(event);
    session.gate = { all: true };
    captureRestricted(message(3, "14"));
    session.gate.level = 3;
    captureRestricted(message(4, "10"));
    assert.deepEqual(useHistory().items.map(e => e.key), ["message:4", "message:3", "message:2", "message:1"]);
});

test("after Continue only normal notification events are saved, without replay", () => {
    captureRestricted(gated());
    session.gate.agreed = true;
    captureRestricted(gated(2));
    assert.equal(useHistory().items.length, 1);
    capture(message(1, "13"));
    capture(message(2, "13"));
    assert.deepEqual(useHistory().items.map(e => e.preview), ["Ciao", ""]);
});

test("mixed attachments retain captions and counts, never filenames or download URLs", async () => {
    const event = message(32, "11", "Our trip");
    event.body = "Sent a file: secret.png";
    event.message.attachments = [
        { content_type: "image/png", filename: "secret.png", url: "https://example.test/secret" },
        { filename: "image.HEIC" }, { contentType: "video/webm" }, { filename: "map.PDF" }
    ];
    capture(event);
    await activate("");
    await activate(session.id);
    const [item] = useHistory().items;
    assert.equal(item.preview, "Our trip");
    assert.equal(mediaSummary(item.media, strings("en").labels), "Photo ×2 · Video · PDF");
    assert.equal(mediaSummary(item.media, strings("it").labels), "Foto ×2 · Video · PDF");
    assert.doesNotMatch(JSON.stringify(item), /secret|example\.test|HEIC|map\.PDF/);
});

test("recognize uploaded GIFs, audio, archives, documents and voice notes", () => {
    const event = message(1, "10", "");
    event.message.attachments = [
        { content_type: "IMAGE/GIF; version=89a" }, { filename: "cat.GIF", content_type: "application/octet-stream" },
        { contentType: "audio/mp4" }, { filename: "archive.7z" }, { filename: "letter.docx" },
        { filename: "clip.mkv" }, { filename: "unknown.bin" }, { waveform: "data", filename: "voice.ogg" }
    ];
    capture(event);
    assert.deepEqual(useHistory().items[0].media, ["gif", "gif", "audio", "archive", "document", "video", "attachment", "voice"]);
    capture({ message: { ...message(2).message, flags: 8192, attachments: [{ filename: "clip.ogg" }] }, type: "MESSAGE_CREATE" });
    assert.deepEqual(useHistory().items[0].media, ["voice"]);
});

test("recognize GIF links and gifv embeds without storing a standalone link", () => {
    for (const [index, url] of ["https://tenor.com/view/funny-123", "https://giphy.com/gifs/test",
        "https://example.test/anim.GIF?size=120", "https://media.tenor.com/abc/clip.mp4"].entries()) {
        capture(message(index, "11", url));
        assert.deepEqual(useHistory().items[0].media, ["gif"]);
        assert.equal(useHistory().items[0].preview, "");
    }
    const event = message(5, "11", "https://example.test/animated");
    event.message.embeds = [{ type: "gifv" }];
    capture(event);
    assert.deepEqual(useHistory().items[0].media, ["gif"]);
    assert.equal(useHistory().items[0].preview, "");
    capture(message(6, "11", "https://tenor.com.example.test/view/abc"));
    assert.equal(useHistory().items[0].media, undefined);
});

test("hidden previews and pending NSFW confirmation do not inspect attachments", () => {
    const restricted = gated(23);
    let reads = 0;
    Object.defineProperty(restricted.message, "attachments", { get() { reads++; return [{ filename: "x.gif" }]; } });
    capture(restricted);
    const [item] = useHistory().items;
    assert.equal(item.nsfw, true);
    assert.equal(item.media, undefined);
    assert.equal(item.preview, "");
    session.gate.agreed = true;
    settings.store.previews = false;
    restricted.message.id = "24";
    capture(restricted);
    assert.equal(reads, 0);
    assert.equal(useHistory().items[0].nsfw, true);
    assert.equal(useHistory().items[0].media, undefined);
    settings.store.previews = true;
    restricted.message.id = "25";
    capture(restricted);
    assert.equal(useHistory().items[0].nsfw, true);
    assert.deepEqual(useHistory().items[0].media, ["gif"]);
});

test("hidden bell survives a restart and ignores old unreads, duplicates and read changes", async () => {
    capture(message(12));
    setBellHidden(true);
    await activate("");
    await activate(session.id);
    capture(message(12));
    assert.equal(useHistory().bellHidden, true);
    session.cursors["10"] = "12";
    syncReads();
    assert.equal(useHistory().bellHidden, true);
    capture(message(13));
    assert.equal(useHistory().bellHidden, false);
    await activate("");
    await activate(session.id);
    assert.equal(useHistory().bellHidden, false);
    assert.deepEqual(useHistory().items.map(e => e.read), [false, true]);
});

test("bell visibility is account-specific and a new arrival during load takes precedence", async () => {
    setBellHidden(true);
    await activate(session.id = "200");
    assert.equal(useHistory().bellHidden, false);
    const loading = activate(session.id = "100");
    capture(message(7));
    await loading;
    assert.equal(useHistory().bellHidden, false);
    setBellHidden(true);
    setBellHidden(false);
    assert.equal(useHistory().bellHidden, false);
});

test("only messages through the exact channel cursor become read, including IDs above Number precision", async () => {
    const id = "1333333333333333333";
    const next = "1333333333333333334";
    capture(message(9));
    capture(message(id));
    capture(message(next));
    capture(message(11, "11"));
    capture({ type: "REACTION_NOTIFICATION_SENT", message: message(8).message });
    capture({ type: "MESSAGE_REMINDER_DUE", savedMessage: message(8) });
    capture({ type: "CALL_CREATE", channelId: "10", messageId: "15", ongoingRings: { "100": {} } });
    session.cursors = { 10: id, 11: "invalid" };
    syncReads();
    assert.deepEqual(useHistory().items.filter(e => e.read).map(e => e.messageId), [id, "9"]);
    session.cursors = {};
    await activate("");
    await activate(session.id);
    assert.deepEqual(useHistory().items.filter(e => e.read).map(e => e.messageId), [id, "9"]);
    session.cursors = { 11: "12" };
    syncReads();
    assert.equal(useHistory().items.find(e => e.messageId === "11").read, true);
});

test("reads reconcile on startup and on arrival, including DMs, without touching another account", async () => {
    capture(message(1, "11"));
    await activate("");
    session.cursors = { 11: "2" };
    await activate(session.id);
    capture(message(2, "11"));
    capture(message(3, "11"));
    session.id = "200";
    session.cursors["11"] = "3";
    syncReads();
    assert.deepEqual(useHistory().items.map(e => e.read), [false, true, true]);
});

test("removing one entry is local, persistent and immune to immediate re-delivery", async () => {
    capture(message(70));
    capture(message(71));
    markRead("message:70");
    removeEntry("message:71");
    capture({ ...message(71), type: "MESSAGE_CREATE" });
    assert.deepEqual(useHistory().items.map(e => e.key), ["message:70"]);
    await activate(session.id = "200");
    capture(message(71));
    assert.equal(useHistory().items.length, 1);
    await activate(session.id = "100");
    assert.deepEqual(useHistory().items.map(e => [e.key, e.read]), [["message:70", true]]);
    removeEntry("message:70");
    assert.equal(useHistory().items.length, 0);
});

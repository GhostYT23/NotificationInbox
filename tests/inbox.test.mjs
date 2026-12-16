// SPDX-License-Identifier: MIT
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { session, storage } from "./fixtures.mjs";

const aliases = new Set(["@webpack/common", "@api/DataStore", "@api/Settings", "@utils/types"]);
const hooks = registerHooks({
    resolve(name, context, next) {
        if (aliases.has(name)) return next(new URL("./fixtures.mjs", import.meta.url).href, context);
        return next(name === "./history" ? "./history.ts" : name, context);
    }
});
const { capture, settings } = await import("../capture.ts");
const { activate, clearHistory, markRead, useHistory } = await import("../history.ts");
hooks.deregister();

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
    settings.store.previews = true;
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

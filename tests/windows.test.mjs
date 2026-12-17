// SPDX-License-Identifier: MIT
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { win32 as path } from "node:path";
import { test } from "node:test";
import vm from "node:vm";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const helper = read("windows/setup.js");
const payload = read("windows/plugin.txt");
const fixture = `// Vencord example
var Vencord=(()=>{
    var meta={[a.name]:{folderName:"_api/badges",userPlugin:!1}};
    exportsOf(root,{Api:()=>api,Components:()=>components});
    exportsOf(pm,{initPluginManager:()=>init,startAllPlugins:()=>start,Common:()=>c,Modal:()=>m,openModal:()=>o,definePluginSettings:()=>d,DataStore:()=>ds,styleMap:()=>s,ErrorBoundary:()=>b,addServerListElement:()=>a,NavigationRouter:()=>n});
    var list=[{name:"ServerListAPI"},{name:"OrionQuests"}];
    function run(){}init();styles();start("Init");
})();`;
const ctx = vm.createContext({});
vm.runInContext(helper, ctx);
const { prepare, orderVersions, pointsTo } = ctx;

test("bundled plugin matches its checksum and only adds one reversible block", () => {
    assert.equal(createHash("sha256").update(payload).digest("hex"), read("windows/plugin.sha256").trim());
    const next = prepare(fixture, payload, false);
    new vm.Script(next);
    assert.ok(next.includes('name:"OrionQuests"'));
    assert.equal(prepare(next, payload, false), next);
    assert.equal(prepare(next, "", true), fixture);
    assert.equal(prepare(fixture, "", true), fixture);
});

test("unknown, damaged and already compiled builds are left alone", () => {
    for (const text of [
        "", fixture.replace("startAllPlugins", "unknown"), fixture.replace("OrionQuests", "NotificationInbox"),
        fixture + "/* NotificationInbox:begin:v1 */", fixture + "initPluginManager:()=>other,"
    ]) assert.throws(() => prepare(text, payload, false));
});

test("Windows target detection compares the full path and sorts numeric versions", () => {
    const target = "C:\\Users\\A & B\\Vencord\\dist\\patcher.js";
    const loader = "require(" + JSON.stringify(target).replaceAll("&", "\\u0026") + ")";
    assert.ok(pointsTo(loader, target));
    assert.ok(!pointsTo(loader, target.replace("Vencord", "VencordDev")));
    assert.equal(["1.0.9", "1.0.10"].sort(orderVersions)[0], "1.0.10");
});

test("the bundle registers through the existing plugin manager and keys work", () => {
    const map = new Map(), plugins = { OrionQuests: {} }, metadata = {};
    let element, keydown, modal;
    const store = { language: "en", previews: true };
    const common = { UserStore: { getCurrentUser: () => ({ id: "123" }) },
        openModal: (_, options) => { modal = options.modalKey; }, closeModal: () => {} };
    const host = {
        Api: {
            DataStore: { get: async () => [] },
            Settings: { definePluginSettings: def => ({ def, store, pluginName: "NotificationInbox" }) },
            ServerList: {
                addServerListElement: (position, fn) => { assert.equal(position, 0); element = fn; },
                removeServerListElement: () => { element = undefined; }
            },
            Styles: { styleMap: map }
        },
        Components: { ErrorBoundary: { wrap: fn => fn } },
        Webpack: { Common: common },
        Plugins: { plugins }
    };
    const document = { addEventListener: (_, fn) => { keydown = fn; }, removeEventListener: () => {} };
    vm.runInNewContext(payload, { __NI_VENCORD__: host, __NI_METADATA__: metadata, document, console });
    const plugin = plugins.NotificationInbox;
    assert.ok(plugin.enabledByDefault && metadata.NotificationInbox.userPlugin);
    assert.ok(map.get(plugin.managedStyle).source.includes(".vc-ni-bell"));
    assert.deepEqual(plugins.OrionQuests, {});
    assert.match(plugin.description, /Click/);
    store.language = "it";
    assert.match(plugin.description, /Scopri/);
    plugin.start();
    assert.equal(typeof element, "function");
    keydown({ code: "KeyN", altKey: true, shiftKey: true, preventDefault() {} });
    assert.equal(modal, "vc-notification-inbox");
    plugin.stop();
    assert.equal(element, undefined);
});

// Exercise the actual control flow with simulated Windows services and paths.
function simulate({ updating = false, corrupt = false, busy = false, mismatch = false, closed = false } = {}) {
    const root = "C:\\AppData\\Vencord";
    const live = root + "\\dist\\renderer.js";
    const local = "C:\\Local";
    const app = local + "\\Discord\\app-1.0.10";
    const asar = app + "\\resources\\app.asar";
    const files = new Map([[live, fixture], [asar, "loader"], [local + "\\Discord\\Update.exe", "updater"],
        [app + "\\Discord.exe", "client"], ["windows\\plugin.txt", payload],
        [root + "\\dist.orion-backup\\renderer.js", "keep"]]);
    for (const file of ["renderer.css", "patcher.js", "preload.js"]) files.set(root + "\\dist\\" + file, "keep");
    const folders = new Set([root, root + "\\dist", local + "\\Discord"]);
    const fs = {
        FileExists: p => files.has(p), FolderExists: p => folders.has(p),
        CreateFolder: p => folders.add(p), GetParentFolderName: path.dirname,
        GetFile: p => ({ Size: files.get(p).length, Attributes: 0 }),
        GetFolder: () => ({ Attributes: 0, SubFolders: [{ Name: "app-1.0.10" }] }),
        CopyFile: (a, b) => { assert.ok(!files.has(b)); files.set(b, files.get(a)); },
        GetAbsolutePathName: p => p
    };
    const calls = [];
    let running = !closed;
    const shell = {
        Environment: () => key => ({ LOCALAPPDATA: local, APPDATA: "C:\\AppData", SystemRoot: "C:\\Windows" })[key],
        Run(command) {
            calls.push(command);
            if (command.includes("taskkill") && !busy) running = false;
            if (command.includes("move /y")) {
                const from = root + "\\" + command.split("move /y ")[1].split(" ")[0];
                assert.ok(files.has(from));
                files.set(live, corrupt && from.endsWith("new.tmp") ? "truncated" : files.get(from));
                files.delete(from);
            }
            return 0;
        }
    };
    const windows = vm.createContext({
        ActiveXObject: function (name) { return name === "Scripting.FileSystemObject" ? fs : shell; },
        GetObject: () => ({ ExecQuery() {
            if (updating) return [{ Name: "Update.exe", ExecutablePath: local + "\\Discord\\Update.exe" }];
            return running ? [{ Name: "Discord.exe", ProcessId: 456, ExecutablePath: app + "\\Discord.exe" }] : [];
        } }),
        Enumerator: function (array) {
            let i = 0;
            this.atEnd = () => i >= array.length;
            this.moveNext = () => i++;
            this.item = () => array[i];
        }
    });
    vm.runInContext(helper, windows);
    windows.WScript = { Echo() {}, Sleep() {} };
    windows.readText = p => files.get(p);
    windows.writeNew = (p, value) => files.set(p, value);
    windows.readLoader = () => "require(" + JSON.stringify((mismatch ? "D:\\Other" : root) + "\\dist\\patcher.js") + ")";
    let failure;
    try { windows.windowsMain("install"); } catch (e) { failure = e; }
    assert.equal(files.get(root + "\\dist.orion-backup\\renderer.js"), "keep");
    return { failure, calls, renderer: files.get(live) };
}

test("stop a verified running client and restart it once", () => {
    const { failure, calls, renderer } = simulate();
    assert.ifError(failure);
    assert.equal(calls.length, 3);
    assert.match(calls[0], /taskkill.*456/);
    assert.match(calls[2], /--processStart Discord.exe/);
    assert.equal(prepare(renderer, "", true), fixture);
});

test("one initially closed client starts without taskkill", () => {
    const { failure, calls } = simulate({ closed: true });
    assert.ifError(failure);
    assert.equal(calls.length, 2);
    assert.match(calls[1], /--processStart Discord.exe/);
});

test("do not stop another checkout or interrupt an update", () => {
    for (const options of [{ mismatch: true }, { updating: true }]) {
        const { failure, calls, renderer } = simulate(options);
        assert.ok(failure);
        assert.equal(calls.length, 0);
        assert.equal(renderer, fixture);
    }
});

test("a busy client prevents replacement and a bad write triggers rollback", () => {
    for (const options of [{ busy: true }, { corrupt: true }]) {
        const { failure, calls, renderer } = simulate(options);
        assert.ok(failure);
        assert.equal(renderer, fixture);
        assert.equal(calls.filter(c => c.includes("move /y")).length, options.busy ? 0 : 2);
        assert.match(calls.at(-1), /--processStart Discord.exe/);
    }
});

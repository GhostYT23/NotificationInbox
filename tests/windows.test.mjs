// SPDX-License-Identifier: MIT
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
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

// Model the small ASAR written by Vencord's Windows installer. Its header
// contains NUL bytes and the loader stores the JSON-escaped path as UTF-8.
function loaderBytes(target) {
    const script = Buffer.from("require(" + JSON.stringify(target).replaceAll("&", "\\u0026") + ")");
    const pkg = Buffer.from('{"name":"discord","main":"index.js"}');
    const header = JSON.stringify({ files: {
        "index.js": { size: script.length, offset: "0" },
        "package.json": { size: pkg.length, offset: String(script.length) }
    } });
    const padded = Math.ceil(header.length / 4) * 4;
    const prefix = Buffer.alloc(16);
    [4, padded + 8, padded + 4, header.length].forEach((value, i) => prefix.writeUInt32LE(value, 4 * i));
    return Buffer.concat([prefix, Buffer.from(header.padEnd(padded, "0")), script, pkg]);
}

function loaderObject(name, files) {
    if (name === "ADODB.Stream") return {
        Open() { assert.equal(this.Type, 1); },
        LoadFromFile(file) { this.bytes = files.get(file); this.Size = this.bytes.length; },
        Read() { return this.bytes; },
        Close() {}
    };
    assert.equal(name, "Msxml2.DOMDocument.6.0");
    return { createElement: () => ({
        set nodeTypedValue(bytes) {
            assert.equal(this.dataType, "bin.hex");
            this.text = bytes.toString("hex").toUpperCase().replace(/(.{64})/g, "$1\r\n");
        }
    }) };
}

const samplePath = "C:\\Users\\Nicolò & Zoë\\AppData\\Roaming\\Vencord\\dist\\patcher.js";
test("read the binary loader without JScript VBArray, including NULs and UTF-8", () => {
    const files = new Map([["app.asar", loaderBytes(samplePath)]]);
    const windows = vm.createContext({
        ActiveXObject: function (name) { return loaderObject(name, files); },
        VBArray: function () { throw new Error("VBArray expected"); }
    });
    vm.runInContext(helper, windows);
    const bytes = windows.readLoader("app.asar");
    assert.equal(bytes, files.get("app.asar").toString("latin1"));
    assert.ok(windows.pointsTo(bytes, Buffer.from(samplePath).toString("latin1")));
});

// Exercise real COM types on Windows without opening or closing any client.
// Keep the reader functions and replace the installer entry point with a probe.
test("Windows Script Host reads the ASAR with native COM objects", { skip: process.platform !== "win32" }, () => {
    const temp = mkdtempSync(path.join(tmpdir(), "notification inbox-"));
    try {
        const marker = 'if (typeof WScript !== "undefined")';
        assert.ok(helper.includes(marker));
        writeFileSync(path.join(temp, "app.asar"), loaderBytes(samplePath));
        writeFileSync(path.join(temp, "probe.js"), helper.split(marker)[0] + `
            var bytes = readLoader("app.asar");
            check(pointsTo(bytes, unescape(encodeURIComponent(WScript.Arguments(0)))), "Missing path");
            check(!pointsTo(bytes, "another path"), "Unexpected match");
            writeNew("staged.tmp", WScript.Arguments(0));
            check(readText("staged.tmp") === WScript.Arguments(0), "Staging failed");
            WScript.Echo("OK");
        `, "ascii");
        const output = execFileSync(path.join(process.env.SystemRoot, "System32", "cscript.exe"),
            ["//nologo", "//E:JScript", "probe.js", samplePath], { cwd: temp, encoding: "utf8", timeout: 15000 });
        assert.equal(output.trim(), "OK");
        assert.deepEqual(readFileSync(path.join(temp, "staged.tmp")), Buffer.from(samplePath));
    } finally { rmSync(temp, { recursive: true, force: true }); }
});

// Exercise the actual control flow with simulated Windows services and paths.
function simulate({ updating = false, corrupt = false, busy = false, mismatch = false, closed = false } = {}) {
    const root = "C:\\AppData\\Vencord";
    const live = root + "\\dist\\renderer.js";
    const local = "C:\\Local";
    const app = local + "\\Discord\\app-1.0.10";
    const asar = app + "\\resources\\app.asar";
    const loader = loaderBytes((mismatch ? "D:\\Other" : root) + "\\dist\\patcher.js");
    const files = new Map([[live, fixture], [asar, loader], [local + "\\Discord\\Update.exe", "updater"],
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
        ActiveXObject: function (name) {
            if (name === "Scripting.FileSystemObject") return fs;
            if (name === "WScript.Shell") return shell;
            return loaderObject(name, files);
        },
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

// SPDX-License-Identifier: MIT
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
    var list=[{name:"ServerListAPI"},{name:"ChatLabels"},{name:"ThemeTools"}];
    function run(){}init();styles();start("Init");
})();`;
const ctx = vm.createContext({});
vm.runInContext(helper, ctx);
const { prepare, orderVersions, loaderRoot } = ctx;

test("bundled plugin matches its checksum and only adds one reversible block", () => {
    assert.equal(createHash("sha256").update(payload).digest("hex"), read("windows/plugin.sha256").trim());
    const next = prepare(fixture, payload, false);
    new vm.Script(next);
    assert.ok(next.includes('name:"ChatLabels"') && next.includes('name:"ThemeTools"'));
    assert.equal(prepare(next, payload, false), next);
    assert.equal(prepare(next, "", true), fixture);
    assert.equal(prepare(fixture, "", true), fixture);
});

test("unknown, damaged and already compiled builds are left alone", () => {
    for (const text of [
        "", fixture.replace("startAllPlugins", "unknown"), fixture.replace("ChatLabels", "NotificationInbox"),
        fixture + "/* NotificationInbox:begin:v1 */", fixture + "initPluginManager:()=>other,"
    ]) assert.throws(() => prepare(text, payload, false));
});

test("Windows target detection compares the full path and sorts numeric versions", () => {
    const target = "C:\\Users\\A & B\\Vencord\\dist\\patcher.js";
    const loader = "require(" + JSON.stringify(target).replaceAll("&", "\\u0026") + ")";
    assert.equal(loaderRoot(loader), path.dirname(path.dirname(target)));
    assert.equal(loaderRoot('require("D:/Dev/Vencord/dist/patcher.js")'), "D:\\Dev\\Vencord");
    assert.equal(loaderRoot(loader + loader), "");
    for (const bad of ["D:\\..\\repo", "repo", "C:\\bad.\\repo", "\\\\host\\share", "C:\\bad:stream"]) {
        assert.equal(loaderRoot(loaderBytes(bad + "\\dist\\patcher.js").toString("latin1")), "");
    }
    assert.equal(["1.0.9", "1.0.10"].sort(orderVersions)[0], "1.0.10");
});

test("the bundle registers through the existing plugin manager and keys work", () => {
    const map = new Map(), plugins = { OrionQuests: {}, ChatLabels: { enabled: false } }, metadata = { ChatLabels: { userPlugin: true } };
    const otherPlugins = { ...plugins }, otherMetadata = { ...metadata };
    let element, keydown, modal;
    const listeners = new Set(), timers = new Set();
    const store = { language: "en", previews: true };
    const common = { UserStore: { getCurrentUser: () => ({ id: "123" }) },
        ReadStateStore: {
            addChangeListener: fn => listeners.add(fn),
            removeChangeListener: fn => listeners.delete(fn),
            ackMessageId: () => null
        },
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
        Webpack: { Common: common, findStoreLazy: () => ({}) },
        Plugins: { plugins }
    };
    const document = { addEventListener: (_, fn) => { keydown = fn; }, removeEventListener: () => {} };
    vm.runInNewContext(payload, {
        __NI_VENCORD__: host, __NI_METADATA__: metadata, document, console,
        setTimeout(fn) { timers.add(fn); return fn; },
        clearTimeout(fn) { timers.delete(fn); }
    });
    const plugin = plugins.NotificationInbox;
    assert.ok(plugin.enabledByDefault && metadata.NotificationInbox.userPlugin);
    assert.equal(plugin.settings.def.restrictedNotices.default, true);
    assert.equal(typeof plugin.flux.MESSAGE_CREATE, "function");
    assert.ok(map.get(plugin.managedStyle).source.includes(".vc-ni-bell"));
    for (const name of Object.keys(otherPlugins)) assert.equal(plugins[name], otherPlugins[name]);
    assert.equal(metadata.ChatLabels, otherMetadata.ChatLabels);
    assert.deepEqual(plugins.ChatLabels, { enabled: false });
    assert.match(plugin.description, /Click/);
    store.language = "it";
    assert.match(plugin.description, /Scopri/);
    plugin.start();
    assert.equal(typeof element, "function");
    keydown({ code: "KeyN", altKey: true, shiftKey: true, preventDefault() {} });
    assert.equal(modal, "vc-notification-inbox");
    plugin.flux.CONNECTION_OPEN();
    assert.equal(listeners.size, 1);
    for (const listener of listeners) listener();
    assert.equal(timers.size, 1);
    plugin.stop();
    assert.equal(listeners.size, 0);
    assert.equal(timers.size, 0);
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
    assert.equal(windows.loaderRoot(bytes), path.dirname(path.dirname(samplePath)));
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
            check(loaderRoot(bytes) === WScript.Arguments(1), "Missing path");
            check(!loaderRoot(bytes + bytes), "Unexpected match");
            writeNew("staged.tmp", WScript.Arguments(0));
            check(readText("staged.tmp") === WScript.Arguments(0), "Staging failed");
            WScript.Echo("OK");
        `, "ascii");
        const output = execFileSync(path.join(process.env.SystemRoot, "System32", "cscript.exe"),
            ["//nologo", "//E:JScript", "probe.js", samplePath, path.dirname(path.dirname(samplePath))], { cwd: temp, encoding: "utf8", timeout: 15000 });
        assert.equal(output.trim(), "OK");
        assert.deepEqual(readFileSync(path.join(temp, "staged.tmp")), Buffer.from(samplePath));
    } finally { rmSync(temp, { recursive: true, force: true }); }
});

// Invoke only the read-only preflight against an isolated Discord layout.
// No launcher or Discord binary is executed. CI has no live Discord processes.
test("CHECK.cmd recognizes a CLI checkout without AppData Vencord on Windows",
    { skip: process.platform !== "win32" || !process.env.GITHUB_ACTIONS }, () => {
        const temp = mkdtempSync(path.join(tmpdir(), "notification inbox-"));
        try {
            const put = (file, content) => {
                mkdirSync(path.dirname(file), { recursive: true });
                writeFileSync(file, content);
            };
            const repo = path.join(temp, "Dev & Test", "Vencord");
            const app = path.join(temp, "Discord", "app-1.0.10");
            put(path.join(temp, "Discord", "Update.exe"), "fixture");
            put(path.join(app, "Discord.exe"), "fixture");
            put(path.join(app, "resources", "app.asar"), loaderBytes(path.join(repo, "dist", "patcher.js")));
            put(path.join(repo, "package.json"), '{"name":"vencord"}');
            put(path.join(repo, "scripts", "runInstaller.mjs"), "fixture");
            for (const name of ["renderer.css", "patcher.js", "preload.js"]) put(path.join(repo, "dist", name), "fixture");
            const live = path.join(repo, "dist", "renderer.js");
            put(live, external);
            const output = execFileSync(process.env.ComSpec, ["/d", "/c", "CHECK.cmd"], {
                input: "x\r\n", encoding: "utf8", timeout: 30000,
                env: { ...process.env, LOCALAPPDATA: temp, APPDATA: temp }
            });
            assert.match(output, /source \/ pnpm inject/);
            assert.match(output, /Ready for INSTALL.cmd/);
            assert.match(output, /all renderer code outside NotificationInbox stays unchanged/);
            assert.equal(readFileSync(live, "utf8"), external);
        } finally { rmSync(temp, { recursive: true, force: true }); }
    });

// Exercise the actual control flow with simulated Windows services and paths.
function simulate({ updating = false, corrupt = false, busy = false, mismatch = false, closed = false,
    cli = false, change = false, action = "install", conflict = false, original } = {}) {
    const standard = "C:\\AppData\\Vencord";
    const root = cli ? "D:\\Dev & Test\\My Vencord" : standard;
    const live = root + "\\dist\\renderer.js";
    const local = "C:\\Local";
    const app = local + "\\Discord\\app-1.0.10";
    const asar = app + "\\resources\\app.asar";
    const loader = loaderBytes((mismatch ? "D:\\Other" : root) + "\\dist\\patcher.js");
    const files = new Map([[live, original ?? (action === "uninstall" ? prepare(fixture, payload, false) : fixture)], [asar, loader], [local + "\\Discord\\Update.exe", "updater"],
        [app + "\\Discord.exe", "client"], ["windows\\plugin.txt", payload],
        [root + "\\dist.orion-backup\\renderer.js", "keep"],
        [root + "\\dist.theme-backup\\renderer.js", "earlier"],
        [root + "\\settings\\settings.json", "other plugin settings"]]);
    for (const file of ["renderer.css", "patcher.js", "preload.js"]) files.set(root + "\\dist\\" + file, "keep");
    const folders = new Set([root, root + "\\dist", local + "\\Discord"]);
    const unused = standard + "\\dist\\renderer.js";
    if (cli) {
        files.set(root + "\\package.json", '{"name":"vencord"}');
        files.set(root + "\\scripts\\runInstaller.mjs", "fixture");
        files.set(unused, "stale AppData copy");
    }
    const before = new Map(files);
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
            if (change && command.includes("taskkill")) files.set(asar, loaderBytes("D:\\Other\\dist\\patcher.js"));
            if (command.includes("move /y")) {
                assert.equal(this.CurrentDirectory, root);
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
            const processPath = conflict ? local + "\\Discord\\app-1.0.9" : app;
            return running ? [{ Name: "Discord.exe", ProcessId: 456, ExecutablePath: processPath + "\\Discord.exe" }] : [];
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
    try { windows.windowsMain(action); } catch (e) { failure = e; }
    if (cli) assert.equal(files.get(unused), "stale AppData copy");
    if (action === "check") assert.deepEqual(files, before);
    for (const [file, value] of before) {
        if (file !== live && file !== asar) assert.equal(files.get(file), value);
    }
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

test("install and remove against the linked CLI build, leaving stale AppData alone", () => {
    const installed = simulate({ cli: true });
    assert.ifError(installed.failure);
    assert.equal(prepare(installed.renderer, "", true), fixture);
    assert.match(installed.calls[1], /dist\\notificationInbox-backup/);
    const removed = simulate({ cli: true, action: "uninstall" });
    assert.ifError(removed.failure);
    assert.equal(removed.renderer, fixture);
});

test("check reads the actual target without writing files or stopping Discord", () => {
    for (const cli of [false, true]) {
        const result = simulate({ cli, action: "check" });
        assert.ifError(result.failure);
        assert.equal(result.calls.length, 0);
    }
});

test("refuse conflicting active versions or a loader changed during setup", () => {
    const conflict = simulate({ conflict: true });
    assert.ok(conflict.failure);
    assert.equal(conflict.calls.length, 0);
    const changed = simulate({ change: true });
    assert.match(changed.failure.message, /Discord changed/);
    assert.equal(changed.renderer, fixture);
    assert.equal(changed.calls.some(c => c.includes("move /y")), false);
});

const external = fixture.replace('init();', 'list.push({name:"ExtraOne"}); /* ExtraOne:end */ init();') +
    '\n/*' + "plugin data ".repeat(1000) + '*/\nregister("ExtraTwo");';

test("any plugin names and large additions survive setup, updates and removal in both layouts", () => {
    const bare = fixture.replace(',{name:"ChatLabels"},{name:"ThemeTools"}', "");
    for (const cli of [false, true]) {
        for (const original of [bare, external, external.replace("ExtraOne", "OrionQuests")]) {
            const check = simulate({ original, action: "check", cli });
            assert.ifError(check.failure);
            assert.equal(check.calls.length, 0);
            const installed = simulate({ original, cli });
            assert.ifError(installed.failure);
            new vm.Script(installed.renderer);
            const update = simulate({ original: installed.renderer, cli });
            assert.ifError(update.failure);
            assert.equal(update.calls.length, 0);
            const removed = simulate({ original: update.renderer, action: "uninstall", cli });
            assert.ifError(removed.failure);
            assert.equal(removed.renderer, original);
        }
    }
});

test("upgrading a legacy block keeps plugins added later in the same order", () => {
    const legacy = prepare(external, payload, false).replace(/\/\* NotificationInbox:check:\d+:\d+ \*\//, "");
    const addLater = text => text.replace("init();", 'list.push({name:"AddedLater"});init();');
    const before = addLater(legacy);
    const updated = prepare(before, payload, false);
    assert.ok(updated.indexOf("NotificationInbox:end") < updated.indexOf("AddedLater"));
    assert.equal(prepare(updated, payload, false), updated);
    assert.equal(prepare(updated, "", true), addLater(external));
    assert.equal(prepare(before, "", true), addLater(external));
});

test("ambiguous startup or another plugin inserted inside our block stops setup before closing Discord", () => {
    const mixed = prepare(external, payload, false).replace("const plugin = module.exports.default;", "registerExtra();");
    for (const [original, action] of [
        [mixed, "install"], [mixed, "check"], [mixed, "uninstall"],
        [external.replace("init();", "init();init();"), "install"]
    ]) {
        const result = simulate({ original, action });
        assert.ok(result.failure);
        assert.equal(result.calls.length, 0);
        assert.equal(result.renderer, original);
    }
});

test("preflight and installation share the same package check before invoking setup", () => {
    for (const script of ["CHECK.cmd", "INSTALL.cmd"]) {
        const source = read(script);
        const verify = source.indexOf('call "windows\\verify.cmd"');
        assert.ok(verify >= 0 && verify < source.indexOf("//E:JScript"));
        assert.match(source.slice(verify), /^call "windows\\verify.cmd"\s+if errorlevel 1 goto :incomplete/);
    }
    assert.match(read("windows/verify.cmd"), /certutil\.exe.*plugin\.txt.*SHA256.*plugin\.sha256/);
});

test("both Windows commands reject a damaged or incomplete ZIP before running setup",
    { skip: process.platform !== "win32" }, () => {
        const temp = mkdtempSync(path.join(tmpdir(), "notification inbox package-"));
        try {
            mkdirSync(path.join(temp, "windows"));
            for (const file of ["CHECK.cmd", "INSTALL.cmd", "windows/verify.cmd"]) {
                writeFileSync(path.join(temp, file), read(file));
            }
            // An inert stub ensures the test cannot stop a real Discord client.
            writeFileSync(path.join(temp, "windows/setup.js"), 'WScript.Echo("SETUP_REACHED");');
            writeFileSync(path.join(temp, "windows/plugin.txt"), payload + "changed");
            for (const checksum of [false, true]) {
                if (checksum) writeFileSync(path.join(temp, "windows/plugin.sha256"), read("windows/plugin.sha256"));
                for (const command of ["CHECK.cmd", "INSTALL.cmd"]) {
                    assert.throws(() => execFileSync(process.env.ComSpec, ["/d", "/c", command], {
                        cwd: temp, input: "x\r\n", encoding: "utf8", timeout: 30000
                    }), error => error.status === 1 && /Package incomplete/.test(error.stdout) &&
                        !/SETUP_REACHED|Ready for INSTALL/.test(error.stdout));
                }
            }
        } finally { rmSync(temp, { recursive: true, force: true }); }
    });

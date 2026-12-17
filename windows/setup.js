// SPDX-License-Identifier: MIT
// Windows Script Host (classic JScript). This helper works offline.
// It treats the installed renderer as text and never executes it.
var begin = "/* NotificationInbox:begin:v1 */";
var end = "/* NotificationInbox:end:v1 */";
var flavors = ["Discord", "DiscordCanary", "DiscordPTB"];

function check(ok, message) {
    if (!ok) throw new Error(message);
}

function unique(text, pattern, label) {
    var match = pattern.exec(text);
    check(match && !pattern.exec(text), "Unsupported or ambiguous Vencord " + label + ". No patch applied.");
    return match[1];
}

// Detect edits inside our block before replacing it. This checksum is for
// accidental changes, not authentication. Pre-1.5.1 blocks have no checksum.
function blockCheck(body) {
    var hash = 0;
    for (var n = 0; n < body.length; n++) hash = ((hash << 5) - hash + body.charCodeAt(n)) | 0;
    return "/* NotificationInbox:check:" + body.length + ":" + (hash >>> 0) + " */";
}

function withoutPlugin(text) {
    var i = text.indexOf(begin), j = text.indexOf(end);
    if (i < 0 && j < 0) return text;
    check(i >= 0 && j > i && text.lastIndexOf(begin) === i && text.lastIndexOf(end) === j,
        "Damaged NotificationInbox markers. Keep the current files and check your backup.");
    var block = text.substring(i + begin.length, j);
    var stamp = /^\/\* NotificationInbox:check:\d+:\d+ \*\//.exec(block);
    if (stamp) {
        block = block.substring(stamp[0].length);
        check(stamp[0] === blockCheck(block), "NotificationInbox block was modified. No plugin files changed.");
    }
    check(block.indexOf("// NotificationInbox for Vencord.") === 0 &&
          block.indexOf("vc.Plugins.plugins[plugin.name] = plugin;") >= 0 &&
          /\}\)\([\w$]+, [\w$]+\);\s*$/.test(block),
          "Unrecognized NotificationInbox block. Refusing to remove it.");
    return text.substring(0, i) + text.substring(j + end.length);
}

// Another add-on may put a closing marker comment just before the manager.
function atStatementBoundary(text, pos) {
    while (pos > 0) {
        while (pos && /\s/.test(text.charAt(pos - 1))) pos--;
        if (pos < 2 || text.substring(pos - 2, pos) !== "*/") break;
        pos = text.lastIndexOf("/*", pos - 2);
    }
    return pos > 0 && /[};]/.test(text.charAt(pos - 1));
}

function prepare(text, payload, uninstall) {
    check(text.indexOf("// Vencord ") === 0 && text.indexOf("var Vencord=") >= 0,
        "This renderer is not a supported Vencord desktop build.");
    var base = withoutPlugin(text);
    if (uninstall) return base;
    check(!/name:\s*["']NotificationInbox["']/.test(base),
        "NotificationInbox is already built into this Vencord installation.");
    var root = unique(base, /\(([\w$]+),\{Api:\(\)=>[\w$]+,Components:\(\)=>/g, "API");
    var meta = unique(base, /(?:,|var )([\w$]+)=\{\[[\w$]+\.name\]:\{folderName:"_api\//g, "plugin list");
    var init = unique(base, /\binitPluginManager:\(\)=>([\w$]+),/g, "startup");
    var start = unique(base, /\bstartAllPlugins:\(\)=>([\w$]+),/g, "plugin manager");
    var required = ["ServerListAPI", "Common:()=>", "Modal:()=>", "openModal:()=>",
        "definePluginSettings:()=>", "DataStore:()=>", "styleMap:()=>", "ErrorBoundary:()=>",
        "addServerListElement:()=>", "NavigationRouter:()=>", "userPlugin:"];
    for (var n = 0; n < required.length; n++) {
        check(base.indexOf(required[n]) >= 0, "Incompatible Vencord build. Missing " + required[n]);
    }
    // Other plugins can add statements before startup or append a large bundle.
    // Require one standalone manager call followed by the Init phase instead
    // of assuming a fixed distance from the end of renderer.js.
    var marker = init + "();", pos = -1, at = base.indexOf(marker);
    while (at >= 0) {
        if (atStatementBoundary(base, at)) {
            check(pos < 0, "Ambiguous Vencord startup sequence. No changes made.");
            pos = at;
        }
        at = base.indexOf(marker, at + marker.length);
    }
    var phase = start + '("Init")';
    var phasePos = base.indexOf(phase, pos + marker.length);
    check(pos >= 0 && phasePos >= 0 && atStatementBoundary(base, phasePos),
          "Cannot identify the Vencord startup sequence. No changes made.");
    // Keep the relative order of plugins installed after NotificationInbox.
    if (text.indexOf(begin) >= 0) {
        check(text.indexOf(begin) <= pos, "NotificationInbox moved after startup. No changes made.");
        pos = text.indexOf(begin);
    }
    check(payload.indexOf("__NI_VENCORD__, __NI_METADATA__") >= 0, "Incomplete plugin bundle.");
    var body = payload.split("__NI_VENCORD__").join(root).split("__NI_METADATA__").join(meta);
    var result = base.substring(0, pos) + begin + blockCheck(body) + body + end + base.substring(pos);
    check(withoutPlugin(result) === base, "The original renderer could not be preserved.");
    return result;
}

function orderVersions(a, b) {
    var av = a.split("."), bv = b.split(".");
    for (var i = 0; i < Math.max(av.length, bv.length); i++) {
        var d = Number(bv[i] || 0) - Number(av[i] || 0);
        if (d) return d;
    }
    return 0;
}

// Vencord Installer embeds a JSON-quoted UTF-8 path in its ASAR loader.
// Decode the literal only. Never evaluate script or pass the path to cmd.
function loaderRoot(bytes) {
    var pattern = /require\(\s*"((?:[^"\\]|\\\\|\\u0026|\\\/)*)"\s*\)/g;
    var match = pattern.exec(bytes);
    if (!match || pattern.exec(bytes)) return "";
    var target;
    try {
        target = decodeURIComponent(escape(match[1])).replace(/\\(\\|u0026|\/)/g, function (_, code) {
            return code === "u0026" ? "&" : "\\";
        }).replace(/\//g, "\\");
    } catch (e) { return ""; }
    if (!/^[A-Za-z]:\\/.test(target) || !/\\dist\\patcher\.js$/i.test(target)) return "";
    var parts = target.substring(3).split("\\");
    if (parts.length < 3) return "";
    for (var i = 0; i < parts.length; i++) {
        if (!parts[i] || /[\x00-\x1f<>:"|?*]|[. ]$/.test(parts[i])) return "";
    }
    return target.substring(0, target.length - "\\dist\\patcher.js".length);
}

function samePath(a, b) {
    return !!a && !!b && a.toLowerCase() === b.toLowerCase();
}

// app.asar starts with a binary header containing NULs. Inspect the small
// Vencord loader as bytes rather than reading a Discord archive as text.
function readLoader(path) {
    var stream = new ActiveXObject("ADODB.Stream");
    stream.Type = 1;
    stream.Open();
    try {
        stream.LoadFromFile(path);
        // ADO returns a byte SAFEARRAY, which classic JScript's VBArray
        // rejects on some Windows hosts. Pass it directly to MSXML instead.
        var doc = new ActiveXObject("Msxml2.DOMDocument.6.0");
        var node = doc.createElement("bytes");
        node.dataType = "bin.hex";
        node.nodeTypedValue = stream.Read();
        var hex = String(node.text).replace(/\s/g, "");
        check(hex.length === stream.Size * 2 && /^[0-9a-f]+$/i.test(hex),
            "Could not read the Discord loader: " + path);
        var result = "";
        for (var k = 0; k < hex.length; k += 2) {
            result += String.fromCharCode(parseInt(hex.substr(k, 2), 16));
        }
        return result;
    } finally { stream.Close(); }
}

function readText(path) {
    var stream = new ActiveXObject("ADODB.Stream");
    stream.Type = 2;
    stream.Charset = "utf-8";
    stream.Open();
    try {
        stream.LoadFromFile(path);
        return stream.ReadText(-1);
    } finally { stream.Close(); }
}

function writeNew(path, text) {
    var utf = new ActiveXObject("ADODB.Stream"), file = new ActiveXObject("ADODB.Stream");
    utf.Type = 2;
    utf.Charset = "utf-8";
    utf.Open();
    file.Type = 1;
    file.Open();
    try {
        utf.WriteText(text);
        utf.Position = 0;
        utf.Type = 1;
        utf.Position = 3; // Exclude the BOM added by ADODB.Stream.
        utf.CopyTo(file);
        file.SaveToFile(path, 1); // Fail if the destination already exists.
    } finally { file.Close(); utf.Close(); }
}

function windowsMain(action) {
    check(action === "install" || action === "uninstall" || action === "check", "Use CHECK.cmd, INSTALL.cmd or UNINSTALL.cmd.");
    var fs = new ActiveXObject("Scripting.FileSystemObject");
    var shell = new ActiveXObject("WScript.Shell"), env = shell.Environment("PROCESS");
    var standard = env("APPDATA") + "\\Vencord";
    var local = env("LOCALAPPDATA"), sys = env("SystemRoot") + "\\System32";
    var files = ["renderer.js", "renderer.css", "patcher.js", "preload.js"];
    var i, name;

    function regular(path) {
        return fs.FileExists(path) && fs.GetFile(path).Size > 0 && !(fs.GetFile(path).Attributes & 1024);
    }

    function folder(path) {
        check(fs.FolderExists(path) && !(fs.GetFolder(path).Attributes & 1024),
            "Missing folder or unsupported directory link: " + path);
    }

    var wmi = GetObject("winmgmts:\\\\.\\root\\cimv2");
    function processes() {
        var proc = new Enumerator(wmi.ExecQuery("SELECT Name, ProcessId, ExecutablePath FROM Win32_Process WHERE " +
            "Name='Discord.exe' OR Name='DiscordCanary.exe' OR Name='DiscordPTB.exe' OR Name='Update.exe'"));
        var result = [];
        for (; !proc.atEnd(); proc.moveNext()) {
            var item = proc.item();
            var location = String(item.ExecutablePath || "");
            var exe = location.toLowerCase();
            for (var k = 0; k < flavors.length; k++) {
                var client = flavors[k], base = (local + "\\" + client + "\\").toLowerCase();
                if (exe === base + "update.exe") throw new Error(client + " is updating. Wait until it finishes and retry.");
                if (String(item.Name).toLowerCase() !== client.toLowerCase() + ".exe") continue;
                check(exe.indexOf(base + "app-") === 0, "Unknown running " + client + " location. Close it and retry.");
                result.push({ name: client, pid: Number(item.ProcessId), path: location });
            }
        }
        return result;
    }

    function linkedRoot(app) {
        var asar = app + "\\resources\\app.asar";
        if (!regular(asar) || fs.GetFile(asar).Size >= 65536) return "";
        return loaderRoot(readLoader(asar));
    }

    function buildKind(path) {
        if (samePath(path, standard)) return "AppData";
        if (samePath(path, env("VENCORD_USER_DATA_DIR"))) return "VENCORD_USER_DATA_DIR";
        var data = env("DISCORD_USER_DATA_DIR");
        if (data && samePath(path, fs.GetParentFolderName(data) + "\\VencordData")) return "VencordData";
        var pkg = path + "\\package.json";
        if (regular(pkg) && fs.GetFile(pkg).Size < 262144 &&
            regular(path + "\\scripts\\runInstaller.mjs") && /"name"\s*:\s*"vencord"/i.test(readText(pkg))) {
            return "source / pnpm inject";
        }
        return "";
    }

    function newest(path) {
        var versions = [];
        for (var sub = new Enumerator(fs.GetFolder(path).SubFolders); !sub.atEnd(); sub.moveNext()) {
            var match = /^app-(\d+(?:\.\d+)*)$/i.exec(sub.item().Name);
            if (match) versions.push(match[1]);
        }
        return versions.length ? path + "\\app-" + versions.sort(orderVersions)[0] : "";
    }

    var running = processes(), launch = [], available = [], root = "", kind = "";
    var targets = {}, active = {};
    for (i = 0; i < running.length; i++) active[running[i].name] = true;
    for (i = 0; i < flavors.length; i++) {
        name = flavors[i];
        if (running.length && !active[name]) continue;
        var dir = local + "\\" + name;
        if (!fs.FolderExists(dir)) continue;
        var app = newest(dir);
        var problem = "", candidate = "", type = "";
        if (!regular(dir + "\\Update.exe")) problem = "Update.exe missing";
        else if (!app || !regular(app + "\\" + name + ".exe")) problem = "no complete app version";
        else {
            candidate = linkedRoot(app);
            if (!candidate) problem = "no recognized Vencord loader in the latest app version";
            else {
                type = buildKind(candidate);
                if (!type) problem = "unknown Vencord location. Check your source build or VENCORD_USER_DATA_DIR";
            }
        }
        WScript.Echo("       " + name + ": " + (problem || type));
        if (problem) continue;
        targets[name] = { root: candidate, kind: type };
        available.push(name);
    }
    check(available.length, "No verified Vencord link. Restart Discord after updates. For a source build, check pnpm inject.");
    if (!running.length) {
        check(available.length === 1, "Multiple Discord versions found. Open the one to restart, then retry.");
        launch.push(available[0]);
    }
    root = targets[available[0]].root;
    kind = targets[available[0]].kind;
    for (i = 0; i < running.length; i++) {
        name = running[i].name;
        check(targets[name] && samePath(targets[name].root, root) &&
              samePath(linkedRoot(fs.GetParentFolderName(running[i].path)), root),
              "Running Discord clients and latest versions must use the same Vencord build. Close other clients and retry.");
    }

    var dist = root + "\\dist", live = dist + "\\renderer.js", remove = action === "uninstall";
    // Keep source-build backups inside the checkout's ignored dist directory.
    var backupDir = kind === "source / pnpm inject" ? "dist\\notificationInbox-backup" : "dist.notificationInbox-backup";
    var archive = root + "\\" + backupDir;
    folder(root);
    folder(dist);
    for (i = 0; i < files.length; i++) check(regular(dist + "\\" + files[i]), "Missing or linked Vencord file: " + files[i]);
    check(fs.GetFile(live).Size < 16777216, "Unexpected renderer size.");
    var original = readText(live);
    var next = prepare(original, remove ? "" : readText(fs.GetAbsolutePathName("windows\\plugin.txt")), remove);
    check(withoutPlugin(next) === withoutPlugin(original), "Unexpected changes outside NotificationInbox.");
    WScript.Echo("       Verified: all renderer code outside NotificationInbox stays unchanged.");
    WScript.Echo("       Verifica completata: il codice degli altri plugin resta invariato.");
    if (action === "check") {
        WScript.Echo("       Compatible build. " + (original === next ? "Already installed." : "Ready for INSTALL.cmd."));
        return;
    }
    if (original === next) {
        WScript.Echo(remove ? "       Already removed." : "       Already installed. No restart needed.");
        return;
    }

    WScript.Echo(" [2/5] Preparing the new file and verifying the backup...");
    if (!fs.FolderExists(archive)) fs.CreateFolder(archive);
    folder(archive);
    var slot = "copy-" + new Date().getTime() + "-" + Math.floor(Math.random() * 100000);
    var work = archive + "\\" + slot;
    fs.CreateFolder(work);
    var backup = work + "\\renderer.js", staged = work + "\\new.tmp";
    fs.CopyFile(live, backup, false);
    check(fs.GetFile(live).Size === fs.GetFile(backup).Size && readText(backup) === original, "Backup verification failed.");
    WScript.Echo("       Backup: " + backup);
    writeNew(staged, next);
    check(readText(staged) === next, "Staging verification failed.");
    shell.CurrentDirectory = root;

    function swap(file) {
        // Only fixed relative paths and a locally generated numeric ID enter cmd.
        var cmd = '"' + sys + '\\cmd.exe" /d /c move /y ' + backupDir + '\\' +
            slot + '\\' + file + ' dist\\renderer.js';
        check(shell.Run(cmd, 0, true) === 0, "Windows could not replace renderer.js.");
    }

    var reopen = true, replaced = false;
    try {
        WScript.Echo(" [3/5] Closing verified Discord clients...");
        for (i = 0; i < running.length; i++) {
            var p = running[i];
            if (("," + launch.join(",") + ",").indexOf("," + p.name + ",") < 0) launch.push(p.name);
            // Match both the recorded PID and image. A child may exit with its parent.
            shell.Run('"' + sys + '\\taskkill.exe" /F /PID ' + p.pid + ' /FI "IMAGENAME eq ' + p.name + '.exe"', 0, true);
        }
        if (running.length) WScript.Sleep(1500);
        check(!processes().length, "Discord is still running. No files replaced.");
        check(readText(live) === original, "Vencord changed during setup. Please try again.");
        WScript.Echo(" [4/5] Applying " + action + " and reopening Discord...");
        for (i = 0; i < available.length; i++) {
            var current = newest(local + "\\" + available[i]);
            check(current && samePath(linkedRoot(current), root), "Discord changed during setup. Please try again.");
        }
        swap("new.tmp");
        replaced = true;
        check(readText(live) === next, "Installed file verification failed.");
    } catch (error) {
        if (replaced || !fs.FileExists(live)) {
            reopen = false;
            WScript.Echo("       Restoring the previous renderer...");
            fs.CopyFile(backup, work + "\\restore.tmp", false);
            swap("restore.tmp");
            check(readText(live) === original, "Recovery failed. Restore manually from " + backup);
            reopen = true;
        }
        throw error;
    } finally {
        if (reopen) {
            for (i = 0; i < launch.length; i++) {
                name = launch[i];
                try {
                    var path = local + "\\" + name + "\\Update.exe";
                    if (!regular(path)) throw new Error("Missing launcher");
                    shell.Run('"' + path + '" --processStart ' + name + '.exe', 1, false);
                } catch (launchError) {
                    WScript.Echo("       Could not restart " + name + ". Open it manually.");
                }
            }
        }
    }
}

if (typeof WScript !== "undefined") {
    try { windowsMain(WScript.Arguments(0)); }
    catch (error) {
        WScript.Echo(" ERROR: " + (error.description || error.message || String(error)));
        WScript.Quit(1);
    }
} else if (typeof module !== "undefined") {
    module.exports = { prepare: prepare, orderVersions: orderVersions, loaderRoot: loaderRoot, windowsMain: windowsMain };
}

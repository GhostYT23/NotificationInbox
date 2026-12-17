// SPDX-License-Identifier: MIT
// Treat public issue text as data. Only fixed labels may leave this module.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const areas = new Map([
    ["Missing or duplicate alerts", "area: notifications"],
    ["Avvisi mancanti o doppi", "area: notifications"],
    ["Wrong destination", "area: navigation"],
    ["Destinazione sbagliata", "area: navigation"],
    ["Bell, badge or layout", "area: interface"],
    ["Campanella, contatore o grafica", "area: interface"],
    ["History or read status", "area: history"],
    ["Cronologia o stato di lettura", "area: history"],
    ["Attachments and previews", "area: media"],
    ["Allegati e anteprime", "area: media"],
    ["Age-restricted channels", "area: restricted"],
    ["Canali con limiti di età", "area: restricted"],
    ["Settings or translations", "area: settings"],
    ["Impostazioni o traduzioni", "area: settings"]
]);

export function classify(issue) {
    const labels = new Set(["needs triage"]);
    const sections = (issue.body ?? "").replaceAll("\r", "").trim().split(/^### /m);
    const [heading, value] = (sections[1] ?? "").split(/\n+/);
    const [buildHeading, build] = (sections[2] ?? "").split(/\n+/);
    const [pluginHeading, plugins] = (sections[3] ?? "").split(/\n+/);
    const bug = heading === "Affected area" || heading === "Dove si verifica il problema?";
    const setup = heading === "Operation" || heading === "Operazione";
    if (bug || setup) {
        labels.add("bug");
        if (bug && areas.has(value)) labels.add(areas.get(value));
        if (setup) {
            labels.add("installation");
            if (/^(INSTALL|UNINSTALL|CHECK)\.cmd( |$)/.test(value)) labels.add("platform: windows");
            if (["Source build", "Compilazione dai sorgenti"].includes(value)) labels.add("build: source");
        }
        if (["Vencord installation", "Installazione di Vencord"].includes(buildHeading)) {
            if (["Source build (pnpm inject)", "Sorgenti (pnpm inject)"].includes(build)) labels.add("build: source");
        }
        if (["Additional plugins", "Plugin aggiuntivi"].includes(pluginHeading) && plugins?.trim() &&
            !/^(?:_?No response_?|none|no|nessuno|nessuna risposta|n\/a|-)$/i.test(plugins.trim())) {
            labels.add("additional plugins");
        }
    }
    const applied = new Set((issue.labels ?? []).map(label => label.name));
    return [...labels].filter(label => !applied.has(label));
}

if (import.meta.main) {
    const { issue, action } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
    if (action !== "opened" || !Number.isSafeInteger(issue?.number) || issue.pull_request) {
        throw new Error("Expected a newly opened issue");
    }
    const labels = classify(issue);
    if (labels.length) {
        execFileSync("gh", ["api", "-X", "POST",
            `repos/${process.env.GITHUB_REPOSITORY}/issues/${issue.number}/labels`, "--input", "-", "--silent"],
        { input: JSON.stringify({ labels }) });
    }
}

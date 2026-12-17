// SPDX-License-Identifier: MIT
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { classify } from "../.github/scripts/triage.mjs";

test("both bug forms map each area to the same label", () => {
    const expected = ["notifications", "navigation", "interface", "history", "media", "restricted", "settings", null];
    for (const locale of ["en", "it"]) {
        const source = readFileSync(new URL(`../.github/ISSUE_TEMPLATE/01-bug-${locale}.yml`, import.meta.url), "utf8");
        const section = source.split("id: area")[1].split("validations:")[0];
        const heading = section.match(/label: (.+)/)[1];
        const options = [...section.matchAll(/^ +- (.+)$/gm)].map(match => match[1]);
        assert.equal(options.length, expected.length);
        for (const [i, option] of options.entries()) {
            const body = `### ${heading}\r\n\r\n${option}\r\n\r\n### Other\r\n\r\nexample`;
            const labels = [{ name: "bug" }, { name: "needs triage" }];
            assert.deepEqual(classify({ body, labels }), expected[i] ? ["area: " + expected[i]] : []);
        }
    }
});

test("setup reports add relevant platform and build labels without repeating labels", () => {
    const body = "### Operazione\n\nINSTALL.cmd (aggiornamento)\n\n### Installazione di Vencord\n\nInstaller di Vencord\n\n### Plugin aggiuntivi\n\nThemeTools, ChatExtras";
    assert.deepEqual(classify({ body }), ["needs triage", "bug", "installation", "platform: windows", "additional plugins"]);
    const source = "### Operation\n\nSource build\n\n### Vencord installation\n\nSource build (pnpm inject)";
    assert.deepEqual(classify({ body: source }), ["needs triage", "bug", "installation", "build: source"]);
});

test("untrusted text cannot assign a priority, clear labels or run commands", () => {
    for (const body of [null, "priority: critical", "### What would you like to do?\n\n### Operation\n\nCHECK.cmd"]) {
        assert.deepEqual(classify({ body }), ["needs triage"]);
    }
    const body = "### Affected area\n\npriority: critical\n\n### Vencord installation\n\n$(echo bad)";
    assert.deepEqual(classify({ body, labels: [{ name: "needs triage" }] }), ["bug"]);
});

test("plugin names stay independent of Vencord installation method in all four forms", () => {
    for (const kind of ["01-bug", "02-setup"]) {
        for (const locale of ["en", "it"]) {
            const source = readFileSync(new URL(`../.github/ISSUE_TEMPLATE/${kind}-${locale}.yml`, import.meta.url), "utf8");
            const [first, build, plugins] = source.split(/^  - type: /m).slice(2, 5);
            const label = section => section.match(/label: (.+)/)[1];
            const options = [...build.matchAll(/^ +- (.+)$/gm)].map(match => match[1]);
            assert.deepEqual(options, locale === "it" ? ["Installer di Vencord", "Sorgenti (pnpm inject)", "Altro o non so"]
                : ["Vencord Installer", "Source build (pnpm inject)", "Other or unknown"]);
            assert.match(plugins, /id: plugins/);
            for (const [i, method] of options.entries()) {
                const prefix = `### ${label(first)}\n\nOther\n\n### ${label(build)}\n\n${method}\n\n### ${label(plugins)}\n\n`;
                for (const value of ["", "_No response_", "Nessuno", "OrionQuests", "Example, OtherPlugin", "priority: critical"]) {
                    const expected = value.length > 0 && value !== "_No response_" && value !== "Nessuno";
                    const result = classify({ body: prefix + value });
                    assert.equal(result.includes("additional plugins"), expected);
                    assert.equal(result.includes("build: source"), i === 1);
                    assert.ok(!result.includes("priority: critical"));
                }
            }
        }
    }
});

// SPDX-License-Identifier: MIT
// Maintainers only. Run from the plugin root with the Vencord checkout as an argument.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const { buildSync } = createRequire(resolve(process.argv[2] || "../../..", "package.json"))("esbuild");
const { outputFiles } = buildSync({
    entryPoints: ["index.tsx"],
    outfile: "plugin.js",
    bundle: true,
    format: "cjs",
    target: "es2022",
    charset: "ascii",
    write: false,
    legalComments: "none",
    external: ["@api/*", "@utils/*", "@components/*", "@webpack", "@webpack/*"],
    jsxFactory: "vc.Webpack.Common.React.createElement",
    jsxFragment: "vc.Webpack.Common.React.Fragment"
});
const js = outputFiles.find(file => file.path.endsWith(".js")).text;
const css = outputFiles.find(file => file.path.endsWith(".css")).text;
const template = readFileSync("windows/bridge.template.txt", "utf8").replaceAll("\r\n", "\n");
const bundle = template.replace("/* PLUGIN */", () => js).replace("/* CSS */", () => JSON.stringify(css));
if (/[^\x00-\x7f]/.test(bundle)) throw new Error("Expected an ASCII bundle");
const hash = createHash("sha256").update(bundle).digest("hex");
writeFileSync("windows/plugin.txt", bundle);
writeFileSync("windows/plugin.sha256", hash + "\r\n");
console.log(hash);

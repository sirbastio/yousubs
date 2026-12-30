import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { build } from "esbuild";

await rm("dist", { recursive: true, force: true });
await cp("static", "dist", { recursive: true });

const { version } = JSON.parse(await readFile("package.json", "utf8"));
const manifest = JSON.parse(await readFile("static/manifest.json", "utf8"));
if (process.argv.includes("--local")) manifest.name = "YouSubs (local)";
await writeFile("dist/manifest.json", `${JSON.stringify({ ...manifest, version }, null, 2)}\n`);

await build({
  entryPoints: ["src/content.tsx", "src/page.ts", "src/popup.tsx", "src/background.ts"],
  outdir: "dist",
  bundle: true,
  minify: true,
  charset: "utf8",
  format: "iife",
  target: "chrome120",
  loader: { ".css": "text" },
  jsx: "automatic",
  jsxImportSource: "preact",
  logLevel: "info",
});

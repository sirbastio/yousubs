import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const archive = resolve("release", `yousubs-${version}.zip`);
mkdirSync("release", { recursive: true });
rmSync(archive, { force: true });
execFileSync("zip", ["-qr", archive, "."], { cwd: "dist" });
console.log(archive);

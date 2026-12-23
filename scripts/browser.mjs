import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

export async function openYouTubeWithExtension() {
  const extension = resolve("dist");
  const profile = mkdtempSync(join(tmpdir(), "yousubs-"));
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium",
    executablePath: process.env.CHROMIUM_PATH,
    headless: true,
    viewport: { width: 1440, height: 900 },
    args: ["--mute-audio", `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  const page = await context.newPage();
  return { context, page };
}

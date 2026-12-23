import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

export async function openYouTubeWithExtension({ dark = false, viewport = { width: 1440, height: 900 } } = {}) {
  const extension = resolve("dist");
  const profile = mkdtempSync(join(tmpdir(), "yousubs-"));
  const context = await chromium.launchPersistentContext(profile, {
    channel: "chromium",
    executablePath: process.env.CHROMIUM_PATH,
    headless: true,
    viewport,
    colorScheme: dark ? "dark" : "light",
    args: ["--mute-audio", `--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  const page = await context.newPage();
  return { context, page };
}

import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { channels, videos } from "./sample.mjs";
import { ACCOUNT, answerAsYouTube, savedGroups } from "./youtube.mjs";

const PICTURES = "docs/store";
const dataUrl = (type, body) => `data:${type};base64,${Buffer.from(body).toString("base64")}`;
const fonts = [400, 500, 700, 800]
  .map((weight) => {
    const file = readFileSync(`node_modules/@fontsource/roboto/files/roboto-latin-${weight}-normal.woff2`);
    return `@font-face { font-family: Roboto; font-weight: ${weight}; src: url(${dataUrl("font/woff2", file)}); }`;
  })
  .join("");

const extension = resolve("dist");
const look = { dark: false };
const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "yousubs-pictures-")), {
  channel: "chromium",
  executablePath: process.env.CHROMIUM_PATH,
  headless: true,
  viewport: { width: 960, height: 760 },
  deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
});
await answerAsYouTube(context, look);
const page = await context.newPage();

async function saveSampleGroups() {
  // Chrome names an unpacked extension after its folder.
  const letters = [...createHash("sha256").update(extension).digest("hex").slice(0, 32)];
  const id = letters.map((digit) => String.fromCharCode(97 + Number.parseInt(digit, 16))).join("");
  await page.goto(`chrome-extension://${id}/manifest.json`);
  const account = createHash("sha256").update(ACCOUNT).digest("hex").slice(0, 8);
  const buckets = {};
  for (const channel of channels.filter(({ group }) => group)) {
    let hash = 0;
    for (const character of channel.id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
    (buckets[`c${hash % 64}`] ??= {})[channel.id] = [channel.name, account, channel.group];
  }
  const listed = videos.filter(({ isShort }) => !isShort).map(({ id, channel }) => ({ id, channel }));
  const ids = listed.map(({ id }) => id);
  const seen = Object.fromEntries(savedGroups().map(([id]) => [id, ["science", "music"].includes(id) ? ["older"] : ids]));
  await page.evaluate(
    async ([sync, local]) => {
      await chrome.storage.sync.set(sync);
      await chrome.storage.local.set(local);
    },
    [{ groups: savedGroups(), ...buckets }, { latest: { [account]: { read: Date.now(), failed: false, videos: listed, seen } } }],
  );
}

async function open(address, size) {
  await page.setViewportSize(size);
  await page.goto(`https://www.youtube.com${address}`);
  await page.addStyleTag({ content: fonts });
  await page.locator("#yousubs-sidebar .side-link").first().waitFor();
}

async function photo(clip) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  return dataUrl("image/png", await page.screenshot({ clip }));
}

const icon = dataUrl("image/svg+xml", readFileSync("docs/store/icon.svg"));

// `ui` and `notes` are placed on a 1280 × 800 picture.
async function compose(name, { dark = false, title, text, points = [], ui, notes = [] }) {
  const sheet = await context.newPage();
  await sheet.setViewportSize({ width: 1280, height: 800 });
  await sheet.setContent(`<!doctype html><style>${fonts}
    body { margin: 0; width: 1280px; height: 800px; overflow: hidden; position: relative; font-family: Roboto; -webkit-font-smoothing: antialiased; background: ${dark ? "#1b1b1d" : "#ffe9ec"}; color: ${dark ? "#fff" : "#16080b"}; }
    .words { position: absolute; left: 56px; top: 0; bottom: 0; width: 352px; display: flex; flex-direction: column; justify-content: center; }
    .brand { position: absolute; left: 56px; top: 44px; display: flex; align-items: center; gap: 12px; font-size: 24px; font-weight: 700; } .brand img { width: 40px; }
    h1 { margin: 0; font-size: 50px; line-height: 54px; font-weight: 800; letter-spacing: -1.2px; text-wrap: balance; }
    p { margin: 20px 0 0; font-size: 22px; line-height: 31px; color: ${dark ? "#c9c9ce" : "#5a3d43"}; }
    ul { margin: 24px 0 0; padding: 0; list-style: none; } li { display: flex; gap: 12px; padding: 7px 0; font-size: 20px; line-height: 27px; font-weight: 500; } li::before { content: ""; flex: none; width: 10px; height: 10px; margin-top: 9px; border-radius: 50%; background: #ff0033; }
    .ui { position: absolute; border-radius: 18px; box-shadow: 0 24px 70px rgb(${dark ? "0 0 0 / .55" : "90 0 20 / .2"}); }
    .note { position: absolute; padding: 9px 15px; border-radius: 10px; background: #ff0033; color: #fff; font-size: 19px; line-height: 24px; font-weight: 700; white-space: nowrap; box-shadow: 0 6px 18px rgb(0 0 0 / .25); }
  </style><div class="brand"><img src="${icon}" alt="">YouSubs</div>
  <div class="words"><h1>${title}</h1><p>${text}</p>${points.length ? `<ul>${points.map((point) => `<li>${point}</li>`).join("")}</ul>` : ""}</div>
  ${ui.map(({ image, x, y, width }) => `<img class="ui" src="${image}" style="left:${x}px;top:${y}px;width:${width}px">`).join("")}
  ${notes.map(({ text, x, y }) => `<div class="note" style="left:${x}px;top:${y}px">${text}</div>`).join("")}`);
  await sheet.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((image) => image.decode())]));
  // The store wants exactly 1280 × 800, and this browser draws at twice that.
  await sheet.screenshot({ path: `${PICTURES}/${name}.png`, scale: "css" });
  await sheet.close();
}

await saveSampleGroups();
const view = page.locator("#yousubs-view");
const sidebar = page.locator("#yousubs-sidebar");

await open("/feed/subscriptions?yousubs=cooking", { width: 980, height: 800 });
await view.locator(".video").nth(3).waitFor();
await compose("1-groups", {
  title: "A simple YouTube subscription manager",
  text: "Sort your channels into groups, right inside YouTube. No bloat.",
  points: ["No account", "No ads or tracking", "Free and open source"],
  ui: [{ image: await photo({ x: 0, y: 56, width: 980, height: 744 }), x: 440, y: 118, width: 800 }],
  notes: [
    { text: "Your groups", x: 462, y: 566 },
    { text: "Search and switches", x: 868, y: 92 },
    { text: "Only this group's videos", x: 806, y: 704 },
  ],
});

const cook = channels[1].id;
await open(`/channel/${cook}`, { width: 900, height: 700 });
await page.locator("#yousubs-button button").first().click();
await compose("2-add-to-group", {
  title: "Add any channel in two clicks",
  text: "The button sits next to Subscribe on channels, videos and Shorts.",
  points: ["A channel can be in several groups", "Make a new group on the spot"],
  ui: [{ image: await photo({ x: 240, y: 190, width: 560, height: 500 }), x: 452, y: 62, width: 790 }],
});

await open("/feed/subscriptions?yousubs=cooking", { width: 980, height: 800 });
await view.locator(".video").first().waitFor();
const list = await photo({ x: 0, y: 56, width: 240, height: 546 });
await view.getByRole("button", { name: "Edit Cooking" }).click();
await view.getByRole("button", { name: "Change icon" }).click();
await view.locator(".icon-choices").waitFor();
await page.mouse.move(400, 700);
const box = await view.locator(".popover:popover-open").boundingBox();
await compose("3-sidebar-and-icons", {
  title: "Right in YouTube's sidebar",
  text: "Your groups look like they were always there.",
  points: ["A blue dot means new videos", "Pick from over 100 icons", "Drag groups into any order"],
  ui: [
    { image: await photo({ x: box.x, y: box.y, width: box.width, height: box.height }), x: 856, y: 214, width: 372 },
    { image: list, x: 478, y: 36, width: 320 },
  ],
});

await open("/feed/subscriptions?yousubs=cooking", { width: 980, height: 1500 });
await view.locator(".short").first().waitFor();
const shelf = await view.locator(".shorts").boundingBox();
await compose("4-hide-watched-and-shorts", {
  title: "Skip what you've seen",
  text: "Every group has its own search and simple switches.",
  points: ["Hide watched videos", "Shorts on their own shelf, or off", "See how far you got"],
  ui: [
    { image: await photo({ x: 240, y: 72, width: 740, height: 398 }), x: 452, y: 28, width: 772 },
    { image: await photo({ x: 240, y: shelf.y - 6, width: 740, height: 480 }), x: 452, y: 466, width: 772 },
  ],
});

look.dark = true;
await open("/feed/subscriptions?yousubs=ungrouped", { width: 900, height: 760 });
await view.locator(".channel").first().waitFor();
for (const name of ["Quiet Trails", "City on Foot", "Long Way Home"]) await view.getByRole("checkbox", { name }).check();
await view.getByRole("button", { name: "Add selected channels to a group" }).click();
await compose("5-sort-many", {
  dark: true,
  title: "Sort many channels at once",
  text: "Your subscriptions are already in Ungrouped, ready to sort.",
  points: ["Tick channels, pick a group", "Works in dark theme too"],
  ui: [{ image: await photo({ x: 240, y: 56, width: 660, height: 640 }), x: 452, y: 62, width: 790 }],
});

await context.close();

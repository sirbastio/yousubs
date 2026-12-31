import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { channels, newcomer } from "./sample.mjs";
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
const look = { channels, dark: false, avatars: {}, descriptions: {}, videos: [] };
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
page.setDefaultTimeout(15_000);

// Reads the avatars, descriptions and newest videos from inside a YouTube page, as the extension does.
async function readChannels() {
  await page.goto("https://www.youtube.com/feed/subscriptions");
  const read = await page.evaluate(async (ids) => {
    const text = async (address) => {
      for (let tries = 0; tries < 12; tries++) {
        const response = await fetch(address, { headers: { "Accept-Language": "en" } });
        if (response.ok) return response.text();
        await new Promise((done) => setTimeout(done, 1500));
      }
      throw new Error(`YouTube didn't answer for ${address}`);
    };
    const one = async (id) => {
      const about = await text(`/channel/${id}`);
      const avatar = /"avatar":\{"thumbnails":\[\{"url":"([^"]+)"/.exec(about)?.[1];
      const description = JSON.parse(/"channelMetadataRenderer":\{"title":"(?:[^"\\]|\\.)*","description":("(?:[^"\\]|\\.)*")/.exec(about)?.[1] ?? '""');
      const uploads = await text(`/playlist?list=${id.replace(/^UC/, "UULF")}`);
      const videos = [...new Set([...uploads.matchAll(/"contentId":"([\w-]{11})"/g)].map(([, video]) => video))];
      return { id, avatar, description, videos: videos.slice(0, 5) };
    };
    const found = [];
    for (let at = 0; at < ids.length; at += 5) found.push(...(await Promise.all(ids.slice(at, at + 5).map(one))));
    return found;
  }, [...new Set([...channels, ...newcomer].map(({ id }) => id))]);
  look.avatars = Object.fromEntries(read.map(({ id, avatar }) => [id, avatar]));
  look.descriptions = Object.fromEntries(read.map(({ id, description }) => [id, description]));
  const watched = { "UC6107grRI4m0o2-emgoDnAA": 62, "UCsXVk37bltHxD1rDPwtNM8Q": 35 };
  look.videos = read.filter(({ id }) => channels.some((channel) => channel.id === id)).flatMap(({ id, videos }) =>
    videos.map((video, at) => ({ id: video, channel: id, percent: at === 0 ? watched[id] : 0 })),
  );
}

// Chrome names an unpacked extension after its folder.
const letters = [...createHash("sha256").update(extension).digest("hex").slice(0, 32)];
const id = letters.map((digit) => String.fromCharCode(97 + Number.parseInt(digit, 16))).join("");

async function saveSampleGroups(groups, sorted) {
  await page.goto(`chrome-extension://${id}/manifest.json`);
  const account = createHash("sha256").update(ACCOUNT).digest("hex").slice(0, 8);
  const buckets = {};
  for (const channel of sorted.filter(({ group }) => group)) {
    let hash = 0;
    for (const character of channel.id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
    (buckets[`c${hash % 64}`] ??= {})[channel.id] = [channel.name, account, channel.group];
  }
  const listed = look.videos;
  const ids = listed.map(({ id }) => id);
  const seen = Object.fromEntries(groups.map(([id]) => [id, ["tech", "music"].includes(id) ? ["older"] : ids]));
  await page.evaluate(
    async ([sync, local]) => {
      await Promise.all([chrome.storage.sync.clear(), chrome.storage.local.clear()]);
      await chrome.storage.sync.set(sync);
      await chrome.storage.local.set(local);
    },
    [{ groups, ...buckets }, { avatars: look.avatars, latest: { [account]: { read: Date.now(), failed: false, videos: listed, seen } } }],
  );
}

async function open(address, size) {
  await page.setViewportSize(size);
  await page.goto(`https://www.youtube.com${address}`);
  await page.addStyleTag({ content: fonts });
  await page.locator("#yousubs-sidebar .side-link, #yousubs-button button").first().waitFor();
}

async function photo(clip) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(500);
  return dataUrl("image/png", await page.screenshot({ clip }));
}

const icon = dataUrl("image/svg+xml", readFileSync("docs/store/icon.svg"));

// A curve from one point to another, bent towards the middle point, with a head that follows its end.
function arrow([x1, y1, cx, cy, x2, y2]) {
  const angle = Math.atan2(y2 - cy, x2 - cx);
  const side = (turn) => `${x2 - 24 * Math.cos(angle + turn)} ${y2 - 24 * Math.sin(angle + turn)}`;
  return `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}M${side(0.55)}L${x2} ${y2}L${side(-0.55)}`;
}

// `ui` and `notes` are placed on a 1280 × 800 picture. A note's `arrows` run from its label to what it names.
async function compose(name, { dark = false, title, points, ui, notes }) {
  const sheet = await context.newPage();
  await sheet.setViewportSize({ width: 1280, height: 800 });
  await sheet.setContent(`<!doctype html><style>${fonts}
    body { margin: 0; width: 1280px; height: 800px; overflow: hidden; position: relative; font-family: Roboto; -webkit-font-smoothing: antialiased; background: ${dark ? "#1b1b1d" : "#ffe9ec"}; color: ${dark ? "#fff" : "#16080b"}; }
    .words { position: absolute; left: 44px; top: 40px; bottom: 0; width: 384px; display: flex; flex-direction: column; justify-content: center; }
    .brand { position: absolute; left: 44px; top: 44px; display: flex; align-items: center; gap: 12px; font-size: 32px; font-weight: 700; } .brand img { width: 52px; }
    h1 { margin: 0; font-size: 66px; line-height: 68px; font-weight: 800; letter-spacing: -2px; text-wrap: balance; }
    ul { margin: 28px 0 0; padding: 0; list-style: none; } li { display: flex; gap: 16px; padding: 9px 0; font-size: 39px; line-height: 46px; font-weight: 700; letter-spacing: -0.5px; white-space: nowrap; } li::before { content: ""; flex: none; width: 16px; height: 16px; margin-top: 15px; border-radius: 50%; background: #ff0033; }
    .ui { position: absolute; border-radius: 18px; box-shadow: 0 24px 70px rgb(${dark ? "0 0 0 / .55" : "90 0 20 / .2"}); }
    .arrows { position: absolute; left: 0; top: 0; } .arrows path { fill: none; stroke-linecap: round; stroke-linejoin: round; } .halo { stroke: ${dark ? "#0f0f0f" : "#fff"}; stroke-width: 14; } .line { stroke: #ff0033; stroke-width: 7; }
    .note { position: absolute; padding: 11px 22px; border-radius: 16px; background: #ff0033; color: #fff; font-size: 32px; line-height: 40px; font-weight: 700; white-space: nowrap; box-shadow: 0 6px 18px rgb(0 0 0 / .25); }
  </style><div class="brand"><img src="${icon}" alt="">YouSubs</div>
  <div class="words"><h1>${title}</h1><ul>${points.map((point) => `<li>${point}</li>`).join("")}</ul></div>
  ${ui.map(({ image, x, y, width }) => `<img class="ui" src="${image}" style="left:${x}px;top:${y}px;width:${width}px">`).join("")}
  <svg class="arrows" width="1280" height="800" viewBox="0 0 1280 800">${["halo", "line"].map((kind) => notes.flatMap(({ arrows = [] }) => arrows).map((points) => `<path class="${kind}" d="${arrow(points)}"/>`).join("")).join("")}</svg>
  ${notes.map(({ text, x, y }) => `<div class="note" style="left:${x}px;top:${y}px">${text}</div>`).join("")}`);
  await sheet.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((image) => image.decode())]));
  // The store wants exactly 1280 × 800, and this browser draws at twice that.
  await sheet.screenshot({ path: `${PICTURES}/${name}.png`, scale: "css" });
  await sheet.close();
}

// The small tile the store shows beside other extensions.
const tile = await context.newPage();
await tile.setViewportSize({ width: 440, height: 280 });
await tile.setContent(`<!doctype html><style>${fonts} body { margin: 0; height: 280px; display: flex; flex-direction: column; align-items: center; justify-content: center; font-family: Roboto; background: #ffe9ec; color: #16080b; } div { display: flex; align-items: center; gap: 18px; font-size: 72px; line-height: 80px; font-weight: 800; letter-spacing: -2.5px; } img { width: 92px; } p { margin: 22px 0 0; padding: 10px 24px; border-radius: 16px; background: #ff0033; color: #fff; font-size: 34px; line-height: 40px; font-weight: 700; }</style><div><img src="${icon}" alt="">YouSubs</div><p>Free. No bloat.</p>`);
await tile.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((image) => image.decode())]));
await tile.screenshot({ path: `${PICTURES}/tile.png`, scale: "css" });
await tile.close();

await readChannels();
await saveSampleGroups(savedGroups(), channels);
const view = page.locator("#yousubs-view");
const sidebar = page.locator("#yousubs-sidebar");

await open("/feed/subscriptions?yousubs=science", { width: 700, height: 900 });
await view.locator(".video").nth(1).waitFor();
await compose("1-groups", {
  title: "A simple YouTube subscription manager",
  points: ["Feels native", "No bloat", "Free forever"],
  ui: [
    { image: await photo({ x: 240, y: 56, width: 460, height: 560 }), x: 940, y: 122, width: 575 },
    { image: await photo({ x: 0, y: 212, width: 240, height: 296 }), x: 436, y: 122, width: 522 },
  ],
  notes: [
    { text: "Your groups", x: 452, y: 32, arrows: [[684, 64, 958, 66, 924, 232]] },
    { text: "Their videos", x: 1016, y: 32, arrows: [[1200, 94, 1226, 172, 1174, 196]] },
  ],
});

await saveSampleGroups(savedGroups(), channels.slice(1));
await open(`/channel/${channels[0].id}`, { width: 1400, height: 1000 });
await page.addStyleTag({ content: "ytd-channel-video-player-renderer { display: none !important; }" });
await page.waitForTimeout(3000);
await page.locator("#yousubs-button button").first().click();
await page.locator("#yousubs-button .suggested-mark").first().waitFor();
const button = await page.locator("#yousubs-button").boundingBox();
await compose("2-add-to-group", {
  title: "Add any channel",
  points: ["Two clicks", "Shorts too"],
  ui: [{ image: await photo({ x: button.x - 326, y: button.y - 153, width: 680, height: 609 }), x: 452, y: 112, width: 768 }],
  notes: [{ text: "Suggested for you", x: 938, y: 28, arrows: [[1210, 92, 1254, 330, 1124, 406]] }],
});

await saveSampleGroups(savedGroups(), channels);
await open("/feed/subscriptions?yousubs=science", { width: 800, height: 800 });
await view.locator(".video").first().waitFor();
await view.getByRole("button", { name: "Edit Science" }).click();
await view.getByRole("button", { name: "Change icon" }).click();
await view.locator(".icon-choices").waitFor();
await page.mouse.move(400, 700);
const box = await view.locator(".popover:popover-open").boundingBox();
const icons = await photo({ x: box.x, y: box.y, width: box.width, height: box.height });
await page.setViewportSize({ width: 300, height: 560 });
await page.goto(`chrome-extension://${id}/popup.html`);
await page.addStyleTag({ content: fonts });
const popup = await page.locator(".popup").boundingBox();
await compose("3-toolbar-and-icons", {
  title: "One click away",
  points: ["Open from any tab", "Over 100 icons", "Synced by Chrome"],
  ui: [
    { image: await photo({ x: 0, y: 0, width: 300, height: popup.height - 54 }), x: 440, y: 28, width: 460 },
    { image: icons, x: 918, y: 176, width: 350 },
  ],
  notes: [
    { text: "New videos", x: 964, y: 44, arrows: [[968, 80, 908, 94, 870, 184]] },
    { text: "Make it yours", x: 918, y: 680, arrows: [[1160, 712, 1222, 702, 1212, 574]] },
  ],
});

await open("/feed/subscriptions?yousubs=science", { width: 800, height: 1500 });
await view.locator(".short").first().waitFor();
const shelf = await view.locator(".shorts").boundingBox();
await view.getByRole("button", { name: "Options" }).click();
await compose("4-hide-watched-and-shorts", {
  title: "Skip what you've seen",
  points: ["Hide watched", "Shorts on or off"],
  ui: [
    { image: await photo({ x: 240, y: 72, width: 560, height: 275 }), x: 452, y: 28, width: 800 },
    { image: await photo({ x: 240, y: shelf.y - 6, width: 560, height: 280 }), x: 452, y: 446, width: 800 },
  ],
  notes: [{ text: "Options", x: 862, y: 52, arrows: [[1018, 82, 1100, 90, 1166, 142]] }],
});

look.dark = true;
look.channels = newcomer;
await saveSampleGroups([], []);
await open("/feed/subscriptions?yousubs=ungrouped", { width: 830, height: 1100 });
await view.locator(".channel").first().waitFor();
await view.getByRole("button", { name: "Suggest groups" }).click();
await view.locator(".suggested").first().waitFor({ timeout: 30_000 });
await compose("5-suggested-groups", {
  dark: true,
  title: "Sorted for you",
  points: ["By topic", "You choose", "Dark theme too"],
  ui: [{ image: await photo({ x: 240, y: 72, width: 590, height: 560 }), x: 452, y: 40, width: 800 }],
  notes: [],
});

await context.close();

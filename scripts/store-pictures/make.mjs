import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";
import { channels } from "./sample.mjs";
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
const look = { dark: false, avatars: {}, videos: [] };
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

// Reads the avatars and newest videos from inside a YouTube page, as the extension does.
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
      const uploads = await text(`/playlist?list=${id.replace(/^UC/, "UULF")}`);
      const videos = [...new Set([...uploads.matchAll(/"contentId":"([\w-]{11})"/g)].map(([, video]) => video))];
      return { id, avatar, videos: videos.slice(0, 5) };
    };
    const found = [];
    for (let at = 0; at < ids.length; at += 5) found.push(...(await Promise.all(ids.slice(at, at + 5).map(one))));
    return found;
  }, channels.map(({ id }) => id));
  look.avatars = Object.fromEntries(read.map(({ id, avatar }) => [id, avatar]));
  const watched = { "UC6107grRI4m0o2-emgoDnAA": 62, "UCsXVk37bltHxD1rDPwtNM8Q": 35 };
  look.videos = read.flatMap(({ id, videos }) =>
    videos.map((video, at) => ({ id: video, channel: id, percent: at === 0 ? watched[id] : 0 })),
  );
}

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
  const listed = look.videos;
  const ids = listed.map(({ id }) => id);
  const seen = Object.fromEntries(savedGroups().map(([id]) => [id, ["tech", "music"].includes(id) ? ["older"] : ids]));
  await page.evaluate(
    async ([sync, local]) => {
      await chrome.storage.sync.set(sync);
      await chrome.storage.local.set(local);
    },
    [{ groups: savedGroups(), ...buckets }, { avatars: look.avatars, latest: { [account]: { read: Date.now(), failed: false, videos: listed, seen } } }],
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
  const side = (turn) => `${x2 - 17 * Math.cos(angle + turn)} ${y2 - 17 * Math.sin(angle + turn)}`;
  return `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}M${side(0.55)}L${x2} ${y2}L${side(-0.55)}`;
}

// `ui` and `notes` are placed on a 1280 × 800 picture. A note's `arrows` run from its label to what it names.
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
    .arrows { position: absolute; left: 0; top: 0; } .arrows path { fill: none; stroke-linecap: round; stroke-linejoin: round; } .halo { stroke: ${dark ? "#0f0f0f" : "#fff"}; stroke-width: 11; } .line { stroke: #ff0033; stroke-width: 5; }
    .note { position: absolute; padding: 9px 15px; border-radius: 10px; background: #ff0033; color: #fff; font-size: 19px; line-height: 24px; font-weight: 700; white-space: nowrap; box-shadow: 0 6px 18px rgb(0 0 0 / .25); }
  </style><div class="brand"><img src="${icon}" alt="">YouSubs</div>
  <div class="words"><h1>${title}</h1><p>${text}</p>${points.length ? `<ul>${points.map((point) => `<li>${point}</li>`).join("")}</ul>` : ""}</div>
  ${ui.map(({ image, x, y, width }) => `<img class="ui" src="${image}" style="left:${x}px;top:${y}px;width:${width}px">`).join("")}
  <svg class="arrows" width="1280" height="800" viewBox="0 0 1280 800">${["halo", "line"].map((kind) => notes.flatMap(({ arrows = [] }) => arrows).map((points) => `<path class="${kind}" d="${arrow(points)}"/>`).join("")).join("")}</svg>
  ${notes.map(({ text, x, y }) => `<div class="note" style="left:${x}px;top:${y}px">${text}</div>`).join("")}`);
  await sheet.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((image) => image.decode())]));
  // The store wants exactly 1280 × 800, and this browser draws at twice that.
  await sheet.screenshot({ path: `${PICTURES}/${name}.png`, scale: "css" });
  await sheet.close();
}

await readChannels();
await saveSampleGroups();
const view = page.locator("#yousubs-view");
const sidebar = page.locator("#yousubs-sidebar");

await open("/feed/subscriptions?yousubs=science", { width: 980, height: 800 });
await view.locator(".video").nth(3).waitFor();
await compose("1-groups", {
  title: "A simple YouTube subscription manager",
  text: "Feels native. No bloat. Just your channels, sorted into groups.",
  points: ["No account", "No ads or tracking", "Free and open source"],
  ui: [{ image: await photo({ x: 0, y: 56, width: 980, height: 744 }), x: 440, y: 118, width: 800 }],
  notes: [
    { text: "Your groups", x: 462, y: 612, arrows: [[590, 626, 650, 590, 616, 480]] },
    { text: "Search and options", x: 868, y: 48, arrows: [[912, 88, 880, 130, 884, 186], [1010, 88, 1030, 206, 1186, 206]] },
    { text: "Only this group's videos", x: 806, y: 742, arrows: [[808, 764, 720, 766, 712, 700]] },
  ],
});

await open(`/channel/${channels[0].id}`, { width: 1100, height: 900 });
await page.addStyleTag({ content: "ytd-channel-video-player-renderer { display: none !important; }" });
await page.waitForTimeout(3000);
await page.locator("#yousubs-button button").first().click();
const button = await page.locator("#yousubs-button").boundingBox();
await compose("2-add-to-group", {
  title: "Add any channel in two clicks",
  text: "The button sits next to Subscribe on channels, videos and Shorts.",
  points: ["A channel can be in several groups", "Make a new group on the spot"],
  ui: [{ image: await photo({ x: button.x - 340, y: button.y - 160, width: 700, height: 560 }), x: 452, y: 84, width: 790 }],
  notes: [{ text: "Just one button", x: 1048, y: 232, arrows: [[1072, 268, 1040, 296, 966, 289]] }],
});

await open("/feed/subscriptions?yousubs=science", { width: 980, height: 800 });
await view.locator(".video").first().waitFor();
const list = await photo({ x: 0, y: 56, width: 240, height: 546 });
await view.getByRole("button", { name: "Edit Science" }).click();
await view.getByRole("button", { name: "Change icon" }).click();
await view.locator(".icon-choices").waitFor();
await page.mouse.move(400, 700);
const box = await view.locator(".popover:popover-open").boundingBox();
await compose("3-sidebar-and-icons", {
  title: "Feels native to YouTube",
  text: "Your groups sit in the sidebar, in YouTube's own style.",
  points: ["A blue dot means new videos", "Pick from over 100 icons", "Drag groups into any order"],
  ui: [
    { image: await photo({ x: box.x, y: box.y, width: box.width, height: box.height }), x: 856, y: 214, width: 372 },
    { image: list, x: 478, y: 36, width: 320 },
  ],
  notes: [
    { text: "New videos", x: 872, y: 104, arrows: [[892, 142, 832, 340, 754, 382]] },
    { text: "Make it yours", x: 900, y: 672, arrows: [[1030, 692, 1092, 686, 1084, 632]] },
  ],
});

await open("/feed/subscriptions?yousubs=science", { width: 980, height: 1500 });
await view.locator(".short").first().waitFor();
const shelf = await view.locator(".shorts").boundingBox();
await view.getByRole("button", { name: "Options" }).click();
await compose("4-hide-watched-and-shorts", {
  title: "Skip what you've seen",
  text: "Two switches in a small menu. That's all the settings there are.",
  points: ["Hide watched videos", "Shorts on their own shelf, or off", "See how far you got"],
  ui: [
    { image: await photo({ x: 240, y: 72, width: 740, height: 398 }), x: 452, y: 28, width: 772 },
    { image: await photo({ x: 240, y: shelf.y - 6, width: 740, height: 480 }), x: 452, y: 466, width: 772 },
  ],
  notes: [{ text: "Options", x: 962, y: 103, arrows: [[1050, 124, 1100, 112, 1154, 123]] }],
});

look.dark = true;
await open("/feed/subscriptions?yousubs=ungrouped", { width: 900, height: 760 });
await view.locator(".channel").first().waitFor();
for (const name of ["CrashCourse", "TED", "Vsauce"]) await view.getByRole("checkbox", { name: `Select ${name}` }).check();
await view.getByRole("button", { name: "Add selected channels to a group" }).click();
await compose("5-sort-many", {
  dark: true,
  title: "Sort many channels at once",
  text: "Your subscriptions are already in Ungrouped, ready to sort.",
  points: ["Tick channels, pick a group", "Works in dark theme too"],
  ui: [{ image: await photo({ x: 240, y: 56, width: 660, height: 640 }), x: 452, y: 62, width: 790 }],
  notes: [
    { text: "Tick some", x: 768, y: 326, arrows: [[780, 362, 752, 386, 712, 384]] },
    { text: "Pick a group", x: 730, y: 440, arrows: [[846, 452, 884, 440, 916, 406]] },
  ],
});

await context.close();

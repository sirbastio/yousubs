import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";
import { JSDOM } from "jsdom";
import { openYouTubeWithExtension } from "./browser.mjs";

const PAGE_FADE = 800;
const PAUSE = 3000;
const evidence = process.env.EVIDENCE_DIR ?? join(tmpdir(), "yousubs-evidence");
mkdirSync(evidence, { recursive: true });

const MKBHD = { handle: "@mkbhd", id: "UCBJycsmduvYEL83R_U4JriQ", name: "Marques Brownlee" };
const VERITASIUM = { handle: "@veritasium", id: "UCHnyfMqiRRG1u-2MsSQLbXA", name: "Veritasium" };
// Goes live every day, so its newest videos have a live one.
const ABC_NEWS = { handle: "@ABCNews", id: "UCBi2mrWuNuyYy4gbM6fU18Q", name: "ABC News" };
const KURZGESAGT = { handle: "@kurzgesagt", id: "UCsXVk37bltHxD1rDPwtNM8Q", name: "Kurzgesagt – In a Nutshell" };

// Chrome names the extension's world after the extension.
const NAME = JSON.parse(readFileSync("dist/manifest.json", "utf8")).name;

async function extensionWorld(page) {
  const session = await page.context().newCDPSession(page);
  const found = new Promise((resolve) =>
    session.on("Runtime.executionContextCreated", ({ context }) => {
      if (context.name === NAME) resolve(context.id);
    }),
  );
  await session.send("Runtime.enable");
  const contextId = await found;
  return async (expression) => {
    const { result, exceptionDetails } = await session.send("Runtime.evaluate", {
      expression,
      contextId,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
}

function driver(page) {
  const button = page.locator("#yousubs-button button.pill");
  const picker = page.locator("#yousubs-button .popover");
  const sidebar = page.locator("#yousubs-sidebar");
  const view = page.locator("#yousubs-view");
  // With groups or suggestions to choose from, the name is only asked for after pressing New group.
  const newGroupInput = async () => {
    const input = picker.getByRole("textbox", { name: "Group name" });
    const another = picker.getByRole("button", { name: "New group" });
    await input.or(another).waitFor();
    if (await another.isVisible()) await another.press("Enter");
    await input.waitFor();
    return input;
  };
  const nameNewGroup = async (name) => {
    const input = await newGroupInput();
    await input.fill(name);
    await input.press("Enter");
  };
  return {
    button,
    picker,
    sidebar,
    view,
    visit: async (address) => {
      await page.goto(`https://www.youtube.com/${address}`);
      await button.or(sidebar).first().waitFor({ state: "attached" });
    },
    newGroupInput,
    nameNewGroup,
    addToNewGroup: async (name) => {
      await button.click();
      await nameNewGroup(name);
      await picker.getByRole("checkbox", { name, exact: true }).waitFor();
      await page.keyboard.press("Escape");
    },
    tick: async (name) => {
      await button.click();
      await picker.getByRole("checkbox", { name, exact: true }).check();
      await page.keyboard.press("Escape");
    },
    openGroup: async (name) => {
      await sidebar.locator("a", { hasText: name }).click();
      await view.getByRole("heading", { level: 1, name }).waitFor();
    },
    setOption: async (name, on) => {
      await view.getByRole("button", { name: "Options" }).click();
      await view.getByRole("switch", { name }).setChecked(on);
      await page.keyboard.press("Escape");
    },
    allLoaded: async () => {
      await view.locator(".video").first().waitFor({ timeout: 60_000 });
      await view.locator('.videos[aria-busy="false"]').first().waitFor({ timeout: 60_000 });
    },
    names: (tab) => view.locator(tab === "channels" ? ".channel-name" : ".video h3").allInnerTexts(),
  };
}

const FIRST_ACCOUNT = "111111111111111111111||";
const SECOND_ACCOUNT = "222222222222222222222||";
const FIRST = createHash("sha256").update(FIRST_ACCOUNT).digest("hex").slice(0, 8);

const saved = (channels, groups = []) => {
  const bucket = (id) => {
    let hash = 0;
    for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
    return `c${hash % 64}`;
  };
  const items = { groups };
  for (const [channel, subscribedBy, ...groupIds] of channels) {
    (items[bucket(channel.id)] ??= {})[channel.id] = [channel.name, subscribedBy, ...groupIds];
  }
  return `chrome.storage.sync.set(${JSON.stringify(items)})`;
};

function uploadsIn(xml) {
  const feed = new JSDOM(xml, { contentType: "text/xml" }).window.document;
  return [...feed.getElementsByTagName("entry")].map((entry) => ({
    id: entry.getElementsByTagName("yt:videoId")[0].textContent,
    title: entry.getElementsByTagName("title")[0].textContent,
    published: Date.parse(entry.getElementsByTagName("published")[0].textContent),
    channel: entry.getElementsByTagName("yt:channelId")[0].textContent,
    short: entry.getElementsByTagName("link")[0].getAttribute("href").includes("/shorts/"),
  }));
}

// YouTube's feeds fail at times, for minutes on end.
async function latestOf({ id }) {
  for (let tries = 0; tries < 30; tries++) {
    const response = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`);
    if (response.ok) return uploadsIn(await response.text());
    await setTimeout(1000);
  }
  throw new Error("YouTube's feed kept failing");
}

function watchFeeds(page) {
  const replies = [];
  page.on("response", (response) => {
    if (response.url().includes("/feeds/videos.xml") && response.ok()) replies.push(response.text());
  });
  return async () => {
    const uploads = (await Promise.all(replies)).flatMap(uploadsIn);
    return [...new Map(uploads.map((video) => [video.id, video])).values()];
  };
}

function pageHolding(data, account) {
  const config = JSON.stringify({ DATASYNC_ID: account });
  const body = `<script>ytcfg.set(${config});</script><script>var ytInitialData = ${JSON.stringify(data)};</script>`;
  return { contentType: "text/html", body };
}

async function pretendLatestVideos(page, videos, account = FIRST_ACCOUNT) {
  const contents = videos.map(([contentId, { id }]) => {
    const commandContext = { onTap: { innertubeCommand: { browseEndpoint: { browseId: id } } } };
    const image = { decoratedAvatarViewModel: { rendererContext: { commandContext } } };
    const metadata = { lockupMetadataViewModel: { image } };
    return { lockupViewModel: { contentId, contentType: "LOCKUP_CONTENT_TYPE_VIDEO", metadata } };
  });
  await page.route("**/feed/subscriptions", (route) =>
    route.request().resourceType() === "fetch" ? route.fulfill(pageHolding({ contents }, account)) : route.continue(),
  );
}

async function pretendSubscribedTo(page, channels, account = FIRST_ACCOUNT) {
  await page.route("**/feed/channels", (route) => {
    if (route.request().resourceType() !== "fetch") return route.continue();
    const items = channels.map(({ id, name }) => ({ channelRenderer: { channelId: id, title: { simpleText: name } } }));
    const shelf = { shelfRenderer: { content: { expandedShelfContentsRenderer: { items } } } };
    const contents = [{ itemSectionRenderer: { contents: [shelf] } }];
    const tabs = [{ tabRenderer: { content: { sectionListRenderer: { contents } } } }];
    return route.fulfill(pageHolding({ contents: { twoColumnBrowseResultsRenderer: { tabs } } }, account));
  });
  await page.evaluate((account) => {
    window.ytcfg.set("LOGGED_IN", true);
    window.ytcfg.set("DATASYNC_ID", account);
  }, account);
}

async function pretendWatched(page, videos) {
  const asked = [];
  await page.route("**/feed/history", (route) => {
    if (route.request().resourceType() !== "fetch") return route.continue();
    asked.push(Date.now());
    const contents = videos.map(([contentId, startPercent]) => {
      const progressBar = { thumbnailOverlayProgressBarViewModel: { startPercent } };
      const overlays = [{ thumbnailBottomOverlayViewModel: { progressBar } }];
      const contentImage = { thumbnailViewModel: { overlays } };
      return { lockupViewModel: { contentId, contentType: "LOCKUP_CONTENT_TYPE_VIDEO", contentImage } };
    });
    return route.fulfill(pageHolding({ contents }, FIRST_ACCOUNT));
  });
  return asked;
}

async function subscribeOnYouTube(page) {
  await page.route("**/youtubei/v1/subscription/**", (route) => route.fulfill({ json: {} }));
  const read = page.waitForResponse((response) => response.url().endsWith("/feed/channels"));
  await page.evaluate(() => void fetch("/youtubei/v1/subscription/subscribe", { method: "POST" }));
  await read;
  await page.waitForTimeout(500);
}

const scenarios = {
  async "1 one button for the right channel, across navigation"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    const expectButton = async (name) => {
      await on.button.waitFor();
      assert.equal(await page.locator("#yousubs-button").count(), 1);
      assert.match(await on.button.getAttribute("aria-label"), new RegExp(name));
    };
    await expectButton(MKBHD.name);
    await page.locator('ytd-browse[page-subtype="channels"] a[href^="/watch"]').nth(2).click();
    await page.waitForURL(/\/watch/);
    await page.locator("ytd-watch-metadata #yousubs-button").waitFor();
    await expectButton(MKBHD.name);
    await shot("video");
    await page.locator("ytd-watch-metadata #owner a").first().click();
    await page.locator("yt-flexible-actions-view-model #yousubs-button").waitFor();
    await expectButton(MKBHD.name);
    await page.goBack();
    await page.locator("ytd-watch-metadata #yousubs-button").waitFor();
    await expectButton(MKBHD.name);
  },

  async "1b the button follows from one channel to another without a reload"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, "", "g1"], [VERITASIUM, "", "g1"]], [["g1", "Mixed"]]));
    await page.evaluate(() => (window.sameDocument = true));
    for (const channel of [MKBHD, VERITASIUM, MKBHD]) {
      await on.openGroup("Mixed");
      await on.view.getByRole("tab", { name: "Channels" }).click();
      await on.view.locator(".channel-link", { hasText: channel.name }).click();
      const right = page.locator(`#yousubs-button button.pill[aria-label*="${channel.name}"]`);
      await right.waitFor();
      assert.equal(await page.locator("#yousubs-button").count(), 1);
    }
    await shot("second-channel");
    assert.equal(await page.evaluate(() => window.sameDocument), true);
  },

  async "2 two new groups survive a reload"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    await on.addToNewGroup("Tech");
    await on.addToNewGroup("Favourites");
    await page.reload();
    for (const name of ["Tech", "Favourites"]) {
      await on.openGroup(name);
      await on.view.getByRole("tab", { name: "Channels" }).click();
      assert.deepEqual(await on.names("channels"), [MKBHD.name]);
    }
    await shot("group");
  },

  async "2b a group dragged to a new place stays there after a reload"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, "", "g1"]], [["g1", "One"], ["g2", "Two"], ["g3", "Three"]]));
    const link = (name) => on.sidebar.locator("a", { hasText: name });
    const expectOrder = async (...names) => {
      await on.sidebar.locator(`li:nth-child(1) a:has-text("${names[0]}")`).waitFor();
      assert.deepEqual(await on.sidebar.locator("li a .side-name").allInnerTexts(), [...names, "Ungrouped"]);
    };
    await expectOrder("One", "Two", "Three");
    await link("One").scrollIntoViewIfNeeded();
    const address = page.url();
    const from = await link("Three").boundingBox();
    const to = await link("One").boundingBox();
    await page.mouse.move(from.x + 60, from.y + 20);
    await page.mouse.down();
    await page.mouse.move(to.x + 60, to.y + 18, { steps: 10 });
    await on.sidebar.locator(".dragged", { hasText: "Three" }).waitFor();
    await shot("dragging");
    await page.mouse.up();
    await expectOrder("Three", "One", "Two");
    assert.equal(page.url(), address);
    await page.reload();
    await expectOrder("Three", "One", "Two");
    await on.openGroup("One");
    await shot("after-reload");
  },

  async "3 latest videos of three channels, with Shorts on a shelf of their own"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    const three = [MKBHD, VERITASIUM, KURZGESAGT];
    await run(saved(three.map((channel) => [channel, "", "g1"]), [["g1", "Science"]]));
    const received = watchFeeds(page);
    await on.openGroup("Science");
    await on.allLoaded();
    await page.waitForTimeout(40_000);
    const uploads = await received();
    for (const { name } of three) await on.view.locator(".video", { hasText: name }).first().waitFor();
    assert.ok(uploads.length > 0, "at least one channel's feed should have come");
    const expected = (short) =>
      uploads
        .filter((video) => video.short === short)
        .sort((a, b) => b.published - a.published)
        .map((video) => video.title.trim());
    const shown = async () => {
      await on.allLoaded();
      let count = 0;
      while (count < (count = await on.view.locator(".video").count())) {
        await on.view.locator(".video").last().scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
      }
      return (await on.names("videos")).map((title) => title.trim());
    };
    // While a feed fails, older videos from the channel's page show as well.
    const same = (actual, wanted) => {
      const titles = wanted.map((t) => t.replace(/\s+/g, " "));
      assert.deepEqual(actual.map((t) => t.replace(/\s+/g, " ")).filter((t) => titles.includes(t)), titles);
    };
    assert.ok(expected(true).length > 0, "these channels should have a Short to test with");
    const shorts = on.view.locator(".shorts");
    await shorts.waitFor();
    await on.setOption("Show Shorts", false);
    same(await shown(), expected(false));
    assert.equal(await shorts.count(), 0);
    await shot("without-shorts");
    await on.setOption("Show Shorts", true);
    same(await shown(), expected(false));
    await shorts.scrollIntoViewIfNeeded();
    await page.waitForTimeout(PAUSE);
    await shot("with-shorts");
    const more = shorts.getByRole("button", { name: "Show more" });
    while (await more.isVisible()) await more.click();
    same((await shorts.locator("h3").allInnerTexts()).map((title) => title.trim()), expected(true));
    await page.evaluate(() => (window.sameVisit = true));
    await shorts.locator("a").first().click();
    await page.waitForURL(/\/shorts\//);
    await on.view.waitFor({ state: "detached" });
    await page.locator("ytd-shorts video").first().waitFor();
    assert.equal(await page.evaluate(() => window.sameVisit), true);
    await page.waitForTimeout(PAUSE);
    await shot("short-opened");
  },

  async "live videos stay hidden until asked for, and Trending numbers its videos"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([MKBHD, VERITASIUM, ABC_NEWS].map((channel) => [channel, "", "g1"]), [["g1", "Mix"]]));
    await on.openGroup("Mix");
    await on.allLoaded();
    await page.waitForTimeout(PAUSE);
    const lengths = async () => {
      const cards = on.view.locator(".video");
      return { all: await cards.count(), without: await cards.filter({ hasNot: page.locator(".length") }).count() };
    };
    const hidden = await lengths();
    assert.equal(hidden.without, 0);
    await shot("without-live");
    await on.setOption("Show live and upcoming", true);
    const shown = await lengths();
    assert.ok(shown.without > 0, "ABC News should be live");
    await shot("with-live");
    await on.setOption("Show live and upcoming", false);
    await on.view.getByRole("tab", { name: "Trending" }).click();
    const cards = await on.view.locator(".video").evaluateAll((items) =>
      items.map((item) => ({
        rank: Number(item.querySelector(".rank").textContent),
      })),
    );
    assert.deepEqual(cards.map(({ rank }) => rank), cards.map((_, at) => at + 1));
    assert.ok(cards.length > 10);
    await shot("trending");
  },

  async "hiding watched videos is on until turned off, and then reads and keeps nothing"({ page, on, shot }) {
    const [finished, started] = (await latestOf(MKBHD)).filter((video) => !video.short);
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, FIRST, "g1"]], [["g1", "Tech"]]));
    await pretendSubscribedTo(page, [MKBHD]);
    const asked = await pretendWatched(page, [[finished.id, 100], [started.id, 40]]);
    await subscribeOnYouTube(page);
    await on.openGroup("Tech");
    await on.allLoaded();
    const card = ({ id }) => on.view.locator(`.video h3 a[href="/watch?v=${id}"]`);
    const kept = () => run(`chrome.storage.local.get("watched").then(({ watched }) => watched)`);
    await card(started).waitFor();
    await card(finished).waitFor({ state: "detached" });
    await on.view.getByRole("button", { name: "Options" }).click();
    assert.equal(await on.view.getByRole("switch", { name: "Hide watched" }).isChecked(), true);
    await page.keyboard.press("Escape");
    assert.equal(await on.view.getByRole("img", { name: "40% watched" }).count(), 1);
    assert.deepEqual((await kept())[FIRST].ids, [finished.id]);
    await shot("hidden");
    await on.setOption("Hide watched", false);
    await card(finished).waitFor();
    assert.deepEqual((await kept())[FIRST], { ids: [], read: 0, failed: false, off: true });
    assert.equal(asked.length, 1);
  },

  async "hovering over a video shows YouTube's moving picture, and videos say how long they are"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    await (await extensionWorld(page))(saved([[MKBHD, "", "g1"]], [["g1", "Tech"]]));
    await on.openGroup("Tech");
    await on.allLoaded();
    const card = on.view.locator(".video").first();
    await card.locator(".length").waitFor({ timeout: 30_000 });
    assert.match(await card.locator(".length").innerText(), /^\d+(:\d\d)+$/);
    await card.locator(".thumbnail").hover();
    const picture = card.locator("img.moving");
    await picture.waitFor({ timeout: 30_000 });
    await page.waitForTimeout(PAGE_FADE);
    assert.ok(await picture.evaluate((image) => image.naturalWidth > 200));
    await shot("moving");
    await on.view.getByRole("heading", { level: 1 }).hover();
    await picture.waitFor({ state: "detached" });
  },

  // Signed out, YouTube's Subscriptions page is empty. Its search has the same command for playing a video on its card.
  async "hovering over a video plays it in YouTube's own player"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    await (await extensionWorld(page))(saved([[MKBHD, "", "g1"]], [["g1", "Tech"]]));
    await on.openGroup("Tech");
    await on.allLoaded();
    const card = on.view.locator(".video").first();
    const id = new URL(await card.locator(".thumbnail").evaluate((link) => link.href)).searchParams.get("v");
    const title = await card.locator("h3").innerText();
    const command = await page.evaluate(
      async ([id, title]) => {
        const html = await (await fetch(`/results?search_query=${encodeURIComponent(`Marques Brownlee ${title}`)}`)).text();
        const found = (value) => {
          if (typeof value !== "object" || value === null) return undefined;
          if (value.inlinePlaybackEndpoint?.watchEndpoint?.videoId === id) return value.inlinePlaybackEndpoint;
          for (const inner of Object.values(value)) {
            const command = found(inner);
            if (command) return command;
          }
        };
        const command = found(JSON.parse(/var ytInitialData = (.*?);<\/script>/s.exec(html)[1]));
        const inlinePlayerData = {
          onVisible: { innertubeCommand: command },
          onSelect: { innertubeCommand: { ...command, watchEndpoint: { videoId: id } } },
        };
        const lockupViewModel = {
          contentId: id,
          contentType: "LOCKUP_CONTENT_TYPE_VIDEO",
          itemPlayback: { inlinePlayerData },
        };
        document.querySelector("ytd-page-manager > ytd-browse:not([hidden])").data.fromSearch = { lockupViewModel };
        return command;
      },
      [id, title],
    );
    assert.ok(command, "YouTube's search didn't have the video");
    await card.locator(".thumbnail").hover();
    const player = page.locator("ytd-video-preview");
    await page.waitForFunction(() => document.querySelector("ytd-video-preview video")?.currentTime > 1, null, {
      timeout: 30_000,
    });
    const [over, under] = await Promise.all([player.boundingBox(), card.locator(".thumbnail").boundingBox()]);
    for (const side of ["x", "y", "width", "height"]) assert.ok(Math.abs(over[side] - under[side]) < 2, side);
    await shot("playing");
    await on.view.getByRole("heading", { level: 1 }).hover();
    await page.waitForFunction(() => !document.querySelector("ytd-video-preview video")?.checkVisibility());
  },

  async "4 deleting a subscription's only group sends it to Ungrouped"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    await pretendSubscribedTo(page, [MKBHD]);
    await subscribeOnYouTube(page);
    await on.addToNewGroup("Tech");
    await on.sidebar.getByRole("button", { name: "Options for Tech" }).click();
    await on.sidebar.getByRole("button", { name: "Delete" }).click();
    await on.sidebar.getByText("go back to Ungrouped").waitFor();
    await on.sidebar.getByRole("button", { name: "Delete", exact: true }).click();
    await on.sidebar.locator("a", { hasText: "Tech" }).waitFor({ state: "detached" });
    await on.openGroup("Ungrouped");
    assert.deepEqual(await on.names("channels"), [MKBHD.name]);
    await shot("ungrouped");
  },

  async "5 one failing channel is named and the rest still show"({ page, on, shot }) {
    await page.route(`**/feeds/videos.xml?channel_id=${VERITASIUM.id}`, (route) => route.fulfill({ status: 404 }));
    await page.route(`**/playlist?list=UU*${VERITASIUM.id.slice(2)}`, (route) => route.fulfill({ status: 404 }));
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, "", "g1"], [VERITASIUM, "", "g1"]], [["g1", "Mixed"]]));
    await on.openGroup("Mixed");
    await on.view.getByText(`Couldn't load videos from ${VERITASIUM.name}`).waitFor({ timeout: 60_000 });
    assert.ok((await on.names("videos")).length > 0);
    await shot("partial");
  },

  async "Trending has only videos from the last two weeks, and says so when there are none"({ page, on, shot }) {
    const names = 'xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns="http://www.w3.org/2005/Atom"';
    const answer = (channel, ...uploads) => {
      const entries = uploads.map(([title, daysAgo], at) => {
        const published = new Date(Date.now() - daysAgo * 24 * 60 * 60_000).toISOString();
        return `<entry><yt:videoId>${channel.id.slice(2, 12)}${at}</yt:videoId><title>${title}</title><published>${published}</published></entry>`;
      });
      const body = `<feed ${names}>${entries.join("")}</feed>`;
      return page.route(`**/feeds/videos.xml?channel_id=${channel.id}`, (route) => route.fulfill({ contentType: "text/xml", body }));
    };
    await answer(MKBHD, ["Fresh", 2], ["Thirteen days", 13], ["Fifteen days", 15]);
    await answer(VERITASIUM, ["A month", 30]);
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, "", "g1"], [VERITASIUM, "", "g1", "g2"]], [["g1", "Busy"], ["g2", "Quiet"]]));
    const none = "No videos from the last two weeks.";
    await on.openGroup("Busy");
    await on.allLoaded();
    assert.deepEqual(await on.names("videos"), ["Fresh", "Thirteen days", "Fifteen days", "A month"]);
    await on.view.getByRole("tab", { name: "Trending" }).click();
    assert.deepEqual(await on.names("videos"), ["Fresh", "Thirteen days"]);
    await shot("busy");
    await on.openGroup("Quiet");
    await on.allLoaded();
    await on.view.getByRole("tab", { name: "Trending" }).click();
    await on.view.getByText(none).waitFor();
    await shot("quiet");
    await on.openGroup("Groups");
    await on.view.getByText(none).waitFor();
    await on.view.locator(".video").nth(1).waitFor();
    assert.deepEqual(await on.names("videos"), ["Fresh", "Thirteen days"]);
    await shot("groups-page");
  },

  async "inactive channels are marked with their last video, and a failed feed never counts"({ page, on, shot }) {
    const answer = (channel, reply) =>
      page.route(`**/feeds/videos.xml?channel_id=${channel.id}`, (route) => route.fulfill(reply));
    const published = new Date(Date.now() - 800 * 24 * 60 * 60_000).toISOString();
    const entry = `<entry><yt:videoId>old</yt:videoId><title>Old</title><published>${published}</published></entry>`;
    const names = 'xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns="http://www.w3.org/2005/Atom"';
    await answer(KURZGESAGT, { contentType: "text/xml", body: `<feed ${names}>${entry}</feed>` });
    await answer(VERITASIUM, { status: 404 });
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    const three = [MKBHD, VERITASIUM, KURZGESAGT];
    await run(saved(three.map((channel) => [channel, "", "g1"]), [["g1", "Mixed"]]));
    await on.openGroup("Mixed");
    await on.view.getByRole("tab", { name: "Channels" }).click();
    const mark = on.view.getByRole("img", { name: "Inactive: last video 2y ago" });
    await on.view.locator(".channel", { hasText: KURZGESAGT.name }).and(on.view.locator(":has(.inactive)")).waitFor();
    await page.waitForTimeout(3000);
    assert.equal(await mark.count(), 1);
    assert.equal(await on.view.locator(".inactive").count(), 1);
    await shot("marked");
  },

  async "when feeds fail, the channels' own playlists stand in, and last time's videos when those fail too"({ page, on, shot }) {
    await page.route("**/feeds/videos.xml?*", (route) => route.fulfill({ status: 503 }));
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, "", "g1"], [VERITASIUM, "", "g1"]], [["g1", "Mixed"]]));
    await on.openGroup("Mixed");
    const card = (channel) => on.view.locator(".video", { hasText: channel.name }).first();
    await card(MKBHD).waitFor();
    await card(VERITASIUM).waitFor();
    assert.match(await card(MKBHD).innerText(), /\d(\.\d)?[KMB]?\s+\d+( min|h|d|w|mo) ago/);
    const shorts = on.view.locator(".shorts");
    await shorts.waitFor();
    assert.equal(await on.view.getByRole("progressbar").count(), 0);
    await shorts.scrollIntoViewIfNeeded();
    await page.waitForTimeout(PAUSE);
    await shot("from-pages");
    const short = (await shorts.locator("a").first().getAttribute("href")).split("/").at(-1);
    const isShort = await fetch(`https://www.youtube.com/shorts/${short}`, { method: "HEAD", redirect: "manual" });
    assert.equal(isShort.status, 200, "YouTube sends anything but a Short on to its watch page");
    const before = (await on.names("videos")).slice(0, 10);
    await page.waitForTimeout(45_000);
    assert.equal(await on.view.locator(".notice").count(), 0);
    await page.route("**/playlist?list=UU*", (route) => route.fulfill({ status: 503 }));
    await page.reload();
    await card(MKBHD).waitFor({ timeout: 10_000 });
    assert.deepEqual((await on.names("videos")).slice(0, 10), before);
    assert.equal(await on.view.locator(".notice").count(), 0);
  },

  async "6 a full store says so and keeps the groups"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    await on.addToNewGroup("Tech");
    const run = await extensionWorld(page);
    await run(`(async () => {
      for (const size of [8000, 500, 50, 5]) {
        for (let i = 0; ; i++) {
          try { await chrome.storage.sync.set({ ["filler" + size + "_" + i]: "x".repeat(size) }); } catch { break; }
        }
      }
    })()`);
    await on.visit(VERITASIUM.handle);
    await on.button.click();
    await on.picker.getByRole("checkbox", { name: "Tech" }).click();
    await page.locator("#yousubs-overlay .toast", { hasText: "storage is full" }).waitFor();
    assert.equal(await on.picker.getByRole("checkbox", { name: "Tech" }).isChecked(), false);
    await shot("full");
    await page.reload();
    await on.openGroup("Tech");
    await on.view.getByRole("tab", { name: "Channels" }).click();
    assert.deepEqual(await on.names("channels"), [MKBHD.name]);
  },

  async "7 dark theme"({ page, on, shot }) {
    await page.context().addCookies([{ name: "PREF", value: "f6=400", domain: ".youtube.com", path: "/" }]);
    await on.visit(MKBHD.handle);
    assert.ok(await page.evaluate(() => document.documentElement.hasAttribute("dark")), "YouTube should be dark");
    await on.addToNewGroup("Tech with a very long name that has to be cut off");
    await on.button.click();
    await shot("picker");
    await page.keyboard.press("Escape");
    await on.openGroup("Tech with");
    await on.view.locator(".video").first().waitFor();
    await shot("group");
  },

  async "8 subscriptions fill Ungrouped by themselves, and unsubscribing takes one out"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    await pretendSubscribedTo(page, [MKBHD, VERITASIUM]);
    await on.openGroup("Ungrouped");
    await on.view.getByText("2 channels").waitFor();
    assert.deepEqual(await on.names("channels"), [MKBHD.name, VERITASIUM.name]);
    await shot("filled");
    await page.route("**/youtubei/v1/subscription/unsubscribe*", (route) => route.fulfill({ json: {} }));
    await pretendSubscribedTo(page, [MKBHD]);
    const toast = page.locator("#yousubs-overlay .toast");
    const unsubscribe = async () => {
      await on.view.getByRole("button", { name: `Unsubscribe from ${VERITASIUM.name}` }).click();
      await on.view.getByRole("button", { name: "Unsubscribe", exact: true }).click();
      await on.view.getByText("1 channel", { exact: true }).waitFor();
    };
    await unsubscribe();
    await toast.getByRole("button", { name: "Undo" }).click();
    await on.view.getByText("2 channels").waitFor();
    await unsubscribe();
    const asked = page.waitForRequest("**/youtubei/v1/subscription/unsubscribe*");
    await toast.getByRole("button", { name: "Dismiss" }).click();
    await asked;
    assert.deepEqual(await on.names("channels"), [MKBHD.name]);
  },

  async "a number marks the group with new videos until it is opened"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, FIRST, "g1"], [VERITASIUM, FIRST, "g2"]], [["g1", "Tech"], ["g2", "Science"]]));
    await on.sidebar.locator("a", { hasText: "Science" }).waitFor();
    await pretendSubscribedTo(page, [MKBHD, VERITASIUM]);
    const earlier = [["earlier-1", MKBHD], ["earlier-2", VERITASIUM]];
    const readAgain = async (videos) => {
      await pretendLatestVideos(page, videos);
      await run(`chrome.storage.local.get("latest").then(({ latest = {} }) => {
        for (const account of Object.values(latest)) account.read = 0;
        return chrome.storage.local.set({ latest });
      })`);
      const read = page.waitForResponse((response) => response.url().endsWith("/feed/subscriptions"));
      await subscribeOnYouTube(page);
      await read;
      await page.waitForTimeout(500);
    };
    const numbers = on.sidebar.getByRole("img", { name: /new videos?$/ });
    await readAgain(earlier);
    assert.equal(await numbers.count(), 0);
    await readAgain([["new-2", MKBHD], ["new-1", MKBHD], ...earlier]);
    await on.sidebar.getByRole("link", { name: "Tech 2 new videos" }).waitFor();
    assert.equal(await numbers.count(), 1);
    await shot("number");
    await on.openGroup("Tech");
    await numbers.waitFor({ state: "detached" });
    await on.openGroup("Science");
    await page.waitForTimeout(500);
    assert.equal(await numbers.count(), 0);
  },

  async "several ticked channels join a group together, from anywhere in a long list"({ page, on, shot }) {
    const others = Array.from({ length: 40 }, (_, i) => ({ id: `UC${String(i).padStart(22, "0")}`, name: `Zed ${i}` }));
    await on.visit(MKBHD.handle);
    await pretendSubscribedTo(page, [MKBHD, VERITASIUM, KURZGESAGT, ...others]);
    await on.openGroup("Ungrouped");
    await on.view.getByText("43 channels").waitFor();
    const add = on.view.getByRole("button", { name: "Add selected channels to a group" });
    const pick = (channel) => on.view.getByRole("checkbox", { name: `Select ${channel.name}`, exact: true });
    assert.equal(await add.count(), 0);
    await pick(MKBHD).check();
    await pick(VERITASIUM).check();
    await on.view.getByText("2 selected").waitFor();
    await shot("two");
    await add.click();
    await on.view.getByLabel("Group name").fill("Science");
    await page.keyboard.press("Enter");
    await on.view.getByText("41 channels").waitFor();
    await on.view.getByText("Select all").waitFor();
    assert.equal(await add.count(), 0);
    await pick(KURZGESAGT).check();
    await pick(others[39]).scrollIntoViewIfNeeded();
    await pick(others[39]).check();
    await page.waitForTimeout(500);
    const { y } = await add.boundingBox();
    assert.ok(y >= 56 && y < 120, `the bar is ${y}px from the top`);
    await add.click();
    const science = on.view.getByRole("button", { name: "Science", exact: true });
    await science.waitFor();
    await shot("scrolled");
    await science.click();
    await on.view.getByText("39 channels").waitFor();
    const all = on.view.locator(".select-bar input");
    await all.click();
    await on.view.getByText("39 selected").waitFor();
    await pick(others[0]).uncheck();
    await on.view.getByText("38 selected").waitFor();
    assert.equal(await all.evaluate((box) => box.indeterminate), true);
    await all.click();
    await on.view.getByText("Select all").waitFor();
    assert.equal(await on.view.locator(".channel input:checked").count(), 0);
    await on.openGroup("Science");
    await on.view.getByRole("tab", { name: "Channels" }).click();
    assert.deepEqual(await on.names("channels"), [KURZGESAGT, MKBHD, VERITASIUM, others[39]].map(({ name }) => name));
    assert.equal(await on.view.getByRole("checkbox", { name: /^Select/ }).count(), 0);
  },

  async "a channel stays in Ungrouped until its Group menu closes, so it can join several"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(`chrome.storage.sync.set({ groups: [["tech", "Tech"], ["fun", "Fun"]] })`);
    await pretendSubscribedTo(page, [KURZGESAGT, MKBHD, VERITASIUM]);
    await on.openGroup("Ungrouped");
    await on.view.getByText("3 channels").waitFor();
    const row = (channel) => on.view.locator(".channel", { hasText: channel.name });
    const group = (channel) => row(channel).locator(".pill").first();
    const box = (channel, name) => row(channel).getByRole("checkbox", { name: new RegExp(`^${name}`) });
    await group(KURZGESAGT).click();
    await box(KURZGESAGT, "Tech").check();
    await box(KURZGESAGT, "Fun").check();
    await page.waitForTimeout(500);
    assert.deepEqual(await on.names("channels"), [KURZGESAGT, MKBHD, VERITASIUM].map(({ name }) => name));
    await shot("choosing");

    // Opening the next channel's menu closes this one, and the list moves up under it.
    await group(MKBHD).click();
    await row(KURZGESAGT).waitFor({ state: "detached" });
    await box(MKBHD, "Tech").waitFor();
    await page.waitForTimeout(500);
    const [button, menu] = [await group(MKBHD).boundingBox(), await row(MKBHD).locator(".popover").first().boundingBox()];
    const gap = menu.y - button.y - button.height;
    assert.ok(Math.abs(gap - 8) < 1, `the menu is ${gap}px below its button`);
    await shot("next");
    await box(MKBHD, "Fun").check();
    await page.keyboard.press("Escape");
    await on.view.getByText("1 channel", { exact: true }).waitFor();
    assert.deepEqual(await on.names("channels"), [VERITASIUM.name]);

    await group(VERITASIUM).click();
    await box(VERITASIUM, "Tech").check();
    await on.openGroup("Fun");
    await on.view.getByRole("tab", { name: "Channels" }).click();
    assert.deepEqual(await on.names("channels"), [KURZGESAGT.name, MKBHD.name]);
    await on.openGroup("Ungrouped");
    await on.view.getByText("Nothing here.").waitFor();
  },

  async "searching finds channels and videos, and keeps ticks it hides"({ page, on, shot }) {
    const others = Array.from({ length: 40 }, (_, i) => ({ id: `UC${String(i).padStart(22, "0")}`, name: `Zed ${i}` }));
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([MKBHD, VERITASIUM, KURZGESAGT, ...others].map((channel) => [channel, FIRST]), [["g1", "Science"]]));
    await on.openGroup("Ungrouped");
    await on.view.getByText("43 channels").waitFor();
    const search = on.view.getByRole("searchbox");
    const only = (channel) => on.view.locator(".channel:only-child", { hasText: channel.name });
    const pick = (channel) => on.view.getByRole("checkbox", { name: `Select ${channel.name}`, exact: true });
    const says = (text) => on.view.locator(".select-bar").getByText(text, { exact: true }).waitFor();
    await search.pressSequentially("TASIUM véri");
    await only(VERITASIUM).waitFor();
    await pick(VERITASIUM).check();
    await search.fill("zed 3");
    await says("1 selected, 1 not shown");
    assert.equal((await on.names("channels")).length, 13);
    const all = on.view.locator(".select-bar input");
    await all.click();
    await says("14 selected, 1 not shown");
    await shot("hidden-tick");
    await all.click();
    await says("1 selected, 1 not shown");
    await search.fill("kurz");
    await pick(KURZGESAGT).check();
    await says("2 selected, 1 not shown");
    await search.press("Escape");
    await says("2 selected");
    assert.equal(await search.inputValue(), "");
    await on.view.getByRole("button", { name: "Add selected channels to a group" }).click();
    await on.view.getByRole("button", { name: "Science", exact: true }).click();
    await on.view.getByText("41 channels").waitFor();
    await search.fill("zed");
    await on.openGroup("Science");
    assert.equal(await search.inputValue(), "");
    await on.allLoaded();
    await search.fill("nutshell kurz");
    await on.view.locator(".video", { hasText: VERITASIUM.name }).first().waitFor({ state: "detached" });
    const channels = await on.view.locator(".video-facts a").allInnerTexts();
    assert.ok(channels.length > 0 && channels.every((name) => name === KURZGESAGT.name), channels.join());
    await shot("videos");
    await search.fill("qqxxzz");
    await on.view.getByText("No videos match “qqxxzz”.").waitFor();
    await on.view.getByRole("tab", { name: "Channels" }).click();
    await on.view.getByText("No channels match “qqxxzz”.").waitFor();
  },

  async "unsubscribing on YouTube's own page takes the channel out of Ungrouped at once, in every tab"({ page, on }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, FIRST], [VERITASIUM, FIRST], [KURZGESAGT, FIRST, "g1"]], [["g1", "Science"]]));
    await pretendSubscribedTo(page, [MKBHD, VERITASIUM, KURZGESAGT]);
    await on.openGroup("Ungrouped");
    await on.view.getByText("2 channels").waitFor();

    const other = await page.context().newPage();
    await driver(other).visit(VERITASIUM.handle);
    await pretendSubscribedTo(other, [MKBHD, VERITASIUM, KURZGESAGT]);
    let status = 400;
    await other.route("**/youtubei/v1/subscription/unsubscribe*", (route) => route.fulfill({ status, json: {} }));
    // YouTube's own button needs an account, so its command is run as the button does.
    const unsubscribe = async ({ id }) => {
      const answered = other.waitForResponse("**/youtubei/v1/subscription/unsubscribe*");
      await other.evaluate((id) => {
        const app = document.querySelector("ytd-app");
        const command = {
          commandMetadata: { webCommandMetadata: { sendPost: true, apiUrl: "/youtubei/v1/subscription/unsubscribe" } },
          unsubscribeEndpoint: { channelIds: [id], params: "CgIIARgAKAE%3D" },
        };
        (app.polymerController ?? app).handleCommandWithCommandHandler(command, app);
      }, id);
      await answered;
      await other.waitForTimeout(1000);
    };
    await unsubscribe(VERITASIUM);
    assert.deepEqual(await on.names("channels"), [MKBHD.name, VERITASIUM.name]);
    status = 200;
    await unsubscribe(KURZGESAGT);
    await unsubscribe(VERITASIUM);
    await other.close();
    assert.deepEqual(await on.names("channels"), [MKBHD.name]);
    await on.openGroup("Science");
    await on.view.getByRole("tab", { name: "Channels" }).click();
    assert.deepEqual(await on.names("channels"), [KURZGESAGT.name]);
  },

  async "9 a refresh asks only about the unsubscribed channel, and keep keeps it"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, FIRST, "g1"], [VERITASIUM, FIRST, "g1"], [KURZGESAGT, "", "g1"]], [["g1", "Science"]]));
    await pretendSubscribedTo(page, [MKBHD]);
    await subscribeOnYouTube(page);
    const note = on.sidebar.getByRole("button", { name: "1 unsubscribed" });
    await note.click();
    await on.sidebar.locator(".gone span").first().waitFor();
    assert.deepEqual(await on.sidebar.locator(".gone span").allInnerTexts(), [VERITASIUM.name]);
    await shot("asks");
    await on.sidebar.getByRole("button", { name: "Keep all" }).click();
    await note.waitFor({ state: "detached" });
    await on.openGroup("Science");
    await on.view.getByRole("tab", { name: "Channels" }).click();
    assert.deepEqual(await on.names("channels"), [KURZGESAGT.name, MKBHD.name, VERITASIUM.name]);
  },

  async "a video by several creators offers each real channel"({ page, on, shot }) {
    await on.visit("watch?v=qyTBSJyDLlQ");
    await on.button.click();
    await on.picker.getByText("Which channel?").waitFor();
    assert.deepEqual(await on.picker.locator(".creator-name").allInnerTexts(), ["Beta Squad", "KSI", "Deji"]);
    await shot("which-channel");
    await on.picker.getByRole("button", { name: "KSI" }).click();
    await on.nameNewGroup("Funny");
    await on.button.getByText("1 of 3 grouped").waitFor();
    await on.visit("channel/UCGmnsW623G1r-Chmo5RB4Yw");
    await on.button.getByText("Funny").waitFor();
  },

  async "a suggestion that comes late joins the open menu and moves nothing"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    await (await extensionWorld(page))(saved([], [["a", "AI"], ["g", "Tech"]]));
    let answer;
    const late = new Promise((resolve) => (answer = resolve));
    await page.route(`**/channel/${MKBHD.id}/videos`, async (route) => {
      await late;
      await route.continue();
    });
    const [{ id }] = (await latestOf(MKBHD)).filter((video) => !video.short);
    await on.visit(`watch?v=${id}`);
    await on.button.click();
    await on.picker.getByRole("checkbox", { name: "AI" }).waitFor();
    const names = () => on.picker.locator(".picker-group").allInnerTexts();
    assert.deepEqual(await names(), ["AI", "Tech"]);
    answer();
    await on.picker.locator(".picker-group", { hasText: "Tech" }).getByText("Suggested").waitFor();
    assert.match((await names())[0], /^AI/);
    await shot("late");
  },

  async "a second account leaves the first account's channels alone"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, FIRST, "g1"], [VERITASIUM, FIRST]], [["g1", "Tech"]]));
    await pretendSubscribedTo(page, [KURZGESAGT], SECOND_ACCOUNT);
    await subscribeOnYouTube(page);
    assert.equal(await on.sidebar.getByText("unsubscribed").count(), 0);
    await on.openGroup("Ungrouped");
    assert.deepEqual(await on.names("channels"), [KURZGESAGT.name, VERITASIUM.name]);
    await shot("second-account");
  },

  async "the button follows from one Short to the next"({ page, on, shot }) {
    const [first] = (await latestOf(MKBHD)).filter((video) => video.short);
    await on.visit(`shorts/${first.id}`);
    await on.button.waitFor();
    assert.match(await on.button.getAttribute("aria-label"), new RegExp(MKBHD.name));
    await on.addToNewGroup("Tech");
    await on.button.getByText("Tech").waitFor();
    await shot("first");
    await page.locator("body").press("ArrowDown");
    await page.waitForFunction((id) => !location.pathname.endsWith(id), first.id);
    await page.waitForFunction(() => {
      const bar = document.querySelector("ytd-shorts yt-reel-channel-bar-view-model");
      const label = document.querySelector("#yousubs-button")?.shadowRoot.querySelector("button")?.ariaLabel;
      return bar?.contains(document.querySelector("#yousubs-button")) && label && !label.includes("Marques Brownlee");
    });
    assert.equal(await page.locator("#yousubs-button").count(), 1);
    await on.button.click();
    await on.picker.getByRole("checkbox", { name: "Tech" }).waitFor();
    await shot("next");
  },

  async "the button shows in the Shorts layout some signed-in accounts get"({ page, on, shot }) {
    await page.addInitScript(() => {
      const renameLayout = () => {
        const player = document.querySelector("ytd-shorts ytd-reel-video-renderer:has(yt-reel-channel-bar-view-model)");
        if (!player) return;
        const carousel = document.createElement("ytd-shorts-carousel");
        player.before(carousel);
        carousel.append(...player.childNodes);
      };
      new MutationObserver(renameLayout).observe(document, { childList: true, subtree: true });
    });
    const [first] = (await latestOf(MKBHD)).filter((video) => video.short);
    await on.visit(`shorts/${first.id}`);
    // YouTube sometimes serves other layouts by itself. The button has to show in those too.
    const layouts = ["ytd-shorts-carousel", "ytd-shorts:not(:has(ytd-reel-video-renderer))"];
    const bar = layouts.map((layout) => `${layout} yt-reel-channel-bar-view-model`).join();
    await page.locator(bar).first().waitFor({ state: "attached" });
    await page.waitForFunction(
      (name) => document.querySelector("#yousubs-button")?.shadowRoot.querySelector("button")?.ariaLabel.includes(name),
      MKBHD.name,
    );
    await shot("carousel");
  },

  async "pressing Enter twice makes one group, by keyboard alone"({ page, on }) {
    await on.visit(MKBHD.handle);
    await on.button.focus();
    await page.keyboard.press("Enter");
    await on.newGroupInput();
    await page.keyboard.type("Tech");
    await page.evaluate(() => {
      const form = document.querySelector("#yousubs-button").shadowRoot.querySelector("form");
      form.requestSubmit();
      form.requestSubmit();
    });
    await on.picker.getByRole("checkbox", { name: "Tech" }).waitFor();
    assert.equal(await on.sidebar.locator("a", { hasText: "Tech" }).count(), 1);
    await on.picker.locator("input:focus").and(on.picker.getByRole("checkbox", { name: "Tech" })).waitFor();
    await page.keyboard.press("Escape");
    await on.picker.waitFor({ state: "hidden" });
  },

  async "a renamed group renames the tab"({ page, on }) {
    await on.visit(MKBHD.handle);
    await on.addToNewGroup("Tech");
    await on.openGroup("Tech");
    await page.waitForFunction(() => document.title === "Tech - YouSubs");
    await on.sidebar.getByRole("button", { name: "Options for Tech" }).click();
    await on.sidebar.getByRole("button", { name: "Rename" }).click();
    await on.sidebar.getByLabel("Group name").fill("Gadgets");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.title === "Gadgets - YouSubs");
  },

  async "a shared link shows its group, adds it on request, and says when it's broken"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, FIRST, "g1"], [VERITASIUM, "", "g1"]], [["g1", "Science", "science"]]));
    await run(`navigator.clipboard.writeText = async (text) => void (document.documentElement.dataset.copied = text)`);
    await on.openGroup("Science");
    await on.view.getByRole("button", { name: "Edit Science" }).click();
    await on.view.getByRole("button", { name: "Copy link" }).click();
    await on.view.getByRole("button", { name: "Link copied" }).waitFor();
    await shot("copied");
    const link = await page.evaluate(() => document.documentElement.dataset.copied);
    assert.match(link, /^https:\/\/www\.youtube\.com\/feed\/subscriptions#yousubs=1\.[\w-]+$/);
    await run("chrome.storage.sync.clear()");

    const add = on.view.getByRole("button", { name: "Add group" });
    const groups = on.sidebar.locator("a", { hasText: "Science" });
    await on.visit(MKBHD.handle);
    await page.goto(link);
    await add.waitFor();
    await page.waitForTimeout(PAUSE);
    assert.equal(new URL(page.url()).hash, new URL(link).hash);
    assert.deepEqual(await on.names("channels"), [MKBHD.name, VERITASIUM.name]);
    assert.equal(await groups.count(), 0);
    await shot("opened");
    await on.view.locator(".channel-link", { hasText: MKBHD.name }).click();
    await on.view.waitFor({ state: "detached" });
    await page.goBack();
    await add.click();
    await on.view.getByRole("tab", { name: "Channels" }).click();
    assert.deepEqual(await on.names("channels"), [MKBHD.name, VERITASIUM.name]);
    await groups.waitFor();
    await page.goBack();
    await add.waitFor();

    await page.goto(`${link.slice(0, -8)}`);
    await on.view.getByText("This link doesn't work.").waitFor();
    await shot("broken");
    await page.locator('ytd-guide-entry-renderer a[title="Subscriptions"]').first().click();
    await on.view.waitFor({ state: "detached" });
  },

  async "a group's icon shows in the sidebar and the picker, and survives a reload"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    await on.addToNewGroup("Tech");
    const icon = (place) => place.locator("svg").first().innerHTML();
    const row = on.sidebar.locator("a", { hasText: "Tech" });
    const folder = await icon(on.sidebar.locator("a", { hasText: "Ungrouped" }));
    assert.equal(await icon(row), folder);
    const choose = async (name) => {
      await row.hover();
      await on.sidebar.getByRole("button", { name: "Options for Tech" }).click();
      await on.sidebar.getByRole("button", { name: "Change icon" }).click();
      await on.sidebar.getByLabel("Search icons").fill(name);
      const choice = on.sidebar.getByRole("button", { name, exact: true });
      await choice.waitFor();
      await shot(`choosing-${name}`);
      const drawn = await icon(choice);
      await choice.click();
      await choice.waitFor({ state: "detached" });
      return drawn;
    };
    const music = await choose("Music");
    assert.notEqual(music, folder);
    assert.equal(await icon(row), music);
    await page.reload();
    await row.waitFor();
    assert.equal(await icon(row), music);
    await on.button.click();
    assert.equal(await icon(on.picker.locator(".picker-group")), music);
    await shot("picker");
    await page.keyboard.press("Escape");
    await choose("Folder");
    assert.equal(await icon(row), folder);
  },

  async "only the open group looks selected in the sidebar"({ page, on, shot }) {
    await on.visit("feed/subscriptions");
    const subscriptions = page.locator("ytd-guide-renderer ytd-guide-entry-renderer", {
      has: page.locator('a[href="/feed/subscriptions"]'),
    });
    const selected = async (expected) => {
      await subscriptions.and(page.locator(expected ? "[active]" : ":not([active])")).waitFor();
      await page.waitForTimeout(1000);
      assert.equal(await subscriptions.evaluate((row) => row.hasAttribute("active")), expected);
    };
    await selected(true);
    await on.openGroup("Ungrouped");
    await selected(false);
    await subscriptions.evaluate((row) => {
      window.flashes = 0;
      const look = () => {
        if (row.hasAttribute("active")) window.flashes++;
        requestAnimationFrame(look);
      };
      look();
    });
    await on.openGroup("Groups");
    await on.openGroup("Ungrouped");
    await selected(false);
    assert.equal(await page.evaluate(() => window.flashes), 0, "Subscriptions shouldn't flash between groups");
    assert.equal(await on.sidebar.locator('[aria-current="page"]').count(), 1);
    await shot("group");
    await page.reload();
    await on.view.getByRole("heading", { level: 1 }).waitFor();
    await selected(false);
    await subscriptions.locator("a").click();
    await on.view.waitFor({ state: "detached" });
    await selected(true);
    await page.goBack();
    await on.view.waitFor();
    await selected(false);
  },

  async "typing a group name never triggers YouTube's video shortcuts"({ page, on }) {
    await on.visit("watch?v=565uU9YEP18");
    await on.button.click();
    const muted = () => page.evaluate(() => document.querySelector("video").muted);
    const before = await muted();
    const input = await on.newGroupInput();
    await input.pressSequentially("mfkc");
    assert.equal(await input.inputValue(), "mfkc");
    assert.equal(await muted(), before);
    assert.equal(await page.evaluate(() => document.fullscreenElement), null);
  },
};

let refused = false;

async function check(title, scenario) {
  const { context, page } = await openYouTubeWithExtension();
  page.setDefaultTimeout(20_000);
  page.on("response", (response) => {
    if (response.request().isNavigationRequest() && [403, 429].includes(response.status())) refused = true;
  });
  const slug = title.replace(/\W+/g, "-");
  const shot = async (name) => {
    await page.waitForTimeout(PAGE_FADE);
    await page.screenshot({ path: join(evidence, `${slug}--${name}.png`) });
  };
  try {
    await scenario({ page, on: driver(page), shot });
    console.log(`held    ${title}`);
    return true;
  } catch (error) {
    await shot("failed");
    console.log(`FAILED  ${title}\n${error.message.split("\n").slice(0, 12).join("\n")}`);
    return false;
  } finally {
    await context.close();
  }
}

const wanted = process.argv.slice(2);
const waiting = Object.entries(scenarios).filter(
  ([title]) => wanted.length === 0 || wanted.some((start) => title.startsWith(start)),
);
const results = [];
for (const [title, scenario] of waiting) {
  results.push(await check(title, scenario));
  if (refused) {
    console.log("YouTube is refusing automated visits. Stopped; try again in a few hours.");
    break;
  }
  await setTimeout(PAUSE);
}
console.log(`${results.filter(Boolean).length} of ${waiting.length} held. Screenshots: ${evidence}`);
process.exitCode = results.length === waiting.length && results.every(Boolean) ? 0 : 1;

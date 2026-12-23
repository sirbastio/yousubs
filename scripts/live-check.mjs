import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { JSDOM } from "jsdom";
import { openYouTubeWithExtension } from "./browser.mjs";

const PAGE_FADE = 800;
const evidence = process.env.EVIDENCE_DIR ?? join(tmpdir(), "yousubs-evidence");
mkdirSync(evidence, { recursive: true });

const MKBHD = { handle: "@mkbhd", id: "UCBJycsmduvYEL83R_U4JriQ", name: "Marques Brownlee" };
const VERITASIUM = { handle: "@veritasium", id: "UCHnyfMqiRRG1u-2MsSQLbXA", name: "Veritasium" };
const KURZGESAGT = { handle: "@kurzgesagt", id: "UCsXVk37bltHxD1rDPwtNM8Q", name: "Kurzgesagt – In a Nutshell" };

async function extensionWorld(page) {
  const session = await page.context().newCDPSession(page);
  const found = new Promise((resolve) =>
    session.on("Runtime.executionContextCreated", ({ context }) => {
      if (context.name === "YouSubs") resolve(context.id);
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
  return {
    button,
    picker,
    sidebar,
    view,
    visit: async (address) => {
      await page.goto(`https://www.youtube.com/${address}`);
      await button.or(sidebar).first().waitFor({ state: "attached" });
    },
    addToNewGroup: async (name) => {
      await button.click();
      const input = picker.getByRole("textbox", { name: "Group name" });
      const another = picker.getByRole("button", { name: "New group" });
      await input.or(another).waitFor();
      if (await another.isVisible()) await another.click();
      await input.fill(name);
      await input.press("Enter");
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
    names: (tab) => view.locator(tab === "channels" ? ".channel-link span:last-child" : ".video h3").allInnerTexts(),
  };
}

const saved = (channels, groups = []) => {
  const bucket = (id) => {
    let hash = 0;
    for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
    return `c${hash % 64}`;
  };
  const items = { groups };
  for (const [channel, subscribed, ...groupIds] of channels) {
    (items[bucket(channel.id)] ??= {})[channel.id] = [channel.name, subscribed, ...groupIds];
  }
  return `chrome.storage.sync.set(${JSON.stringify(items)})`;
};

async function feedOf({ id }) {
  const response = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`);
  const feed = new JSDOM(await response.text(), { contentType: "text/xml" }).window.document;
  return [...feed.getElementsByTagName("entry")].map((entry) => ({
    title: entry.getElementsByTagName("title")[0].textContent,
    published: Date.parse(entry.getElementsByTagName("published")[0].textContent),
    short: entry.getElementsByTagName("link")[0].getAttribute("href").includes("/shorts/"),
  }));
}

async function pretendSubscribedTo(page, channels, delay = 0) {
  await page.route("**/youtubei/v1/browse?**", async (route) => {
    if (!gunzipSync(route.request().postDataBuffer()).includes('"FEchannels"')) return route.continue();
    await new Promise((resolve) => setTimeout(resolve, delay));
    const responseContext = { mainAppWebResponseContext: { loggedOut: false } };
    const items = channels.map(({ id, name }) => ({ channelRenderer: { channelId: id, title: { simpleText: name } } }));
    const shelf = { shelfRenderer: { content: { expandedShelfContentsRenderer: { items } } } };
    const content = { sectionListRenderer: { contents: [{ itemSectionRenderer: { contents: [shelf] } }] } };
    const tabs = [{ tabRenderer: { selected: true, content } }];
    return route.fulfill({ json: { responseContext, contents: { twoColumnBrowseResultsRenderer: { tabs } } } });
  });
  await page.evaluate(() => window.ytcfg.set("LOGGED_IN", true));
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
    await run(saved([[MKBHD, 0, "g1"], [VERITASIUM, 0, "g1"]], [["g1", "Mixed"]]));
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

  async "import opened by address waits to be asked"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    await page.evaluate(() => {
      window.ytcfg.set("LOGGED_IN", false);
      const endpoint = {
        commandMetadata: { webCommandMetadata: { url: "/feed/channels?yousubs=import", webPageType: "WEB_PAGE_TYPE_BROWSE" } },
        browseEndpoint: { browseId: "FEchannels" },
      };
      document.querySelector("ytd-app").dispatchEvent(new CustomEvent("yt-navigate", { bubbles: true, detail: { endpoint } }));
    });
    const dialog = page.locator("#yousubs-overlay dialog");
    await dialog.getByRole("button", { name: "Import" }).waitFor();
    await shot("waiting");
    await dialog.getByRole("button", { name: "Import" }).click();
    await dialog.getByText("Sign in to YouTube first").waitFor();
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

  async "3 latest videos of three channels, with a Shorts switch"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    const three = [MKBHD, VERITASIUM, KURZGESAGT];
    await run(saved(three.map((channel) => [channel, 0, "g1"]), [["g1", "Science"]]));
    await on.openGroup("Science");
    await on.view.locator(".video").first().waitFor();
    const uploads = (await Promise.all(three.map(feedOf))).flat();
    const expected = (shorts) =>
      uploads
        .filter((video) => shorts || !video.short)
        .sort((a, b) => b.published - a.published)
        .map((video) => video.title.trim());
    const shown = async () => (await on.names("videos")).map((title) => title.trim());
    const same = (actual, wanted) =>
      assert.deepEqual(actual.map((t) => t.replace(/\s+/g, " ")), wanted.map((t) => t.replace(/\s+/g, " ")));
    same(await shown(), expected(false));
    await shot("without-shorts");
    await on.view.getByRole("switch").check();
    same(await shown(), expected(true));
    assert.ok(uploads.some((video) => video.short), "these channels should have a Short to test with");
    await shot("with-shorts");
  },

  async "4 deleting a channel's only group sends it to Ungrouped"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    await on.addToNewGroup("Tech");
    await on.sidebar.getByRole("button", { name: "Options for Tech" }).click();
    await on.sidebar.getByRole("button", { name: "Delete" }).click();
    await on.sidebar.getByText("Its channels stay").waitFor();
    await on.sidebar.getByRole("button", { name: "Delete", exact: true }).click();
    await on.sidebar.locator("a", { hasText: "Tech" }).waitFor({ state: "detached" });
    await on.openGroup("Ungrouped");
    assert.deepEqual(await on.names("channels"), [MKBHD.name]);
    await shot("ungrouped");
  },

  async "5 one failing channel is named and the rest still show"({ page, on, shot }) {
    await page.route(`**/feeds/videos.xml?channel_id=${VERITASIUM.id}`, (route) => route.fulfill({ status: 500 }));
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, 0, "g1"], [VERITASIUM, 0, "g1"]], [["g1", "Mixed"]]));
    await on.openGroup("Mixed");
    await on.view.getByText(`Couldn't load videos from ${VERITASIUM.name}`).waitFor();
    assert.ok((await on.names("videos")).length > 0);
    await shot("partial");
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

  async "9 re-import asks only about the unsubscribed channel, and keep keeps it"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, 1, "g1"], [VERITASIUM, 1, "g1"], [KURZGESAGT, 0, "g1"]], [["g1", "Science"]]));
    await pretendSubscribedTo(page, [MKBHD]);
    await on.sidebar.getByText("Import subscriptions").click();
    const dialog = page.locator("#yousubs-overlay dialog");
    await dialog.getByText("You've unsubscribed").waitFor();
    assert.deepEqual(await dialog.locator(".gone span").allInnerTexts(), [VERITASIUM.name]);
    await shot("asks");
    await dialog.getByRole("button", { name: "Keep all" }).click();
    await on.openGroup("Science");
    await on.view.getByRole("tab", { name: "Channels" }).click();
    assert.deepEqual(await on.names("channels"), [KURZGESAGT.name, MKBHD.name, VERITASIUM.name]);
  },

  async "import can be left with Escape and started again"({ page, on }) {
    await on.visit(MKBHD.handle);
    const run = await extensionWorld(page);
    await run(saved([[MKBHD, 1], [VERITASIUM, 1]]));
    await pretendSubscribedTo(page, [MKBHD]);
    const dialog = page.locator("#yousubs-overlay dialog");
    for (let round = 0; round < 2; round++) {
      await on.sidebar.getByText("Import subscriptions").click();
      await dialog.getByText("You've unsubscribed").waitFor();
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "detached" });
      await on.view.getByRole("heading", { level: 1, name: "Ungrouped" }).waitFor();
    }
    assert.deepEqual(await on.names("channels"), [MKBHD.name, VERITASIUM.name]);
  },

  async "leaving during an import stops it"({ page, on }) {
    await on.visit(`${MKBHD.handle}/videos`);
    await pretendSubscribedTo(page, [], 0);
    await on.sidebar.getByText("Import subscriptions").click();
    await page.locator("#yousubs-overlay dialog").getByText("Reading your subscriptions").waitFor();
    await page.goBack();
    await page.locator("#yousubs-overlay dialog").waitFor({ state: "detached" });
    await page.waitForTimeout(700);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(2500);
    assert.equal(await page.evaluate(() => window.scrollY), 0);
  },

  async "a video by several creators offers each real channel"({ page, on, shot }) {
    await on.visit("watch?v=TTRCk8UROwU");
    await on.button.click();
    await on.picker.getByText("Which channel?").waitFor();
    assert.deepEqual(await on.picker.locator(".creator-name").allInnerTexts(), ["Latto", "Doja Cat"]);
    await shot("which-channel");
    await on.picker.getByRole("button", { name: "Doja Cat" }).click();
    await on.picker.getByLabel("Group name").fill("Music");
    await page.keyboard.press("Enter");
    await on.button.getByText("1 of 2 grouped").waitFor();
    await on.visit("channel/UCzpl23pGTHVYqvKsgY0A-_w");
    await on.button.getByText("Music").waitFor();
  },

  async "pressing Enter twice makes one group, by keyboard alone"({ page, on }) {
    await on.visit(MKBHD.handle);
    await on.button.focus();
    await page.keyboard.press("Enter");
    await on.picker.getByLabel("Group name").waitFor();
    await page.keyboard.type("Tech");
    await page.evaluate(() => {
      const form = document.querySelector("#yousubs-button").shadowRoot.querySelector("form");
      form.requestSubmit();
      form.requestSubmit();
    });
    await on.picker.getByRole("checkbox", { name: "Tech" }).waitFor();
    assert.equal(await on.sidebar.locator("a", { hasText: "Tech" }).count(), 1);
    await page.keyboard.press("Enter");
    await on.picker.getByLabel("Group name").waitFor();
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

  async "signed out, import asks for sign-in"({ page, on, shot }) {
    await on.visit(MKBHD.handle);
    await on.sidebar.getByText("Import subscriptions").click();
    await page.locator("#yousubs-overlay dialog").getByText("Sign in to YouTube first").waitFor();
    await shot("signed-out");
  },

  async "typing a group name never triggers YouTube's video shortcuts"({ page, on }) {
    await on.visit("watch?v=565uU9YEP18");
    await on.button.click();
    const muted = () => page.evaluate(() => document.querySelector("video").muted);
    const before = await muted();
    await on.picker.getByLabel("Group name").pressSequentially("mfkc");
    assert.equal(await on.picker.getByLabel("Group name").inputValue(), "mfkc");
    assert.equal(await muted(), before);
    assert.equal(await page.evaluate(() => document.fullscreenElement), null);
  },
};

async function check(title, scenario) {
  const { context, page } = await openYouTubeWithExtension();
  page.setDefaultTimeout(20_000);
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
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) results.push(await check(...next));
  }),
);
console.log(`${results.filter(Boolean).length} of ${results.length} held. Screenshots: ${evidence}`);
process.exitCode = results.every(Boolean) ? 0 : 1;

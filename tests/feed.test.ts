// @vitest-environment jsdom
import { describe, expect, test } from "vitest";
import {
  changedFeeds,
  createFeedReader,
  createPageReader,
  latestShorts,
  latestVideos,
  loadFeeds,
  parseFeed,
  ofLastTwoWeeks,
  trendingFirst,
  uploadsWith,
} from "../src/feed";

const entry = (id: string, published: string, kind: "watch" | "shorts" = "watch", title = `Video ${id}`) => `
  <entry>
    <yt:videoId>${id}</yt:videoId>
    <title>${title}</title>
    <link rel="alternate" href="https://www.youtube.com/${kind === "shorts" ? `shorts/${id}` : `watch?v=${id}`}"/>
    <published>${published}</published>
    <media:group><media:title>Other</media:title><media:community><media:statistics views="1234"/></media:community></media:group>
  </entry>`;

const feed = (...entries: string[]) => `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
  <title>Channel</title><published>2008-03-21T15:25:54+00:00</published>${entries.join("")}
</feed>`;

const a = { id: "UCa", name: "Channel A" };
const b = { id: "UCb", name: "Channel B" };

describe("reading a channel's feed", () => {
  test("each upload has what the list shows", () => {
    expect(parseFeed(feed(entry("v1", "2026-12-20T10:00:00+00:00", "watch", "Cats &amp; dogs")), a)).toEqual([
      {
        id: "v1",
        title: "Cats & dogs",
        published: Date.parse("2026-12-20T10:00:00Z"),
        views: 1234,
        isShort: false,
        channel: a,
      },
    ]);
  });

  test("Shorts are recognised", () => {
    expect(parseFeed(feed(entry("s1", "2026-12-20T10:00:00+00:00", "shorts")), a)[0]?.isShort).toBe(true);
  });

  test("an entry without a video or a date is left out", () => {
    const noDate = entry("v2", "");
    const noVideo = entry("", "2026-12-20T10:00:00+00:00");
    const good = entry("v1", "2026-12-20T10:00:00+00:00");
    expect(parseFeed(feed(noDate, noVideo, good), a).map((video) => video.id)).toEqual(["v1"]);
  });

  test("an entry without a link isn't taken for a Short", () => {
    const noLink = entry("v1", "2026-12-20T10:00:00+00:00").replace(/<link.*?\/>/, "");
    expect(parseFeed(feed(noLink), a)[0]?.isShort).toBe(false);
  });

  test("something that isn't a feed is an error, not an empty list", () => {
    expect(() => parseFeed("<html><body>Error", a)).toThrow();
  });

  test("a feed that was cut off, or whose videos can't be read, is an error too", () => {
    const whole = feed(entry("v1", "2026-12-20T10:00:00+00:00"));
    expect(() => parseFeed(whole.slice(0, whole.indexOf("<entry>")), a)).toThrow();
    expect(() => parseFeed(feed(entry("v1", "someday"), entry("v2", "")), a)).toThrow();
    expect(parseFeed(feed(), a)).toEqual([]);
  });
});

describe("a group's latest videos", () => {
  const pages: Record<string, string> = {
    "channel_id=UCa": feed(entry("a-new", "2026-12-22T10:00:00+00:00"), entry("a-old", "2026-12-01T10:00:00+00:00")),
    "channel_id=UCb": feed(entry("b-short", "2026-12-21T10:00:00+00:00", "shorts"), entry("b-mid", "2026-12-10T10:00:00+00:00")),
    "playlist_id=UULFb": feed(entry("b-mid", "2026-12-10T10:00:00+00:00")),
  };
  const read = createFeedReader(async (list) => pages[list] ?? null);
  const pause = async () => {};

  const nothing = { videos: [], complete: true };

  test("come from every channel, newest first, with Shorts apart", async () => {
    const { videos } = await loadFeeds([a, b], read);
    expect(latestVideos(videos).map((v) => v.id)).toEqual(["a-new", "b-mid", "a-old"]);
    expect(latestShorts(videos).map((v) => v.id)).toEqual(["b-short"]);
  });

  test("aren't crowded out by a channel's Shorts", async () => {
    const lists: Record<string, string> = {
      "channel_id=UCa": feed(entry("short", "2026-12-22T10:00:00+00:00", "shorts"), entry("v1", "2026-12-21T10:00:00+00:00")),
      "playlist_id=UULFa": feed(entry("v1", "2026-12-21T10:00:00+00:00"), entry("v2", "2026-12-20T10:00:00+00:00")),
    };
    const { videos, failed } = await loadFeeds([a], createFeedReader(async (list) => lists[list] ?? null));
    expect(latestVideos(videos).map((v) => v.id)).toEqual(["v1", "v2"]);
    expect(latestShorts(videos).map((v) => v.id)).toEqual(["short"]);
    expect(failed).toEqual([]);
  });

  test("still show when one channel fails, and name that channel", async () => {
    const gone = { id: "UCgone", name: "Gone" };
    const { videos, failed } = await loadFeeds([a, gone, b], read, { pause });
    expect(videos).toHaveLength(4);
    expect(failed).toEqual([gone]);
  });

  test("arrive channel by channel, counting the channels still to come", async () => {
    const steps: [number, number][] = [];
    await loadFeeds([a, { id: "UCgone", name: "Gone" }, b], read, {
      pause,
      onProgress: ({ videos, waiting }) => steps.push([videos.length, waiting]),
    });
    expect([...new Set(steps.map(([, waiting]) => waiting))]).toEqual([2, 1, 0]);
    expect(steps[0]![0]).toBeLessThan(4);
    expect(steps.at(-1)![0]).toBe(4);
  });

  test("are settled once every channel has been asked, though one is still asked again", async () => {
    const steps: [boolean, number][] = [];
    await loadFeeds([a, { id: "UCgone", name: "Gone" }, b], read, {
      pause,
      onProgress: ({ settled, waiting }) => steps.push([settled, waiting]),
    });
    expect(steps[0]![0]).toBe(false);
    expect(steps.find(([settled]) => settled)).toEqual([true, 1]);
  });

  test("stop being asked for once the list is left", async () => {
    const leaving = new AbortController();
    const channels = Array.from({ length: 30 }, (_, i) => ({ id: `UC${i}`, name: `${i}` }));
    let asked = 0;
    await loadFeeds(channels, async () => (asked++, nothing), {
      onProgress: () => leaving.abort(),
      signal: leaving.signal,
    });
    expect(asked).toBeLessThanOrEqual(12);
  });

  test("load a few channels at a time", async () => {
    let active = 0;
    let most = 0;
    const channels = Array.from({ length: 30 }, (_, i) => ({ id: `UC${i}`, name: `${i}` }));
    await loadFeeds(channels, async () => {
      most = Math.max(most, ++active);
      await new Promise((resolve) => setTimeout(resolve, 1));
      active--;
      return nothing;
    });
    expect(most).toBeGreaterThan(1);
    expect(most).toBeLessThanOrEqual(12);
  });
});

describe("when YouTube's feeds keep failing", () => {
  const good = feed(entry("v1", "2026-12-20T10:00:00+00:00"));
  const old = parseFeed(feed(entry("old", "2026-12-01T10:00:00+00:00")), a);
  const failing = (times: number, asked: string[] = []) =>
    createFeedReader(async (list) => {
      asked.push(list);
      if (asked.length <= times) throw new Error("503");
      return good;
    });
  const pauses: number[] = [];
  const pause = async (time: number) => void pauses.push(time);

  test("a channel is asked for again until it answers", async () => {
    pauses.length = 0;
    const { videos, failed } = await loadFeeds([a], failing(6), { pause });
    expect(videos.map((v) => v.id)).toEqual(["v1"]);
    expect(failed).toEqual([]);
    expect(pauses).toEqual([1000, 2000, 3000, 4000, 4000, 4000]);
  });

  test("the lengths known from last time stay with the videos, as feeds have none", async () => {
    const known = parseFeed(good, a).map((video) => ({ ...video, length: "10:01" }));
    const { videos, fresh } = await loadFeeds([a], failing(0), { remembered: { UCa: known }, pause });
    expect(videos.map(({ id, length }) => [id, length])).toEqual([["v1", "10:01"]]);
    expect(fresh.UCa?.[0]?.length).toBe("10:01");
  });

  test("one that never answers is named in the end", async () => {
    const asked: string[] = [];
    const { failed, waiting } = await loadFeeds([a], failing(Infinity, asked), { pause });
    expect(failed).toEqual([a]);
    expect(waiting).toBe(0);
    expect(asked).toHaveLength(12);
  });

  test("the videos it had last time show instead, without a complaint", async () => {
    const steps: string[][] = [];
    const { videos, fresh, failed } = await loadFeeds([a], failing(Infinity), {
      remembered: { UCa: old },
      onProgress: (soFar) => steps.push(soFar.videos.map((v) => v.id)),
      pause,
    });
    expect(steps[0]).toEqual(["old"]);
    expect(videos.map((v) => v.id)).toEqual(["old"]);
    expect(failed).toEqual([]);
    expect(fresh).toEqual({});
  });

  test("new videos show even when the list without Shorts never comes", async () => {
    const short = feed(entry("s1", "2026-12-20T10:00:00+00:00", "shorts"));
    const read = createFeedReader(async (list) => {
      if (list.startsWith("playlist_id")) throw new Error("503");
      return short;
    });
    const steps: number[] = [];
    const { videos, failed } = await loadFeeds([a], read, {
      remembered: { UCa: old },
      onProgress: ({ waiting }) => steps.push(waiting),
      pause,
    });
    expect(latestVideos(videos).concat(latestShorts(videos)).map((v) => v.id)).toEqual(["old", "s1"]);
    expect(steps[0]).toBe(0);
    expect(failed).toEqual([]);
  });

  test("the channel's page stands in, once, and the feed's exact dates win when it answers", async () => {
    const onPage = (id: string, published: number) => ({ ...old[0]!, id, published });
    let pages = 0;
    const readPage = async () => (pages++, [onPage("v1", 5), onPage("v0", 4)]);
    const steps: [string[], number][] = [];
    const { videos, failed } = await loadFeeds([a], failing(3), {
      readPage,
      onProgress: (soFar) => steps.push([soFar.videos.map((v) => v.id), soFar.waiting]),
      pause,
    });
    expect(steps[1]).toEqual([["v1", "v0"], 0]);
    expect(pages).toBe(1);
    expect(videos.map((v) => v.published)).toEqual([Date.parse("2026-12-20T10:00:00Z")]);
    expect(failed).toEqual([]);
    const without = await loadFeeds([a], failing(Infinity), { readPage, remembered: { UCa: [onPage("v0", 9)] }, pause });
    expect(without.videos.map((v) => [v.id, v.published])).toEqual([["v1", 5], ["v0", 9]]);
    expect(without.failed).toEqual([]);
    expect(Object.keys(without.fresh)).toEqual(["UCa"]);
  });

  test("a page without videos doesn't count as an answer", async () => {
    const readPage = createPageReader(async () => []);
    expect((await loadFeeds([a], failing(Infinity), { readPage, pause })).failed).toEqual([a]);
  });

  test("a video that Shorts crowd out of a channel's uploads is looked up without them", async () => {
    const lists: string[] = [];
    const list = (name: string, ids: string[]) => async () => {
      lists.push(name);
      return parseFeed(feed(...ids.map((id) => entry(id, "2026-12-20T10:00:00+00:00"))), a);
    };
    const read = async (ids: string[]) =>
      (await uploadsWith(ids, a, list("all", ["v1"]), list("no Shorts", ["v1", "v0"]))).map(({ id }) => id);
    expect(await read(["v1"])).toEqual(["v1"]);
    expect(lists).toEqual(["all"]);
    expect(await read(["v1", "v0"])).toContain("v0");
    expect(lists).toEqual(["all", "all", "no Shorts"]);
  });

  test("nothing more is asked once the list is left", async () => {
    const leaving = new AbortController();
    const asked: string[] = [];
    await loadFeeds([a], failing(Infinity, asked), { signal: leaving.signal, pause: async () => leaving.abort() });
    expect(asked).toHaveLength(1);
  });
});

describe("asking YouTube again", () => {
  const good = feed(entry("v1", "2026-12-20T10:00:00+00:00"));

  test("isn't needed within five minutes", async () => {
    let now = 0;
    let asked = 0;
    const read = createFeedReader(async () => (asked++, good), () => now);
    await read(a);
    now = 4 * 60_000;
    await read(a);
    expect(asked).toBe(1);
    now = 6 * 60_000;
    await read(a);
    expect(asked).toBe(2);
  });

  test("isn't needed for uploads another tab just read, and skips the second feed when only the latest matter", async () => {
    const asked: string[] = [];
    const short = feed(entry("s1", "2026-12-20T10:00:00+00:00", "shorts"));
    const read = createFeedReader(async (list) => (asked.push(list), list.startsWith("channel_id") ? short : good));
    expect((await read(a, true)).videos.map((video) => video.id)).toEqual(["s1"]);
    expect(asked).toEqual(["channel_id=UCa"]);
    expect((await read(a)).videos.map((video) => video.id)).toEqual(["s1", "v1"]);
    expect(asked).toEqual(["channel_id=UCa", "playlist_id=UULFa"]);
  });

  test("happens at once after a reply that wasn't a feed", async () => {
    const replies = ["<html><body>Error", good];
    const read = createFeedReader(async () => replies.shift()!);
    await expect(read(a)).rejects.toThrow();
    expect((await read(a)).videos.map((video) => video.id)).toEqual(["v1"]);
  });
});

test("only feeds that differ from the remembered ones are saved again", () => {
  const video = { id: "v1", title: "One", published: 1, views: 5, isShort: false, channel: a };
  const remembered = { UCa: [video], UCb: [video] };
  expect(changedFeeds({ UCa: [{ ...video }], UCb: [{ ...video, views: 6 }] }, remembered)).toEqual({
    UCb: [{ ...video, views: 6 }],
  });
  expect(changedFeeds({ UCa: [{ ...video, length: "1:00" }], UCc: [] }, remembered)).toEqual({
    UCa: [{ ...video, length: "1:00" }],
    UCc: [],
  });
});

describe("trending videos", () => {
  const now = Date.parse("2026-12-31T12:00:00Z");
  const video = (id: string, daysAgo: number, views: number, channel = a, isShort = false) => ({
    id,
    title: id,
    published: now - daysAgo * 24 * 60 * 60_000,
    views,
    isShort,
    channel,
  });
  const ranked = (videos: ReturnType<typeof video>[], all = videos) => trendingFirst(videos, all, now).map(({ id }) => id);
  const usual = (views: number, channel = a, isShort = false) =>
    [20, 30, 40, 50, 60].map((days) => video(`${channel.id}${days}`, days, views, channel, isShort));

  test("do well for their own channel, however big it is", () => {
    const small = video("small hit", 2, 5000, a);
    const big = video("big as usual", 2, 1_000_000, b);
    expect(ranked([big, small], [big, small, ...usual(1000, a), ...usual(1_000_000, b)])).toEqual(["small hit", "big as usual"]);
  });

  test("fall with age, but not in their first three days", () => {
    const videos = [video("old hit", 300, 20_000), video("week", 7, 3000), video("two days", 2, 2000), video("today", 0.5, 1500)];
    expect(ranked(videos, [...videos, ...usual(1000)])).toEqual(["two days", "today", "week", "old hit"]);
  });

  test("are at most two weeks old", () => {
    const videos = [video("today", 0, 1), video("two weeks", 14, 1), video("older", 14.1, 1_000_000)];
    expect(ofLastTwoWeeks(videos, now).map(({ id }) => id)).toEqual(["today", "two weeks"]);
  });

  test("compare Shorts with Shorts, and cope with no views at all", () => {
    const regular = video("regular", 1, 3000);
    expect(ranked([video("none", 1, 0), regular], [regular, ...usual(1000), ...usual(900_000, a, true)])).toEqual(["regular", "none"]);
    expect(ranked([video("none", 1, 0)])).toEqual(["none"]);
  });
});

import { describe, expect, test } from "vitest";
import { type SubscriptionList, readLatestVideos, readRest, readSubscriptions, stillOwed } from "../src/subscriptions";

const id = (n: number) => `UC${String(n).padStart(22, "0")}`;
const row = (n: number) => ({ channelRenderer: { channelId: id(n), title: { simpleText: `Channel ${n}` } } });
const rows = (count: number) => Array.from({ length: count }, (_, n) => row(n));
const ACCOUNT = `"DATASYNC_ID":"123||"`;

function page(items: object[], { more = false, config = ACCOUNT, header = {}, next = {} } = {}): string {
  const shelf = { shelfRenderer: { content: { expandedShelfContentsRenderer: { items } } } };
  const contents = [{ itemSectionRenderer: { contents: [shelf] } }, ...(more ? [{ continuationItemRenderer: next }] : [])];
  const tabs = [{ tabRenderer: { content: { sectionListRenderer: { contents, header } } } }];
  const data = JSON.stringify({ contents: { twoColumnBrowseResultsRenderer: { tabs } } });
  return `<html><script>ytcfg.set({${config}});</script><script>var ytInitialData = ${data};</script><script>x</script></html>`;
}

describe("reading the subscriptions page", () => {
  test("finds every channel and the account", () => {
    const list = readSubscriptions(page(rows(120)), []);
    expect(list).toMatchObject({ account: "123||", complete: true });
    expect(list!.channels).toHaveLength(120);
    expect(list!.channels[1]).toEqual({ id: id(1), name: "Channel 1", avatar: null });
  });

  test("keeps a channel's short description when the page has one", () => {
    const described = (n: number, descriptionSnippet: object) => ({
      channelRenderer: { ...row(n).channelRenderer, descriptionSnippet },
    });
    const items = [described(0, { runs: [{ text: "Easy " }, { text: "recipes" }] }), described(1, { simpleText: "Chess" }), row(2)];
    const { channels } = readSubscriptions(page(items), [])!;
    expect(channels.map(({ description }) => description)).toEqual(["Easy recipes", "Chess", undefined]);
  });

  test("a list of exactly 200 may be cut off by YouTube, so it is incomplete", () => {
    expect(readSubscriptions(page(rows(200)), [])?.complete).toBe(false);
    expect(readSubscriptions(page(rows(199)), [])?.complete).toBe(true);
  });

  test("a list that promises more is incomplete", () => {
    expect(readSubscriptions(page(rows(5), { more: true }), [])).toMatchObject({ complete: false, cutOff: true });
  });

  test("a list missing a subscription the sidebar shows is incomplete", () => {
    expect(readSubscriptions(page(rows(5)), [id(1), id(99)])?.complete).toBe(false);
    expect(readSubscriptions(page(rows(5)), [id(1), id(4)])?.complete).toBe(true);
  });

  test("a row that can't be read makes the list incomplete", () => {
    const list = readSubscriptions(page([...rows(5), { channelRenderer: { channelId: "odd" } }]), []);
    expect(list).toMatchObject({ complete: false });
    expect(list!.channels).toHaveLength(5);
  });

  test("an empty list never counts as everything unsubscribed", () => {
    expect(readSubscriptions(page([]), [])).toMatchObject({ channels: [], complete: false });
  });

  test("a page without the list or the account can't be read", () => {
    expect(readSubscriptions("<html>We're sorry</html>", [])).toBeNull();
    expect(readSubscriptions(page(rows(5), { config: "" }), [])).toBeNull();
    expect(readSubscriptions(`${ACCOUNT}<script>var ytInitialData = {broken};</script>`, [])).toBeNull();
  });
});

describe("reading a list that YouTube cuts off", () => {
  const goOn = (token: string) => ({ continuationEndpoint: { continuationCommand: { token } } });
  const ORDERS = ["relevant", "new", "a-z"];
  const header = (chosen: string) => ({
    chips: ORDERS.map((token) => ({
      listItemViewModel: { isSelected: token === chosen, onTap: { commands: [{}, { continuationCommand: { token } }] } },
    })),
  });
  const part = (from: number, count: number, next?: string) => ({
    actions: [{ items: [...rows(from + count).slice(from), ...(next ? [{ continuationItemRenderer: goOn(next) }] : [])] }],
  });
  const youTube = (parts: Record<string, unknown>) => {
    const asked: string[] = [];
    const switched: number[] = [];
    const asking = {
      ask: async (token: string) => (asked.push(token), parts[token] ?? null),
      onSwitch: async (from: number) => void switched.push(from),
      pause: 0,
    };
    return { asked, switched, asking };
  };
  const readAll = async (...[list, sidebar, asking]: [SubscriptionList, string[], ReturnType<typeof youTube>["asking"] & { goBackTo?: number }]) => {
    let found: SubscriptionList | undefined;
    await readRest(list, sidebar, { ...asking, onRead: async (whole) => void (found = whole) });
    return found!;
  };
  const all = { "a-z": part(0, 100, "2"), "2": part(100, 100, "3"), "3": part(200, 100, "4"), "4": part(300, 100) };

  test("finds all of 400 in the A-Z order, then goes back to the order the user had", async () => {
    const { asked, switched, asking } = youTube({ ...all, relevant: part(0, 200) });
    const first = readSubscriptions(page(rows(200), { header: header("relevant") }), [id(399)])!;
    expect(first.cutOff).toBe(true);
    const whole = await readAll(first, [id(399)], asking);
    expect(whole).toMatchObject({ complete: true, cutOff: false, goBackTo: 0 });
    expect(whole.channels).toHaveLength(400);
    expect(asked).toEqual(["a-z", "2", "3", "4", "relevant"]);
    expect(switched).toEqual([0]);
  });

  test("goes on from the page itself when the user already sorts A-Z, and leaves that order", async () => {
    const { asked, switched, asking } = youTube(all);
    const first = readSubscriptions(page(rows(100), { more: true, header: header("a-z"), next: goOn("2") }), [])!;
    const whole = await readAll(first, [], asking);
    expect(whole.channels).toHaveLength(400);
    expect(asked).toEqual(["2", "3", "4"]);
    expect(switched).toEqual([]);
  });

  test("goes back to the order an interrupted visit left", async () => {
    const { asked, asking } = youTube({ ...all, new: part(0, 200) });
    const first = readSubscriptions(page(rows(100), { more: true, header: header("a-z"), next: goOn("2") }), [])!;
    await readAll(first, [], { ...asking, goBackTo: 1 });
    expect(asked).toEqual(["2", "3", "4", "new"]);
  });

  test("a part that fails keeps what was found, never counts as complete, and still goes back", async () => {
    const { asked, asking } = youTube({ "a-z": all["a-z"], "2": all["2"] });
    const first = readSubscriptions(page(rows(200), { header: header("relevant") }), [])!;
    const found = await readAll(first, [], asking);
    expect(found).toMatchObject({ complete: false, cutOff: true, goBackTo: 0 });
    expect(found.channels).toHaveLength(200);
    expect(asked).toEqual(["a-z", "2", "3", "relevant"]);
  });

  test("going back is owed until the page shows another order than A-Z", () => {
    const sorted = (chosen: string) => readSubscriptions(page(rows(3), { header: header(chosen) }), [])!;
    expect(stillOwed(sorted("a-z"), 0)).toBe(0);
    expect(stillOwed(sorted("relevant"), 0)).toBeUndefined();
    expect(stillOwed(sorted("new"), 0)).toBeUndefined();
  });

  test("the list is ready before going back, and a problem with it doesn't stop that", async () => {
    const { asked, asking } = youTube({ ...all, relevant: part(0, 200) });
    const first = readSubscriptions(page(rows(200), { header: header("relevant") }), [])!;
    const onRead = async () => {
      expect(asked).toEqual(["a-z", "2", "3", "4"]);
      throw new Error("storage is full");
    };
    await expect(readRest(first, [], { ...asking, onRead })).rejects.toThrow("storage is full");
    expect(asked.at(-1)).toBe("relevant");
  });

  test("without the orders, nothing is asked", async () => {
    const { asked, asking } = youTube(all);
    const first = readSubscriptions(page(rows(200)), [])!;
    expect(await readAll(first, [], asking)).toBe(first);
    expect(asked).toEqual([]);
  });
});

describe("reading the latest videos", () => {
  const tap = (browseId: string) => ({ onTap: { innertubeCommand: { browseEndpoint: { browseId } } } });
  const byAvatar = (n: number) => ({
    image: { decoratedAvatarViewModel: { rendererContext: { commandContext: tap(id(n)) } } },
  });
  const byName = (n: number) => ({
    metadata: { contentMetadataViewModel: { metadataRows: [{ metadataParts: [{ text: { commandRuns: [tap(id(n))] } }] }] } },
  });
  const lockup = (contentId: string, lockupMetadataViewModel: object, contentType = "LOCKUP_CONTENT_TYPE_VIDEO") => ({
    richItemRenderer: { content: { lockupViewModel: { contentId, contentType, metadata: { lockupMetadataViewModel } } } },
  });

  test("finds each video's channel, in YouTube's order, and skips what it can't place", () => {
    const items = [
      lockup("a", byAvatar(1)),
      lockup("b", byName(2)),
      lockup("several-creators", {}),
      lockup("list", byAvatar(1), "LOCKUP_CONTENT_TYPE_PLAYLIST"),
      lockup("c", byAvatar(1)),
    ];
    expect(readLatestVideos(page(items))).toEqual({
      account: "123||",
      videos: [
        { id: "a", channel: id(1) },
        { id: "b", channel: id(2) },
        { id: "c", channel: id(1) },
      ],
    });
  });

  test("leaves out the Most relevant shelf above the list", () => {
    const contents = [lockup("old", byAvatar(2)), lockup("a", byAvatar(1))];
    const shelf = { richSectionRenderer: { content: { richShelfRenderer: { contents } } } };
    const items = [shelf, lockup("new", byAvatar(1)), lockup("a", byAvatar(1))];
    expect(readLatestVideos(page(items))?.videos.map((video) => video.id)).toEqual(["new", "a"]);
  });

  test("a page without videos or the account can't be read", () => {
    expect(readLatestVideos(page([]))).toBeNull();
    expect(readLatestVideos("<html>We're sorry</html>")).toBeNull();
    expect(readLatestVideos(page([lockup("a", byAvatar(1))], { config: "" }))).toBeNull();
  });
});

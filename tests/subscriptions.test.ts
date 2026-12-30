import { describe, expect, test } from "vitest";
import { readLatestVideos, readSubscriptions } from "../src/subscriptions";

const id = (n: number) => `UC${String(n).padStart(22, "0")}`;
const row = (n: number) => ({ channelRenderer: { channelId: id(n), title: { simpleText: `Channel ${n}` } } });
const rows = (count: number) => Array.from({ length: count }, (_, n) => row(n));
const ACCOUNT = `"DATASYNC_ID":"123||"`;

function page(items: object[], { more = false, config = ACCOUNT } = {}): string {
  const shelf = { shelfRenderer: { content: { expandedShelfContentsRenderer: { items } } } };
  const contents = [{ itemSectionRenderer: { contents: [shelf] } }, ...(more ? [{ continuationItemRenderer: {} }] : [])];
  const tabs = [{ tabRenderer: { content: { sectionListRenderer: { contents } } } }];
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
    expect(readSubscriptions(page(rows(5), { more: true }), [])).toMatchObject({ complete: false, more: true });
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

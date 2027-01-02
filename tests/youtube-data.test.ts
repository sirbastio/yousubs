import { describe, expect, test } from "vitest";
import {
  channelFromBrowse,
  channelsFromShort,
  channelsFromWatch,
  cssColour,
  hoverLooks,
  listedCards,
  menuFromPage,
  playbackFromPage,
  shortsFromPage,
  isRefusal,
  sidebarSubscriptions,
  unsubscribesFrom,
  subscriptionsFromPage,
  uploadsFromPage,
} from "../src/youtube-data";

const id = "UCBJycsmduvYEL83R_U4JriQ";
const picture = { thumbnails: [{ url: "https://yt3.ggpht.com/small" }, { url: "https://yt3.ggpht.com/large" }] };
const expected = { id, name: "Marques Brownlee", avatar: "https://yt3.ggpht.com/small" };

describe("finding the channel in YouTube's page data", () => {
  test("on a channel page", () => {
    const data = { metadata: { channelMetadataRenderer: { externalId: id, title: "Marques Brownlee", avatar: picture } } };
    expect(channelFromBrowse(data)).toEqual(expected);
    const about = { metadata: { channelMetadataRenderer: { ...data.metadata.channelMetadataRenderer, description: "Tech" } } };
    expect(channelFromBrowse(about)).toEqual({ ...expected, description: "Tech" });
    const tagged = (keywords: string) => ({ metadata: { channelMetadataRenderer: { ...data.metadata.channelMetadataRenderer, keywords } } });
    expect(channelFromBrowse(tagged("Tech reviews"))).toEqual({ ...expected, tags: "Tech reviews" });
    expect(channelFromBrowse(tagged("video, sharing, camera phone, video phone, free, upload"))).toEqual(expected);
  });

  test("on a page that isn't a channel", () => {
    expect(channelFromBrowse({ contents: {} })).toBeNull();
    expect(channelFromBrowse(undefined)).toBeNull();
  });

  const owner = { title: { runs: [{ text: "Marques Brownlee" }] }, thumbnail: picture };
  const watch = (videoOwnerRenderer: object) => ({
    contents: {
      twoColumnWatchNextResults: {
        results: { results: { contents: [{}, { videoSecondaryInfoRenderer: { owner: { videoOwnerRenderer } } }] } },
      },
    },
  });

  test("under a video", () => {
    const data = watch({ ...owner, navigationEndpoint: { browseEndpoint: { browseId: id } } });
    expect(channelsFromWatch(data)).toEqual([expected]);
  });

  const collaborator = (browseId: string, name: string, url: string) => ({
    listItemViewModel: {
      title: { content: name, commandRuns: [{ onTap: { innertubeCommand: { browseEndpoint: { browseId } } } }] },
      leadingAccessory: { avatarViewModel: { image: { sources: [{ url }] } } },
    },
  });
  const sharedBy = (...listItems: object[]) =>
    watch({
      navigationEndpoint: {
        showDialogCommand: {
          panelLoadingStrategy: {
            inlineContent: { dialogViewModel: { customContent: { listViewModel: { listItems } } } },
          },
        },
      },
    });

  test("under a video several creators share, every one of them", () => {
    const second = "UCHnyfMqiRRG1u-2MsSQLbXA";
    const data = sharedBy(
      collaborator(id, "Marques Brownlee", "https://yt3.ggpht.com/small"),
      collaborator(second, "Veritasium", "https://yt3.ggpht.com/v"),
    );
    expect(channelsFromWatch(data)).toEqual([
      expected,
      { id: second, name: "Veritasium", avatar: "https://yt3.ggpht.com/v" },
    ]);
  });

  test("under a video whose owner can't be read, none rather than a guess", () => {
    expect(channelsFromWatch(watch({}))).toEqual([]);
    expect(channelsFromWatch(undefined)).toEqual([]);
  });

  const short = (innertubeCommand: object, panels: object[] = []) => ({
    overlay: {
      reelPlayerOverlayRenderer: {
        playerOverlay: {
          reelPlayerOverlayViewModel: {
            metapanel: {
              reelMetapanelViewModel: {
                metadataItems: [
                  {},
                  {
                    reelChannelBarViewModel: {
                      channelName: { content: "@mkbhd", commandRuns: [{ onTap: { innertubeCommand } }] },
                      decoratedAvatarViewModel: {
                        decoratedAvatarViewModel: {
                          avatar: { avatarViewModel: { image: { sources: [{ url: "https://yt3.ggpht.com/small" }] } } },
                        },
                      },
                    },
                  },
                ],
              },
            },
          },
        },
      },
    },
    engagementPanels: panels,
  });

  test("on a Short, with the channel's name rather than its handle", () => {
    const header = {
      videoDescriptionHeaderRenderer: {
        channel: { simpleText: "Marques Brownlee" },
        channelNavigationEndpoint: { browseEndpoint: { browseId: id } },
      },
    };
    const description = {
      engagementPanelSectionListRenderer: { content: { structuredDescriptionContentRenderer: { items: [{}, header] } } },
    };
    const command = { browseEndpoint: { browseId: id } };
    expect(channelsFromShort(short(command, [{}, description]))).toEqual([expected]);
    expect(channelsFromShort(short(command))).toEqual([{ ...expected, name: "@mkbhd" }]);
  });

  test("on a Short whose owner can't be read, none", () => {
    expect(channelsFromShort(short({}))).toEqual([]);
    expect(channelsFromShort(undefined)).toEqual([]);
  });

  test("on the subscriptions page, with a protocol-relative picture address made https", () => {
    const title = { simpleText: "Marques Brownlee" };
    const thumbnail = { thumbnails: [{ url: "//yt3.ggpht.com/small" }] };
    const items = [{ channelRenderer: { channelId: id, title, thumbnail } }, { channelRenderer: { channelId: "odd", title } }];
    const shelf = { shelfRenderer: { content: { expandedShelfContentsRenderer: { items } } } };
    const contents = [{ itemSectionRenderer: { contents: [shelf] } }];
    const tabs = [{ tabRenderer: { content: { sectionListRenderer: { contents } } } }];
    const data = { contents: { twoColumnBrowseResultsRenderer: { tabs } } };
    expect(subscriptionsFromPage(data)).toEqual({ rows: 2, more: false, next: null, channels: [expected] });
  });
});

test("the sidebar's subscriptions exclude YouTube's own topic channels", () => {
  const entry = (browseId: string) => ({ guideEntryRenderer: { navigationEndpoint: { browseEndpoint: { browseId } } } });
  const section = (head: string, sectionItems: object[]) => ({
    guideCollapsibleSectionEntryRenderer: { headerEntry: entry(head), sectionItems },
  });
  const other = "UCHnyfMqiRRG1u-2MsSQLbXA";
  const guide = {
    items: [
      {
        guideSectionRenderer: {
          items: [
            section("FEsubscriptions", [
              entry(id),
              { guideCollapsibleEntryRenderer: { expandableItems: [entry(other), entry("FEchannels")] } },
            ]),
            section("FEtopics", [entry("UCYfdidRxbB8Qhf0Nx7ioOYw")]),
          ],
        },
      },
    ],
  };
  expect(sidebarSubscriptions(guide)).toEqual([id, other]);
});

describe("a channel's uploads in its playlist", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  const DAY = 24 * 60 * 60_000;
  const card = (contentId: string, ...facts: (string | undefined)[]) => ({
    lockupViewModel: {
      contentId,
      contentType: "LOCKUP_CONTENT_TYPE_VIDEO",
      metadata: {
        lockupMetadataViewModel: {
          title: { content: `Video ${contentId}` },
          metadata: {
            contentMetadataViewModel: { metadataRows: [{ metadataParts: facts.map((accessibilityLabel) => ({ accessibilityLabel })) }] },
          },
        },
      },
    },
  });
  const uploads = (...cards: unknown[]) => uploadsFromPage({ contents: cards }, ["short"], { id, name: "Marques Brownlee" }, now);

  test("have a title, views and roughly when they came out", () => {
    expect(uploads(card("v1", undefined, "5.6 million views", "4 days ago"))).toEqual([
      {
        id: "v1",
        title: "Video v1",
        published: now - 4 * DAY,
        views: 5_600_000,
        isShort: false,
        channel: { id, name: "Marques Brownlee" },
      },
    ]);
    const facts = [["373 views", "47 minutes ago"], ["16,764 views", "Streamed 1 month ago"], ["No views", "1 second ago"]];
    expect(uploads(...facts.map((each, i) => card(`${i}`, ...each))).map(({ views, published }) => [views, now - published])).toEqual([
      [373, 47 * 60_000],
      [16_764, 30 * DAY],
      [0, 1000],
    ]);
  });

  test("are Shorts when the playlist of Shorts has them", () => {
    const short = { onTap: { innertubeCommand: { reelWatchEndpoint: { videoId: "short" } } } };
    expect(shortsFromPage({ contents: [{ shortsLockupViewModel: short }, { shortsLockupViewModel: {} }] })).toEqual(["short"]);
    expect(uploads(card("short", "1 day ago"), card("v1", "1 day ago")).map((video) => video.isShort)).toEqual([true, false]);
  });

  test("say which are live or upcoming, though those have no date", () => {
    const live = card("live", undefined, "965 watching");
    const badges = [{ thumbnailBadgeViewModel: { text: "LIVE" } }];
    const contentImage = { thumbnailViewModel: { overlays: [{ thumbnailBottomOverlayViewModel: { badges } }] } };
    const [video] = uploads({ lockupViewModel: { ...live.lockupViewModel, contentImage } });
    expect(video).toMatchObject({ id: "live", isLive: true, published: now });
    expect(video).not.toHaveProperty("length");
  });

  test("leave out videos without a date or a mark, and pages in another language", () => {
    expect(uploads(card("v1", "3 waiting", "Scheduled for 1/2/27"), card("v2", "5,6 Millionen Aufrufe", "vor 4 Tagen"))).toEqual([]);
  });
});

describe("the videos on YouTube's own Subscriptions page", () => {
  const badge = (text: string) => ({ thumbnailBadgeViewModel: { text } });
  const card = (contentId: string, text: string, startPercent?: number, more = {}) => ({
    lockupViewModel: {
      contentId,
      contentType: "LOCKUP_CONTENT_TYPE_VIDEO",
      metadata: { lockupMetadataViewModel: { title: { content: `Title of ${contentId}` } } },
      contentImage: {
        thumbnailViewModel: {
          overlays: [
            {
              thumbnailBottomOverlayViewModel: {
                badges: [badge(text)],
                ...(startPercent && { progressBar: { thumbnailOverlayProgressBarViewModel: { startPercent } } }),
              },
            },
          ],
        },
      },
      ...more,
    },
  });

  test("say how long they are and how much was watched, on shelves too", () => {
    const shelf = { richShelfRenderer: { contents: [card("shelved", "1:02:03")] } };
    expect(listedCards([card("part", "31:26", 40), card("live", "LIVE"), shelf])).toEqual([
      { id: "part", percent: 40, length: "31:26" },
      { id: "live", percent: 0, isLive: true },
      { id: "shelved", percent: 0, length: "1:02:03" },
    ]);
  });

  const palette = { additiveBackground: 0x2b45c95e, textPrimary: 0xffe0fbe5, textSecondary: 0xffa7e1b2 };
  const themedPalette = { lightThemePalette: { ...palette, additiveBackground: 0x2145c95e }, darkThemePalette: palette };
  const coloursIn = (themedPalette: unknown) => listedCards([card("a", "1:00", 0, { themedPalette })])[0]!.colours;

  test("bring YouTube's colours for both themes", () => {
    expect(coloursIn(themedPalette)).toEqual({
      glow: "light-dark(#45c95e21, #45c95e2b)",
      text: "light-dark(#e0fbe5ff, #e0fbe5ff)",
      quiet: "light-dark(#a7e1b2ff, #a7e1b2ff)",
    });
  });

  test("have no colours when YouTube gives none, or some that can't be read", () => {
    expect(coloursIn(undefined)).toBeUndefined();
    expect(coloursIn({ darkThemePalette: palette })).toBeUndefined();
    expect(coloursIn({ ...themedPalette, lightThemePalette: { ...palette, textPrimary: "red" } })).toBeUndefined();
  });

  test("come with YouTube's own command for playing them on the card", () => {
    const inline = { watchEndpoint: { videoId: "a", playerParams: "from YouTube" } };
    const open = { watchEndpoint: { videoId: "a" } };
    const inlinePlayerData = { onVisible: { innertubeCommand: inline }, onSelect: { innertubeCommand: open } };
    const page = [card("a", "1:00", 0, { itemPlayback: { inlinePlayerData } }), card("b", "2:00")];
    expect(playbackFromPage(page, "a", false)).toEqual({ title: "Title of a", inline, open });
    expect(playbackFromPage(page, "b", false)).toBeNull();
    expect(playbackFromPage(page, "c", false)).toBeNull();
    expect(playbackFromPage(undefined, "a", false)).toBeNull();
  });

  test("include Shorts, which play the same way", () => {
    const inline = { watchEndpoint: { videoId: "s" } };
    const open = { reelWatchEndpoint: { videoId: "s" } };
    const short = {
      accessibilityText: "A Short",
      onTap: { innertubeCommand: open },
      inlinePlayerData: { onVisible: { innertubeCommand: inline } },
    };
    const page = { richShelfRenderer: { contents: [{ shortsLockupViewModel: short }] } };
    expect(playbackFromPage(page, "s", true)).toEqual({ title: "A Short", inline, open });
    expect(playbackFromPage(page, "other", true)).toBeNull();
  });
});

describe("the menu of a card on a YouTube page", () => {
  const item = (content: string, innertubeCommand: object) => ({
    listItemViewModel: { title: { content }, rendererContext: { commandContext: { onTap: { innertubeCommand } } } },
  });
  const queue = item("Add to queue", { signalServiceEndpoint: {} });
  const download = { downloadListItemViewModel: {} };
  const hide = item("Hide", { feedbackEndpoint: { feedbackToken: "token" } });
  const command = (...listItems: object[]) => ({
    showSheetCommand: {
      panelLoadingStrategy: { inlineContent: { sheetViewModel: { content: { listViewModel: { listItems } } } } },
    },
  });
  const video = (contentId: string, innertubeCommand?: object) => ({
    lockupViewModel: {
      contentId,
      contentType: "LOCKUP_CONTENT_TYPE_VIDEO",
      metadata: { lockupMetadataViewModel: { menuButton: { buttonViewModel: { onTap: { innertubeCommand } } } } },
    },
  });
  const short = (videoId: string, innertubeCommand: object) => ({
    shortsLockupViewModel: {
      onTap: { innertubeCommand: { reelWatchEndpoint: { videoId } } },
      menuOnTap: { innertubeCommand },
    },
  });

  test("is YouTube's own, without Hide", () => {
    const page = [video("a", command(queue, download, hide)), video("b", command(queue))];
    const before = structuredClone(page);
    expect(menuFromPage(page, "a")).toEqual(command(queue, download));
    expect(menuFromPage(page, "b")).toEqual(command(queue));
    expect(page).toEqual(before);
  });

  test("is found for Shorts and on shelves", () => {
    const page = { richShelfRenderer: { contents: [short("s", command(queue, hide)), video("a", command(queue))] } };
    expect(menuFromPage(page, "s")).toEqual(command(queue));
    expect(menuFromPage(page, "a")).toEqual(command(queue));
  });

  test("is missing when the page has none", () => {
    const page = [video("a"), video("b", command(hide)), video("c", { somethingNew: {} })];
    for (const id of ["a", "b", "c", "d"]) expect(menuFromPage(page, id)).toBeNull();
    expect(menuFromPage(undefined, "a")).toBeNull();
  });
});

test("a channel's page has a moving picture for each video", () => {
  const card = (contentId: string, overlays: object[]) => ({
    lockupViewModel: { contentId, contentType: "LOCKUP_CONTENT_TYPE_VIDEO", contentImage: { thumbnailViewModel: { overlays } } },
  });
  const url = "https://i.ytimg.com/an_webp/a/mqdefault_6s.webp?du=3000";
  const moving = { animatedThumbnailOverlayViewModel: { thumbnail: { sources: [{ url }] } } };
  expect(hoverLooks([card("a", [{}, moving]), card("b", [{}])])).toEqual({ a: { moving: url }, b: {} });
});

test("a colour from YouTube becomes one for CSS", () => {
  expect(cssColour(0x2b45c95e)).toBe("#45c95e2b");
  expect(cssColour(0x000a0b0c)).toBe("#0a0b0c00");
  for (const wrong of [undefined, null, "4278190080", -1, 1.5, NaN, 2 ** 32]) expect(cssColour(wrong)).toBeNull();
});

test("unsubscribing on YouTube's own page says which channel it is for, and whether YouTube refused", () => {
  const id = "UCHnyfMqiRRG1u-2MsSQLbXA";
  const action = (command: object) => ({ actionName: "yt-service-request", args: [{}, command] });
  expect(unsubscribesFrom(action({ unsubscribeEndpoint: { channelIds: [id, "no channel"] } }))).toEqual([id]);
  expect(unsubscribesFrom(action({ subscribeEndpoint: { channelIds: [id] } }))).toEqual([]);
  expect(unsubscribesFrom({ actionName: "yt-open-popup-action" })).toEqual([]);
  expect(isRefusal({ data: { errorMetadata: { status: 400 } } })).toBe(true);
  expect(isRefusal({ data: {} })).toBe(false);
});

import { describe, expect, test } from "vitest";
import { channelFromBrowse, channelsFromShort, channelsFromWatch, shortsFromPage, sidebarSubscriptions, subscriptionsFromPage, uploadsFromPage } from "../src/youtube-data";

const id = "UCBJycsmduvYEL83R_U4JriQ";
const picture = { thumbnails: [{ url: "https://yt3.ggpht.com/small" }, { url: "https://yt3.ggpht.com/large" }] };
const expected = { id, name: "Marques Brownlee", avatar: "https://yt3.ggpht.com/small" };

describe("finding the channel in YouTube's page data", () => {
  test("on a channel page", () => {
    const data = { metadata: { channelMetadataRenderer: { externalId: id, title: "Marques Brownlee", avatar: picture } } };
    expect(channelFromBrowse(data)).toEqual(expected);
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
    expect(subscriptionsFromPage(data)).toEqual({ rows: 2, more: false, channels: [expected] });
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

  test("leave out videos that aren't out yet, and pages in another language", () => {
    expect(uploads(card("v1", "3 waiting", "Scheduled for 1/2/27"), card("v2", "5,6 Millionen Aufrufe", "vor 4 Tagen"))).toEqual([]);
  });
});

import { describe, expect, test } from "vitest";
import { channelFromBrowse, channelsFromShort, channelsFromWatch, sidebarSubscriptions, subscriptionFromRow } from "../src/youtube-data";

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

  test("a row on the subscriptions page", () => {
    const row = { channelId: id, title: { simpleText: "Marques Brownlee" }, thumbnail: picture };
    expect(subscriptionFromRow(row)).toEqual(expected);
    expect(subscriptionFromRow({ channelId: "not a channel", title: { simpleText: "x" } })).toBeNull();
  });

  test("a protocol-relative picture address becomes https", () => {
    const row = { channelId: id, title: { simpleText: "A" }, thumbnail: { thumbnails: [{ url: "//yt3.ggpht.com/x" }] } };
    expect(subscriptionFromRow(row)?.avatar).toBe("https://yt3.ggpht.com/x");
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

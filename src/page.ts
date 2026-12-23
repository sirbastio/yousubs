import { addressOf } from "./addresses";
import { type Destination, answerQuestions } from "./bridge";
import { channelFromBrowse, channelsFromShort, channelsFromWatch, sidebarSubscriptions, subscriptionFromRow } from "./youtube-data";

type YouTubeElement = HTMLElement & { data?: unknown };

const find = (selector: string) => document.querySelector<YouTubeElement>(selector);

const openBrowsePage = () => find("ytd-page-manager > ytd-browse:not([hidden])");

function endpointFor(destination: Destination): object {
  switch (destination.kind) {
    case "group":
      return { browseEndpoint: { browseId: "FEsubscriptions" } };
    case "import":
      return { browseEndpoint: { browseId: "FEchannels" } };
    case "channel":
      return { browseEndpoint: { browseId: destination.id } };
    case "video":
      return { watchEndpoint: { videoId: destination.id } };
  }
}

const pageTypes: Record<Destination["kind"], string> = {
  group: "WEB_PAGE_TYPE_BROWSE",
  import: "WEB_PAGE_TYPE_BROWSE",
  channel: "WEB_PAGE_TYPE_CHANNEL",
  video: "WEB_PAGE_TYPE_WATCH",
};

answerQuestions({
  channels: () => {
    if (location.pathname === "/watch") {
      return channelsFromWatch(find("ytd-page-manager > ytd-watch-flexy:not([hidden])")?.data);
    }
    if (location.pathname.startsWith("/shorts/")) {
      return channelsFromShort(find("ytd-page-manager > ytd-shorts:not([hidden])")?.data);
    }
    const channel = channelFromBrowse(openBrowsePage()?.data);
    return channel ? [channel] : [];
  },
  subscriptions: () => {
    const page = location.pathname === "/feed/channels" ? openBrowsePage() : null;
    const rows = [...(page?.querySelectorAll<YouTubeElement>("ytd-channel-renderer") ?? [])];
    const { ytcfg } = window as { ytcfg?: { get(key: string): unknown } };
    const account = ytcfg?.get("DATASYNC_ID");
    return {
      signedIn: ytcfg?.get("LOGGED_IN") === true,
      account: typeof account === "string" && account ? account : null,
      rows: rows.length,
      channels: rows.map((row) => subscriptionFromRow(row.data)).filter((channel) => channel !== null),
      more: Boolean(page?.querySelector("ytd-continuation-item-renderer")),
      sidebar: sidebarSubscriptions(find("ytd-guide-renderer")?.data),
    };
  },
  go: (destination) => {
    const app = find("ytd-app");
    if (!app) return false;
    const endpoint = {
      commandMetadata: {
        webCommandMetadata: { url: addressOf(destination), webPageType: pageTypes[destination.kind], rootVe: 3854 },
      },
      ...endpointFor(destination),
    };
    app.dispatchEvent(new CustomEvent("yt-navigate", { bubbles: true, composed: true, detail: { endpoint } }));
    return true;
  },
});

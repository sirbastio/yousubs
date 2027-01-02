import { UNSUBSCRIBE, addressOf, droppedAddress } from "./addresses";
import { type Destination, UNSUBSCRIBED, answerQuestions } from "./bridge";
import {
  channelFromBrowse,
  channelsFromShort,
  channelsFromWatch,
  isRefusal,
  listedCards,
  menuFromPage,
  playbackFromPage,
  sidebarSubscriptions,
  unsubscribesFrom,
} from "./youtube-data";

// Parts of YouTube's own elements. It can change them at any time, so nothing is sure to be there.
interface YouTubeElement extends HTMLElement {
  data?: unknown;
}

interface YouTubeState {
  ui?: Record<string, unknown>;
}

interface YouTubeApp extends HTMLElement {
  polymerController?: YouTubeApp;
  getState?(): YouTubeState;
  handleCommandWithCommandHandler?(command: unknown, element: HTMLElement): void;
}

interface LoadingBar extends HTMLElement {
  start?(): void;
  finish?(): void;
}

interface Selectable {
  active?: boolean;
}

interface SidebarRow extends HTMLElement, Selectable {
  polymerController?: Selectable;
}

const find = (selector: string) => document.querySelector<YouTubeElement>(selector);

const openBrowsePage = () => find("ytd-page-manager > ytd-browse:not([hidden])");

function endpointFor(destination: Destination): object {
  switch (destination.kind) {
    case "group":
      return { browseEndpoint: { browseId: "FEsubscriptions" } };
    case "channel":
      return { browseEndpoint: { browseId: destination.id } };
    case "video":
      return { watchEndpoint: { videoId: destination.id } };
    case "short":
      return { reelWatchEndpoint: { videoId: destination.id } };
  }
}

const pageTypes: Record<Destination["kind"], string> = {
  group: "WEB_PAGE_TYPE_BROWSE",
  channel: "WEB_PAGE_TYPE_CHANNEL",
  video: "WEB_PAGE_TYPE_WATCH",
  short: "WEB_PAGE_TYPE_SHORTS",
};

// YouTube puts what an action returns in the event itself.
function act(app: HTMLElement, actionName: string, args: unknown[], optionalAction = true): unknown {
  const detail = { actionName, args, optionalAction, returnValue: [] as unknown[] };
  app.dispatchEvent(new CustomEvent("yt-action", { bubbles: true, composed: true, detail }));
  return detail.returnValue[0];
}

interface Reply {
  data?: unknown;
}

interface Sent {
  ajaxPromise?: PromiseLike<Reply>;
}

const request = (app: HTMLElement, command: object): Sent | undefined =>
  act(app, "yt-service-request", [app, command], false) as Sent | undefined;

document.addEventListener("yt-action", ({ detail }: CustomEventInit<{ returnValue?: unknown[] }>) => {
  const channelIds = unsubscribesFrom(detail);
  if (channelIds.length === 0) return;
  const sent = detail?.returnValue?.[0] as Sent | undefined;
  const tell = (answer: Reply) => {
    if (isRefusal(answer)) return;
    document.dispatchEvent(new CustomEvent(UNSUBSCRIBED, { detail: JSON.stringify(channelIds) }));
  };
  sent?.ajaxPromise?.then(tell, () => {});
});

const controllerOf = (app: YouTubeApp): YouTubeApp => app.polymerController ?? app;

function previewsAreOff(app: YouTubeApp): boolean {
  return controllerOf(app).getState?.().ui?.inlinePreviewIsEnabled === false;
}

// As YouTube's own cards ask for it.
const videoPreview = { showPlayerControls: true, thumbnailSize: "large" };
const shortPreview = {
  showPlayerControls: false,
  videoPreviewDurationMs: 5000,
  forceCaptionsOff: true,
  forceMutedVolume: true,
  roundedCornersSize: 2,
  centerCrop: true,
};

let opened = location.href;
// Another link can be opened in the same tab before YouTube has loaded.
window.addEventListener("popstate", () => (opened = location.href));
document.addEventListener(
  "yt-navigate-finish",
  () => {
    const address = droppedAddress(opened, location.href);
    if (address) history.replaceState(history.state, "", address);
  },
  { once: true, capture: true },
);

// YouTube's own red bar along the top of the window.
const loadingBar = () => document.querySelector<LoadingBar>("yt-page-navigation-progress");
let loading = false;
// YouTube ends its bar when its own page is ready, which can be before the videos in a group are.
document.addEventListener("yt-navigate-finish", () => setTimeout(() => loading && loadingBar()?.start?.()));

const UNSUBSCRIBE_PARAMS = "CgIIARgAKAE%3D";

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
  visitor: () => {
    const { ytcfg } = window as { ytcfg?: { get(key: string): unknown } };
    const account = ytcfg?.get("LOGGED_IN") === true && ytcfg.get("DATASYNC_ID");
    return {
      account: typeof account === "string" && account ? account : null,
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
  selectSubscriptions: (selected) => {
    if (location.pathname !== "/feed/subscriptions") return null;
    const link = find('ytd-guide-renderer a[href="/feed/subscriptions"]');
    const row = link?.closest<SidebarRow>("ytd-guide-entry-renderer");
    const state = row?.polymerController ?? row;
    if (state && state.active !== selected) state.active = selected;
    return null;
  },
  unsubscribe: (channelId) => {
    const app = find("ytd-app");
    if (!app) return false;
    const command = {
      commandMetadata: { webCommandMetadata: { sendPost: true, apiUrl: `/${UNSUBSCRIBE}` } },
      unsubscribeEndpoint: { channelIds: [channelId], params: UNSUBSCRIBE_PARAMS },
    };
    request(app, command);
    return true;
  },
  browse: ({ token, reply }) => {
    const app = find("ytd-app");
    const sent = app && request(app, {
      commandMetadata: { webCommandMetadata: { sendPost: true, apiUrl: "/youtubei/v1/browse" } },
      continuationCommand: { token, request: "CONTINUATION_REQUEST_TYPE_BROWSE" },
    });
    if (!sent?.ajaxPromise) return false;
    const answer = (data: unknown) =>
      document.dispatchEvent(new CustomEvent(reply, { detail: JSON.stringify(data ?? null) }));
    sent.ajaxPromise.then(({ data }) => answer(data), () => answer(null));
    return true;
  },
  loading: (isLoading) => {
    loading = isLoading;
    if (isLoading) loadingBar()?.start?.();
    else loadingBar()?.finish?.();
    return null;
  },
  listed: () => listedCards(openBrowsePage()?.data),
  play: ({ id, isShort }) => {
    const app = find("ytd-app");
    const place = find("#yousubs-view > [slot=preview]");
    if (app && previewsAreOff(app)) return "off";
    // YouTube counts any other command as watching the video: it would show ads and add it to the history.
    const playback = playbackFromPage(openBrowsePage()?.data, id, isShort);
    if (!app || !place || !playback) return "unknown";
    const { title, inline, open } = playback;
    act(app, "yt-open-video-preview-action", [
      {
        mediaRenderer: place.parentElement,
        thumbnail: place,
        videoPreviewData: {
          thumbnailOverlays: [],
          topRightControlButtons: [],
          isAd: false,
          accessibilityText: title,
          inlinePlaybackEndpoint: inline,
          navigationEndpoint: open,
        },
        isAutoplay: false,
        ...(isShort ? shortPreview : videoPreview),
      },
    ]);
    return "playing";
  },
  stop: () => {
    const app = find("ytd-app");
    if (app) act(app, "yt-terminate-video-preview-action", []);
    return null;
  },
  menu: ({ id, menu = menuFromPage(openBrowsePage()?.data, id) }) => {
    const app = find("ytd-app");
    const controller = app && controllerOf(app);
    // YouTube puts its menu next to this button. The page with every group can show a video twice.
    const same = `[data-menu-of="${CSS.escape(id)}"]`;
    const root = find("#yousubs-view")?.shadowRoot;
    const button = root?.querySelector<HTMLElement>(`${same}:focus`) ?? root?.querySelector<HTMLElement>(same);
    if (!menu || !button || !controller?.handleCommandWithCommandHandler) return false;
    controller.handleCommandWithCommandHandler(menu, button);
    // YouTube can't find the way back into the shadow root for the keyboard. Someone who clicked elsewhere has moved on.
    const goBack = ({ target }: Event) => {
      if (target instanceof Element && target.contains(document.activeElement)) button.focus({ preventScroll: true });
    };
    document.addEventListener("iron-overlay-closed", goBack, { once: true });
    return true;
  },
});

import { type VNode, render } from "preact";
import { GROUPS, sharedAt, viewAt } from "./addresses";
import { type OpenGroupMessage, askYouTube } from "./bridge";
import { UNGROUPED } from "./library";
import { refreshOnOpening, refreshOnSubscribing, refreshWhileBrowsing } from "./refresh";
import { currentLibrary, markSeen, onChange, start } from "./state";
import { AddToGroupButton } from "./ui/group-picker";
import { GroupView } from "./ui/group-view";
import { GroupsPage } from "./ui/groups-page";
import { Message } from "./ui/message";
import { openDestination } from "./ui/link";
import { SharedGroupView } from "./ui/shared-group-view";
import { Sidebar } from "./ui/sidebar";
import { Updated, wasUpdated } from "./ui/updated";
import styles from "./ui/styles.css";
import { readYouTubeStyles, youTubeStyles } from "./youtube-styles";

const SHORTS_BAR = "ytd-page-manager > ytd-shorts:not([hidden]) yt-reel-channel-bar-view-model";
const BUTTON_PLACES = [
  'ytd-page-manager > ytd-browse[page-subtype="channels"]:not([hidden]) yt-flexible-actions-view-model',
  "ytd-page-manager > ytd-watch-flexy:not([hidden]) ytd-watch-metadata #owner",
  SHORTS_BAR,
];
const SUBSCRIPTIONS =
  'ytd-guide-renderer ytd-guide-collapsible-section-entry-renderer:has(> #header a[href="/feed/subscriptions"])';
const SETTLE_TIME = 100;
const LOOK_AGAIN_AFTER = 1000;

function createHost(id: string) {
  const element = document.createElement("div");
  element.id = id;
  const root = element.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  root.adoptedStyleSheets = [youTubeStyles, sheet];
  for (const type of ["keydown", "keypress", "keyup"]) {
    element.addEventListener(type, (event) => event.stopPropagation());
  }
  let shown = "";
  // YouTube changes its page many times a second. What is shown redraws itself when something is saved.
  const show = (content: VNode | null) => {
    const next = JSON.stringify([content?.key, content?.props]);
    if (next !== shown) render(content, root);
    shown = next;
  };
  return { element, show };
}

const button = createHost("yousubs-button");
const sidebar = createHost("yousubs-sidebar");
const view = createHost("yousubs-view");
const overlay = createHost("yousubs-overlay");

let lookingAgain = 0;
function placeButton(): void {
  window.clearTimeout(lookingAgain);
  const place = document.querySelector(BUTTON_PLACES.join());
  const channels = (place && askYouTube("channels", null)) ?? [];
  if (place && channels.length === 0) lookingAgain = window.setTimeout(refreshSoon, LOOK_AGAIN_AFTER);
  if (!place || channels.length === 0) return button.element.remove();
  if (button.element.parentElement !== place) place.append(button.element);
  const key = channels.map(({ id }) => id).join();
  button.show(<AddToGroupButton key={key} channels={channels} look={place.matches(SHORTS_BAR) ? "on-video" : "page"} />);
}

function placeSidebar(openView: string | null): void {
  const subscriptions = document.querySelector(SUBSCRIPTIONS);
  const firstSection = document.querySelector("ytd-guide-renderer #sections > :first-child");
  if (subscriptions) {
    if (subscriptions.lastElementChild !== sidebar.element) subscriptions.append(sidebar.element);
  } else if (firstSection && firstSection.nextSibling !== sidebar.element) {
    firstSection.after(sidebar.element);
  }
  sidebar.element.toggleAttribute("apart", !subscriptions);
  sidebar.show(<Sidebar openView={openView} />);
}

function titleOf(openView: string | null): string {
  if (openView === null) return "Shared group";
  if (openView === GROUPS) return "Groups";
  if (openView === UNGROUPED) return "Ungrouped";
  return currentLibrary().groups.find(({ id }) => id === openView)?.name ?? "Group";
}

function placeView(openView: string | null, shared: string | null): void {
  const pages = document.querySelector("ytd-page-manager");
  const opened = (openView ?? shared) !== null && pages !== null;
  document.documentElement.toggleAttribute("yousubs-view", opened);
  if (!opened) {
    view.show(null);
    return view.element.remove();
  }
  if (view.element.parentElement !== pages) pages.append(view.element);
  if (wasUpdated()) view.show(<Updated key="updated" />);
  else if (openView === GROUPS) view.show(<GroupsPage key={GROUPS} />);
  else if (openView !== null) view.show(<GroupView key={openView} view={openView} />);
  else if (shared !== null) view.show(<SharedGroupView key={shared} code={shared} />);
  const title = `${titleOf(openView)} - YouSubs`;
  if (document.title !== title) document.title = title;
}

function selectSubscriptions(): void {
  askYouTube("selectSubscriptions", viewAt(location.href) === null && sharedAt(location.href) === null);
}

function refresh(): void {
  readYouTubeStyles();
  const openView = viewAt(location.href);
  const shared = sharedAt(location.href);
  placeButton();
  placeSidebar(openView);
  placeView(openView, shared);
  selectSubscriptions();
  overlay.show(<Message />);
  if (openView) void markSeen(openView);
}

let waiting = 0;
function refreshSoon(): void {
  waiting ||= window.setTimeout(() => {
    waiting = 0;
    refresh();
  }, SETTLE_TIME);
}

async function run(): Promise<void> {
  await start();
  document.body.append(overlay.element);
  new MutationObserver(refreshSoon).observe(document.documentElement, { childList: true, subtree: true });
  // YouTube selects Subscriptions each time a group opens. Waiting for the refresh would let it show for a moment.
  new MutationObserver(selectSubscriptions).observe(document.documentElement, {
    attributeFilter: ["active"],
    subtree: true,
  });
  onChange(refreshSoon);
  document.addEventListener("yt-navigate-finish", () => {
    refreshSoon();
    void refreshWhileBrowsing();
  });
  chrome.runtime.onMessage.addListener((message: Partial<OpenGroupMessage> | undefined, _sender, answer) => {
    if (typeof message?.open !== "string") return;
    openDestination({ kind: "group", view: message.open });
    answer(true);
  });
  window.addEventListener("popstate", refreshSoon);
  document.addEventListener("visibilitychange", refreshSoon);
  refresh();
  refreshOnSubscribing();
  refreshOnOpening();
}

void run();

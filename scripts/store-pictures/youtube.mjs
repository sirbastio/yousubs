import { groups } from "./sample.mjs";

// Stands in for the pages YouTube only shows someone signed in, with the parts YouSubs looks for. Everything else, such
// as channel pages, video feeds and pictures, comes from YouTube.
const ACCOUNT = "sample-account";
const icon = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`;
const icons = {
  menu: icon("M3 6h18M3 12h18M3 18h18"),
  home: icon("M4 10.500 12 4l8 6.500V20h-5.500v-6h-5v6H4Z"),
  shorts: icon("M9 4h6a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM10.500 9.500v5l4-2.500Z"),
  subscriptions: icon("M6 4h12M4.500 7h15M4 10h16v10H4ZM10.500 12.500v5l4-2.500Z"),
  search: icon("M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM15.500 15.500 21 21"),
};

const card = ({ id, channel, percent }) => ({
  lockupViewModel: {
    contentId: id,
    contentType: "LOCKUP_CONTENT_TYPE_VIDEO",
    contentImage: { thumbnailViewModel: { overlays: percent ? [{ thumbnailBottomOverlayViewModel: {
      progressBar: { thumbnailOverlayProgressBarViewModel: { startPercent: percent } },
    } }] : [] } },
    metadata: { lockupMetadataViewModel: { image: { decoratedAvatarViewModel: { rendererContext: { commandContext: { onTap: {
      innertubeCommand: { browseEndpoint: { browseId: channel } },
    } } } } } } },
  },
});
const subscriptions = ({ channels, avatars, descriptions }) => ({
  contents: { twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: { content: { sectionListRenderer: { contents: [{ itemSectionRenderer: { contents: [
    { shelfRenderer: { content: { expandedShelfContentsRenderer: { items: channels.map(({ id, name }) => ({
      channelRenderer: { channelId: id, title: { simpleText: name }, thumbnail: { thumbnails: [{ url: avatars[id] }] }, descriptionSnippet: { runs: [{ text: descriptions[id] }] } },
    })) } } } },
  ] } }] } } } }] } },
});
const answerPage = (data) => `<html><script>var x = {"DATASYNC_ID":"${ACCOUNT}"}</script><script>var ytInitialData = ${JSON.stringify(data)};</script></html>`;

function page(videos, dark) {
  const row = (name, text, href) => `<a class="row" href="${href}">${icons[name]}<span>${text}</span></a>`;
  return `<!doctype html><html ${dark ? "dark" : ""}><meta charset="utf-8"><title>Page</title><style>
    * { box-sizing: border-box; } body { margin: 0; font: 14px/20px Roboto, sans-serif; background: var(--page); color: var(--text); -webkit-font-smoothing: antialiased; }
    html { --page: #fff; --text: #0f0f0f; --quiet: #606060; --line: #ccc; --chip: #f2f2f2; } html[dark] { --page: #0f0f0f; --text: #f1f1f1; --quiet: #aaa; --line: #303030; --chip: #272727; color-scheme: dark; }
    ytd-app, ytd-browse, ytd-page-manager, ytd-guide-renderer, ytd-guide-collapsible-section-entry-renderer { display: block; } [hidden] { display: none !important; }
    .top { position: fixed; inset: 0 0 auto; z-index: 5; height: 56px; display: flex; align-items: center; padding: 0 24px; background: var(--page); }
    .find { flex: 0 1 480px; margin: 0 auto; height: 40px; border: 1px solid var(--line); border-radius: 20px; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; color: var(--quiet); font-size: 16px; }
    ytd-guide-renderer { position: fixed; top: 56px; left: 0; width: 240px; padding: 12px; } #sections > * { display: block; } #sections > :first-child { padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid var(--line); }
    .row { display: flex; align-items: center; gap: 24px; height: 40px; padding: 0 12px; border-radius: 20px; color: inherit; text-decoration: none; }
    ytd-page-manager { display: flex; margin: 56px 0 0 240px; } ytd-browse { flex: 1; }
  </style><body><ytd-app><div class="top">${icons.menu}<div class="find">Search ${icons.search}</div></div>
  <ytd-guide-renderer><div id="sections"><div>${row("home", "Home", "/")}${row("shorts", "Shorts", "/shorts")}</div><div><ytd-guide-collapsible-section-entry-renderer><div id="header">${row("subscriptions", "Subscriptions", "/feed/subscriptions")}</div></ytd-guide-collapsible-section-entry-renderer></div></div></ytd-guide-renderer>
  <ytd-page-manager><ytd-browse page-subtype="subscriptions"></ytd-browse></ytd-page-manager></ytd-app>
  <script>window.ytcfg = { get: (key) => ({ LOGGED_IN: true, DATASYNC_ID: "${ACCOUNT}" })[key] }; document.querySelector("ytd-browse").data = ${JSON.stringify({ contents: videos.map(card) })};</script></body></html>`;
}

// `look` can change between pages: `dark`, the subscribed `channels`, their `avatars` and `descriptions`, and the newest `videos` with how much was watched.
export async function answerAsYouTube(context, look) {
  const html = (body) => ({ contentType: "text/html", body });
  await context.route("https://www.youtube.com/feed/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (route.request().resourceType() === "document") return route.fulfill(html(page(look.videos, look.dark)));
    if (pathname === "/feed/channels") return route.fulfill(html(answerPage(subscriptions(look))));
    const listed = pathname === "/feed/history" ? look.videos.filter(({ percent }) => percent) : look.videos;
    return route.fulfill(html(answerPage({ contents: listed.map(card) })));
  });
}

export const savedGroups = () => groups.map(({ id, name, icon }) => [id, name, icon]);
export { ACCOUNT };

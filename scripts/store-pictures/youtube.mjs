import { channels, groups, videos, avatar, thumbnail } from "./sample.mjs";

// A plain page with the parts of YouTube's that YouSubs looks for. It answers in YouTube's place, so nothing is loaded
// from the internet and no real creator's work is shown.
const ACCOUNT = "sample-account";
const icon = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="${d}"/></svg>`;
const icons = {
  menu: icon("M3 6h18M3 12h18M3 18h18"),
  home: icon("M4 10.500 12 4l8 6.500V20h-5.500v-6h-5v6H4Z"),
  shorts: icon("M9 4h6a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM10.500 9.500v5l4-2.500Z"),
  subscriptions: icon("M6 4h12M4.500 7h15M4 10h16v10H4ZM10.500 12.500v5l4-2.500Z"),
  search: icon("M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM15.500 15.500 21 21"),
};

const card = ({ id, channel, title, length, percent }) => ({
  lockupViewModel: {
    contentId: id,
    contentType: "LOCKUP_CONTENT_TYPE_VIDEO",
    contentImage: { thumbnailViewModel: { overlays: [{ thumbnailBottomOverlayViewModel: {
      badges: [{ thumbnailBadgeViewModel: { text: length } }],
      ...(percent ? { progressBar: { thumbnailOverlayProgressBarViewModel: { startPercent: percent } } } : {}),
    } }] } },
    metadata: { lockupMetadataViewModel: {
      title: { content: title },
      image: { decoratedAvatarViewModel: { rendererContext: { commandContext: { onTap: { innertubeCommand: { browseEndpoint: { browseId: channel } } } } } } },
    } },
  },
});
const latest = { contents: videos.filter(({ isShort }) => !isShort).sort((a, b) => b.published - a.published).map(card) };
const subscriptions = {
  contents: { twoColumnBrowseResultsRenderer: { tabs: [{ tabRenderer: { content: { sectionListRenderer: { contents: [{ itemSectionRenderer: { contents: [
    { shelfRenderer: { content: { expandedShelfContentsRenderer: { items: channels.map(({ id, name, avatar }) => ({
      channelRenderer: { channelId: id, title: { simpleText: name }, thumbnail: { thumbnails: [{ url: avatar }] } },
    })) } } } },
  ] } }] } } } }] } },
};
const answerPage = (data) => `<html><script>var x = {"DATASYNC_ID":"${ACCOUNT}"}</script><script>var ytInitialData = ${JSON.stringify(data)};</script></html>`;

function feed(query) {
  const list = query.get("channel_id") ?? query.get("playlist_id") ?? "";
  const withShorts = query.has("channel_id");
  const own = videos.filter(({ channel, isShort }) => channel.slice(2) === list.slice(-22) && (withShorts || !isShort));
  const entries = own.map(({ id, title, published, views, isShort }) => `<entry><yt:videoId>${id}</yt:videoId><title>${title.replaceAll("&", "&amp;")}</title><link rel="alternate" href="https://www.youtube.com/${isShort ? "shorts/" : "watch?v="}${id}"/><published>${new Date(published).toISOString()}</published><media:group><media:community><media:statistics views="${views}"/></media:community></media:group></entry>`);
  return `<?xml version="1.0"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">${entries.join("")}</feed>`;
}

function page(url, dark) {
  const channel = url.pathname.startsWith("/channel/") ? channels.find(({ id }) => url.pathname.endsWith(id)) : null;
  const n = channels.indexOf(channel);
  const data = channel ? { metadata: { channelMetadataRenderer: { externalId: channel.id, title: channel.name, avatar: { thumbnails: [{ url: channel.avatar }] } } } } : latest;
  const row = (name, text, href) => `<a class="row" href="${href}">${icons[name]}<span>${text}</span></a>`;
  const about = channel
    ? `<div class="banner"></div><div class="channel"><img src="${channel.avatar}" alt=""><div><h1>${channel.name}</h1><p>@${channel.name.toLowerCase().replace(/\W+/g, "")} · 212K subscribers · 148 videos</p><p>Weeknight dinners, weekend projects and the odd disaster.</p><yt-flexible-actions-view-model><button class="subscribed">Subscribed</button></yt-flexible-actions-view-model></div></div><div class="tabs"><b>Home</b><span>Videos</span><span>Shorts</span><span>Playlists</span></div><div class="shelf">${["v-bread", "v-cake", "v-pancakes"].map((id) => `<div><img src="https://i.ytimg.com/vi/${id}/hq720.jpg" alt=""><b>${videos.find((item) => item.id === id).title}</b></div>`).join("")}</div>`
    : "";
  return `<!doctype html><html ${dark ? "dark" : ""}><meta charset="utf-8"><title>Page</title><style>
    * { box-sizing: border-box; } body { margin: 0; font: 14px/20px Roboto, sans-serif; background: var(--page); color: var(--text); -webkit-font-smoothing: antialiased; }
    html { --page: #fff; --text: #0f0f0f; --quiet: #606060; --line: #ccc; --chip: #f2f2f2; } html[dark] { --page: #0f0f0f; --text: #f1f1f1; --quiet: #aaa; --line: #303030; --chip: #272727; color-scheme: dark; }
    ytd-app, ytd-browse, ytd-page-manager, ytd-guide-renderer, ytd-guide-collapsible-section-entry-renderer { display: block; } [hidden] { display: none !important; }
    .top { position: fixed; inset: 0 0 auto; z-index: 5; height: 56px; display: flex; align-items: center; padding: 0 24px; background: var(--page); }
    .find { flex: 0 1 480px; margin: 0 auto; height: 40px; border: 1px solid var(--line); border-radius: 20px; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; color: var(--quiet); font-size: 16px; }
    ytd-guide-renderer { position: fixed; top: 56px; left: 0; width: 240px; padding: 12px; } #sections > * { display: block; } #sections > :first-child { padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid var(--line); }
    .row { display: flex; align-items: center; gap: 24px; height: 40px; padding: 0 12px; border-radius: 20px; color: inherit; text-decoration: none; }
    ytd-page-manager { display: flex; margin: 56px 0 0 240px; } ytd-browse { flex: 1; }
    .banner { height: 120px; margin: 8px 24px 0; border-radius: 12px; background: linear-gradient(100deg, #264653, #2a9d8f 60%, #e9c46a); }
    .channel { display: flex; gap: 20px; padding: 20px 24px 0; } .channel img { width: 132px; height: 132px; border-radius: 50%; } .channel h1 { margin: 0 0 4px; font-size: 30px; line-height: 36px; font-weight: 700; white-space: nowrap; } .channel p { margin: 0 0 6px; color: var(--quiet); }
    yt-flexible-actions-view-model { display: flex; margin-top: 10px; } .subscribed { height: 40px; padding: 0 16px; border: 0; border-radius: 20px; background: var(--chip); color: inherit; font: 500 14px Roboto; }
    .tabs { display: flex; gap: 28px; margin: 18px 24px 0; padding-bottom: 12px; border-bottom: 1px solid var(--line); font-size: 16px; font-weight: 500; color: var(--quiet); } .tabs b { color: var(--text); font-weight: 500; }
    .shelf { display: grid; grid-template-columns: repeat(3, 240px); gap: 16px; padding: 20px 24px; } .shelf img { width: 100%; border-radius: 12px; } .shelf b { display: block; margin-top: 8px; font-size: 16px; line-height: 22px; font-weight: 500; }
  </style><body><ytd-app><div class="top">${icons.menu}<div class="find">Search ${icons.search}</div></div>
  <ytd-guide-renderer><div id="sections"><div>${row("home", "Home", "/")}${row("shorts", "Shorts", "/shorts")}</div><div><ytd-guide-collapsible-section-entry-renderer><div id="header">${row("subscriptions", "Subscriptions", "/feed/subscriptions")}</div></ytd-guide-collapsible-section-entry-renderer></div></div></ytd-guide-renderer>
  <ytd-page-manager><ytd-browse page-subtype="${channel ? "channels" : "subscriptions"}">${about}</ytd-browse></ytd-page-manager></ytd-app>
  <script>window.ytcfg = { get: (key) => ({ LOGGED_IN: true, DATASYNC_ID: "${ACCOUNT}" })[key] }; document.querySelector("ytd-browse").data = ${JSON.stringify(data)};</script></body></html>`;
}

export async function answerAsYouTube(context, look) {
  const svg = (body) => ({ contentType: "image/svg+xml", body });
  await context.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.protocol === "chrome-extension:" || url.protocol === "data:") return route.continue();
    if (url.hostname === "i.ytimg.com") return route.fulfill(svg(thumbnail(url.pathname.split("/")[2], url.pathname.includes("oar2"))));
    if (url.hostname === "yt3.ggpht.com") return route.fulfill(svg(avatar(Number(url.pathname.split("/")[2]))));
    if (url.hostname !== "www.youtube.com") return route.abort();
    if (request.resourceType() === "document") return route.fulfill({ contentType: "text/html", body: page(url, look.dark) });
    if (url.pathname === "/feeds/videos.xml") return route.fulfill({ contentType: "text/xml", body: feed(url.searchParams) });
    if (url.pathname === "/feed/channels") return route.fulfill({ contentType: "text/html", body: answerPage(subscriptions) });
    if (url.pathname === "/feed/subscriptions") return route.fulfill({ contentType: "text/html", body: answerPage(latest) });
    if (url.pathname === "/feed/history") return route.fulfill({ contentType: "text/html", body: answerPage({ contents: [] }) });
    return route.fulfill({ status: 404, body: "" });
  });
}

export const savedGroups = () => groups.map(({ id, name, icon }) => [id, name, icon]);
export { ACCOUNT };

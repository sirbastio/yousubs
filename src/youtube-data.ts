import type { Video, VideoLength } from "./feed";
import type { ListedVideo } from "./latest";
import type { ChannelRef } from "./library";
import { DAY, HOUR, MINUTE, SECOND } from "./time";

export interface PageChannel extends ChannelRef {
  avatar: string | null;
  description?: string;
  tags?: string;
}

export const CHANNEL_ID = /^UC[\w-]{22}$/;

function at(value: unknown, ...path: (string | number)[]): unknown {
  let current = value;
  for (const key of path) {
    if (typeof current !== "object" || current === null) return undefined;
    current = (current as Record<string | number, unknown>)[key];
  }
  return current;
}

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

// Every button on YouTube's pages asks for this in the same way.
export const unsubscribesFrom = (action: unknown): string[] =>
  list(at(action, "args", 1, "unsubscribeEndpoint", "channelIds")).filter(
    (id): id is string => typeof id === "string" && CHANNEL_ID.test(id),
  );

// YouTube's code hands over some refusals as if they were answers.
export const isRefusal = (answer: unknown): boolean => at(answer, "data", "errorMetadata") !== undefined;

const textOf = (value: unknown): string =>
  String(at(value, "simpleText") ?? list(at(value, "runs")).map((run) => at(run, "text") ?? "").join(""));

function pageChannel(id: unknown, name: unknown, picture: unknown): PageChannel | null {
  if (typeof id !== "string" || !CHANNEL_ID.test(id) || typeof name !== "string" || !name) return null;
  const url = at(picture, "thumbnails", 0, "url") ?? at(picture, "sources", 0, "url");
  return { id, name, avatar: typeof url === "string" ? url.replace(/^\/\//, "https://") : null };
}

// What YouTube fills in for channels that chose no tags.
const DEFAULT_TAGS = /^video, sharing, camera phone/;

export function channelFromBrowse(data: unknown): PageChannel | null {
  const channel = at(data, "metadata", "channelMetadataRenderer");
  const found = pageChannel(at(channel, "externalId"), at(channel, "title"), at(channel, "avatar"));
  const description = at(channel, "description");
  const tags = at(channel, "keywords");
  return (
    found && {
      ...found,
      ...(typeof description === "string" && description && { description }),
      ...(typeof tags === "string" && tags && !DEFAULT_TAGS.test(tags) && { tags }),
    }
  );
}

function collaborators(command: unknown): PageChannel[] {
  const dialog = at(command, "showDialogCommand", "panelLoadingStrategy", "inlineContent", "dialogViewModel");
  return list(at(dialog, "customContent", "listViewModel", "listItems"))
    .map((item) => at(item, "listItemViewModel"))
    .map((item) =>
      pageChannel(
        at(item, "title", "commandRuns", 0, "onTap", "innertubeCommand", "browseEndpoint", "browseId"),
        at(item, "title", "content"),
        at(item, "leadingAccessory", "avatarViewModel", "image"),
      ),
    )
    .filter((channel) => channel !== null);
}

export function channelsFromWatch(data: unknown): PageChannel[] {
  const sections = list(at(data, "contents", "twoColumnWatchNextResults", "results", "results", "contents"));
  const owner = sections
    .map((section) => at(section, "videoSecondaryInfoRenderer", "owner", "videoOwnerRenderer"))
    .find((found) => found !== undefined);
  const only = pageChannel(
    at(owner, "navigationEndpoint", "browseEndpoint", "browseId"),
    at(owner, "title", "runs", 0, "text"),
    at(owner, "thumbnail"),
  );
  return only ? [only] : collaborators(at(owner, "navigationEndpoint"));
}

function nameInDescription(data: unknown, channelId: unknown): unknown {
  const header = list(at(data, "engagementPanels"))
    .map((panel) => at(panel, "engagementPanelSectionListRenderer", "content", "structuredDescriptionContentRenderer"))
    .flatMap((description) => list(at(description, "items")))
    .map((item) => at(item, "videoDescriptionHeaderRenderer"))
    .find((found) => at(found, "channelNavigationEndpoint", "browseEndpoint", "browseId") === channelId);
  return at(header, "channel", "simpleText");
}

export function channelsFromShort(data: unknown): PageChannel[] {
  const overlay = at(data, "overlay", "reelPlayerOverlayRenderer", "playerOverlay", "reelPlayerOverlayViewModel");
  const bar = list(at(overlay, "metapanel", "reelMetapanelViewModel", "metadataItems"))
    .map((item) => at(item, "reelChannelBarViewModel"))
    .find((found) => found !== undefined);
  const command = at(bar, "channelName", "commandRuns", 0, "onTap", "innertubeCommand");
  const id = at(command, "browseEndpoint", "browseId");
  const picture = at(bar, "decoratedAvatarViewModel", "decoratedAvatarViewModel", "avatar", "avatarViewModel", "image");
  const only = pageChannel(id, id && (nameInDescription(data, id) ?? at(bar, "channelName", "content")), picture);
  return only ? [only] : collaborators(command);
}

function listedChannel(row: unknown): PageChannel | null {
  const channel = pageChannel(at(row, "channelId"), at(row, "title", "simpleText"), at(row, "thumbnail"));
  const description = textOf(at(row, "descriptionSnippet"));
  return channel && description ? { ...channel, description } : channel;
}

export interface SubscriptionRows {
  rows: number;
  // What YouTube wants to be asked for the next part of the list.
  next: string | null;
  channels: PageChannel[];
}

interface SubscriptionsPage extends SubscriptionRows {
  // YouTube promises more rows than these.
  more: boolean;
}

// One of the orders the page can be sorted in.
export interface SubscriptionOrder {
  token: string;
  chosen: boolean;
}

const tokenIn = (value: unknown): string | null => {
  const token = at(findAll(value, "continuationCommand")[0], "token");
  return typeof token === "string" ? token : null;
};

const readRows = (rows: unknown[]) => ({
  rows: rows.length,
  channels: rows.map(listedChannel).filter((channel) => channel !== null),
});

export const moreSubscriptions = (data: unknown): SubscriptionRows => ({
  ...readRows(findAll(data, "channelRenderer")),
  next: tokenIn(findAll(data, "continuationItemRenderer")),
});

// YouTube lists A-Z last.
export function subscriptionOrders(data: unknown): SubscriptionOrder[] {
  const tabs = list(at(data, "contents", "twoColumnBrowseResultsRenderer", "tabs"));
  const headers = tabs.map((tab) => at(tab, "tabRenderer", "content", "sectionListRenderer", "header"));
  return findAll(headers, "listItemViewModel").flatMap((order) => {
    const token = tokenIn(order);
    return token ? [{ token, chosen: at(order, "isSelected") === true }] : [];
  });
}

export function subscriptionsFromPage(data: unknown): SubscriptionsPage {
  const sections = list(at(data, "contents", "twoColumnBrowseResultsRenderer", "tabs"))
    .flatMap((tab) => list(at(tab, "tabRenderer", "content", "sectionListRenderer", "contents")));
  const items = sections
    .flatMap((section) => list(at(section, "itemSectionRenderer", "contents")))
    .flatMap((shelf) => list(at(shelf, "shelfRenderer", "content", "expandedShelfContentsRenderer", "items")));
  const rows = items.map((item) => at(item, "channelRenderer")).filter((row) => row !== undefined);
  const promises = [...sections, ...items].filter((entry) => at(entry, "continuationItemRenderer") !== undefined);
  return { ...readRows(rows), more: promises.length > 0, next: tokenIn(promises) };
}

// Everything YouTube calls `kind`, however deep it sits. Shelves such as Most relevant sit above the newest-first list
// and repeat some of its videos.
function findAll(value: unknown, kind: string, withShelves = false): unknown[] {
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) => {
    if (key === "richShelfRenderer" && !withShelves) return [];
    return key === kind ? [inner] : findAll(inner, kind, withShelves);
  });
}

const videoCards = (data: unknown, withShelves = false): unknown[] =>
  findAll(data, "lockupViewModel", withShelves).filter(
    (lockup) => at(lockup, "contentType") === "LOCKUP_CONTENT_TYPE_VIDEO",
  );

export function videosFromPage(data: unknown): ListedVideo[] {
  const link = ["innertubeCommand", "browseEndpoint", "browseId"];
  return videoCards(data)
    .map((lockup) => {
      const about = at(lockup, "metadata", "lockupMetadataViewModel");
      const avatar = at(about, "image", "decoratedAvatarViewModel", "rendererContext", "commandContext", "onTap");
      const rows = at(about, "metadata", "contentMetadataViewModel", "metadataRows");
      const name = at(rows, 0, "metadataParts", 0, "text", "commandRuns", 0, "onTap");
      const { isLive } = lengthOf(lockup);
      return { id: at(lockup, "contentId"), channel: at(avatar, ...link) ?? at(name, ...link), ...(isLive && { isLive }) };
    })
    .filter(
      (video): video is ListedVideo =>
        typeof video.id === "string" && typeof video.channel === "string" && CHANNEL_ID.test(video.channel),
    );
}

const LENGTHS: Record<string, number> = {
  second: SECOND,
  minute: MINUTE,
  hour: HOUR,
  day: DAY,
  week: 7 * DAY,
  month: 30 * DAY,
  year: 365 * DAY,
};
const AGE = /(\d+) (second|minute|hour|day|week|month|year)s? ago/;
const LENGTH = /^\d+(:\d\d)+$/;
const VIEWS = /^([\d.,]+) ?(thousand|million|billion)? views?$/;
const SIZES: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9 };

const shortId = (card: unknown): unknown => at(card, "onTap", "innertubeCommand", "reelWatchEndpoint", "videoId");

export const shortsFromPage = (data: unknown): string[] =>
  findAll(data, "shortsLockupViewModel")
    .map(shortId)
    .filter((id): id is string => typeof id === "string");

const overlays = (card: unknown): unknown[] => list(at(card, "contentImage", "thumbnailViewModel", "overlays"));

// A live or upcoming video has a word there instead, in the page's language.
function lengthOf(card: unknown): VideoLength {
  const badges = overlays(card)
    .flatMap((overlay) => list(at(overlay, "thumbnailBottomOverlayViewModel", "badges")))
    .map((badge) => at(badge, "thumbnailBadgeViewModel", "text"))
    .filter((text): text is string => typeof text === "string" && text !== "");
  const length = badges.find((text) => LENGTH.test(text));
  if (length) return { length };
  return badges.length > 0 ? { isLive: true } : {};
}

// The playlist of a channel's uploads, in English. It says how long ago each one came out, not when, and doesn't say
// which are Shorts. Live and upcoming videos have no date yet.
export function uploadsFromPage(data: unknown, shorts: string[], channel: ChannelRef, now: number): Video[] {
  return videoCards(data).flatMap((card) => {
    const about = at(card, "metadata", "lockupMetadataViewModel");
    const facts = list(at(about, "metadata", "contentMetadataViewModel", "metadataRows"))
      .flatMap((row) => list(at(row, "metadataParts")))
      .map((part) => String(at(part, "accessibilityLabel") ?? ""));
    const age = facts.map((fact) => AGE.exec(fact)).find((found) => found);
    const views = facts.map((fact) => VIEWS.exec(fact)).find((found) => found);
    const id = at(card, "contentId");
    const title = at(about, "title", "content");
    const shown = lengthOf(card);
    if ((!age && !shown.isLive) || typeof id !== "string" || typeof title !== "string") return [];
    return [
      {
        id,
        title,
        published: age ? now - Number(age[1]) * LENGTHS[age[2]!]! : now,
        views: views ? Math.round(Number(views[1]!.replaceAll(",", "")) * (SIZES[views[2] ?? ""] ?? 1)) : 0,
        isShort: shorts.includes(id),
        ...shown,
        channel,
      },
    ];
  });
}

export const WATCHED_FROM = 70;

function percentWatched(card: unknown): number {
  const bar = overlays(card)
    .map((overlay) => at(overlay, "thumbnailBottomOverlayViewModel", "progressBar"))
    .find((found) => found !== undefined);
  return Number(at(bar, "thumbnailOverlayProgressBarViewModel", "startPercent") ?? 0);
}

export interface CardColours {
  glow: string;
  text: string;
  quiet: string;
}

interface Coloured {
  colours?: CardColours;
}

// YouTube writes a colour as one number, with how solid it is first. CSS has that last.
export function cssColour(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 0xffffffff) return null;
  const argb = value.toString(16).padStart(8, "0");
  return `#${argb.slice(2)}${argb.slice(0, 2)}`;
}

function coloursOf(card: unknown): Coloured {
  const pair = (name: string): string | null => {
    const [light, dark] = ["light", "dark"].map((theme) => cssColour(at(card, "themedPalette", `${theme}ThemePalette`, name)));
    return light && dark ? `light-dark(${light}, ${dark})` : null;
  };
  const [glow, text, quiet] = [pair("additiveBackground"), pair("textPrimary"), pair("textSecondary")];
  return glow && text && quiet ? { colours: { glow, text, quiet } } : {};
}

export interface ListedCard extends VideoLength, Coloured {
  id: string;
  percent: number;
}

export const listedCards = (data: unknown): ListedCard[] =>
  videoCards(data, true).flatMap((card) => {
    const id = at(card, "contentId");
    return typeof id === "string" && id ? [{ id, percent: percentWatched(card), ...lengthOf(card), ...coloursOf(card) }] : [];
  });

export interface HoverLook extends Coloured {
  moving?: string;
}

// The moving picture and colours YouTube shows when the mouse is over a video on its channel's page.
export function hoverLooks(data: unknown): Record<string, HoverLook> {
  const looks = videoCards(data).map((card) => {
    const pictures = overlays(card).map((overlay) => at(overlay, "animatedThumbnailOverlayViewModel", "thumbnail"));
    const moving = pictures.map((found) => at(found, "sources", 0, "url")).find(Boolean);
    return [at(card, "contentId"), { ...(typeof moving === "string" && { moving }), ...coloursOf(card) }];
  });
  return Object.fromEntries(looks);
}

export interface Playback {
  title: unknown;
  inline: unknown;
  open: unknown;
}

export function playbackFromPage(data: unknown, id: string, isShort: boolean): Playback | null {
  if (isShort) {
    const short = findAll(data, "shortsLockupViewModel", true).find((card) => shortId(card) === id);
    const inline = at(short, "inlinePlayerData", "onVisible", "innertubeCommand");
    return inline ? { title: at(short, "accessibilityText"), inline, open: at(short, "onTap", "innertubeCommand") } : null;
  }
  const video = videoCards(data, true).find((card) => at(card, "contentId") === id);
  const player = at(video, "itemPlayback", "inlinePlayerData");
  const inline = at(player, "onVisible", "innertubeCommand");
  const title = at(video, "metadata", "lockupMetadataViewModel", "title", "content");
  return inline ? { title, inline, open: at(player, "onSelect", "innertubeCommand") } : null;
}

const SHEET = ["showSheetCommand", "panelLoadingStrategy", "inlineContent", "sheetViewModel", "content", "listViewModel"];
const ITEM_COMMAND = ["listItemViewModel", "rendererContext", "commandContext", "onTap", "innertubeCommand"];

// Hide only takes a card off YouTube's own page, so in a group it would seem to do nothing.
function withoutHide(command: unknown): unknown {
  const menu = structuredClone(command);
  const items = at(menu, ...SHEET, "listItems");
  if (!Array.isArray(items)) return null;
  const kept = items.filter((item) => at(item, ...ITEM_COMMAND, "feedbackEndpoint") === undefined);
  items.splice(0, items.length, ...kept);
  return kept.length > 0 ? menu : null;
}

// The commands with which YouTube's own cards open their menus.
export function menuFromPage(data: unknown, id: string): unknown {
  const video = videoCards(data, true).find((card) => at(card, "contentId") === id);
  const button = at(video, "metadata", "lockupMetadataViewModel", "menuButton", "buttonViewModel");
  const short = video ? undefined : findAll(data, "shortsLockupViewModel", true).find((card) => shortId(card) === id);
  return withoutHide(at(button, "onTap", "innertubeCommand") ?? at(short, "menuOnTap", "innertubeCommand"));
}

const linkedPage = (entry: unknown): unknown =>
  at(entry, "guideEntryRenderer", "navigationEndpoint", "browseEndpoint", "browseId");

export function sidebarSubscriptions(guide: unknown): string[] {
  const sections = list(at(guide, "items"))
    .flatMap((item) => list(at(item, "guideSectionRenderer", "items")))
    .map((item) => at(item, "guideCollapsibleSectionEntryRenderer"))
    .filter((section) => linkedPage(at(section, "headerEntry")) === "FEsubscriptions");
  return sections
    .flatMap((section) => list(at(section, "sectionItems")))
    .flatMap((item) => [item, ...list(at(item, "guideCollapsibleEntryRenderer", "expandableItems"))])
    .map(linkedPage)
    .filter((id): id is string => typeof id === "string" && CHANNEL_ID.test(id));
}

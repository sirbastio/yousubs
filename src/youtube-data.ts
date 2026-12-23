import type { Video } from "./feed";
import type { ListedVideo } from "./latest";
import type { ChannelRef } from "./library";

export interface PageChannel extends ChannelRef {
  avatar: string | null;
}

const CHANNEL_ID = /^UC[\w-]{22}$/;

function at(value: unknown, ...path: (string | number)[]): unknown {
  let current = value;
  for (const key of path) {
    if (typeof current !== "object" || current === null) return undefined;
    current = (current as Record<string | number, unknown>)[key];
  }
  return current;
}

const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function pageChannel(id: unknown, name: unknown, picture: unknown): PageChannel | null {
  if (typeof id !== "string" || !CHANNEL_ID.test(id) || typeof name !== "string" || !name) return null;
  const url = at(picture, "thumbnails", 0, "url") ?? at(picture, "sources", 0, "url");
  return { id, name, avatar: typeof url === "string" ? url.replace(/^\/\//, "https://") : null };
}

export function channelFromBrowse(data: unknown): PageChannel | null {
  const channel = at(data, "metadata", "channelMetadataRenderer");
  return pageChannel(at(channel, "externalId"), at(channel, "title"), at(channel, "avatar"));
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

export function subscriptionsFromPage(data: unknown): { rows: number; more: boolean; channels: PageChannel[] } {
  const sections = list(at(data, "contents", "twoColumnBrowseResultsRenderer", "tabs"))
    .flatMap((tab) => list(at(tab, "tabRenderer", "content", "sectionListRenderer", "contents")));
  const items = sections
    .flatMap((section) => list(at(section, "itemSectionRenderer", "contents")))
    .flatMap((shelf) => list(at(shelf, "shelfRenderer", "content", "expandedShelfContentsRenderer", "items")));
  const rows = items.map((item) => at(item, "channelRenderer")).filter((row) => row !== undefined);
  return {
    rows: rows.length,
    more: [...sections, ...items].some((entry) => at(entry, "continuationItemRenderer") !== undefined),
    channels: rows
      .map((row) => pageChannel(at(row, "channelId"), at(row, "title", "simpleText"), at(row, "thumbnail")))
      .filter((channel) => channel !== null),
  };
}

// Shelves such as Most relevant sit above the newest-first list and repeat some of its videos.
function lockups(value: unknown, kind = "lockupViewModel"): unknown[] {
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) => {
    if (key === "richShelfRenderer") return [];
    return key === kind ? [inner] : lockups(inner, kind);
  });
}

const videoCards = (data: unknown): unknown[] =>
  lockups(data).filter((lockup) => at(lockup, "contentType") === "LOCKUP_CONTENT_TYPE_VIDEO");

export function videosFromPage(data: unknown): ListedVideo[] {
  const link = ["innertubeCommand", "browseEndpoint", "browseId"];
  return videoCards(data)
    .map((lockup) => {
      const about = at(lockup, "metadata", "lockupMetadataViewModel");
      const avatar = at(about, "image", "decoratedAvatarViewModel", "rendererContext", "commandContext", "onTap");
      const rows = at(about, "metadata", "contentMetadataViewModel", "metadataRows");
      const name = at(rows, 0, "metadataParts", 0, "text", "commandRuns", 0, "onTap");
      return { id: at(lockup, "contentId"), channel: at(avatar, ...link) ?? at(name, ...link) };
    })
    .filter(
      (video): video is ListedVideo =>
        typeof video.id === "string" && typeof video.channel === "string" && CHANNEL_ID.test(video.channel),
    );
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const LENGTHS: Record<string, number> = {
  second: 1000,
  minute: MINUTE,
  hour: 60 * MINUTE,
  day: DAY,
  week: 7 * DAY,
  month: 30 * DAY,
  year: 365 * DAY,
};
const AGE = /(\d+) (second|minute|hour|day|week|month|year)s? ago/;
const VIEWS = /^([\d.,]+) ?(thousand|million|billion)? views?$/;
const SIZES: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9 };

export const shortsFromPage = (data: unknown): string[] =>
  lockups(data, "shortsLockupViewModel")
    .map((card) => at(card, "onTap", "innertubeCommand", "reelWatchEndpoint", "videoId"))
    .filter((id): id is string => typeof id === "string");

// The playlist of a channel's uploads, in English. It says how long ago each one came out, not when, and doesn't say
// which are Shorts.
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
    if (!age || typeof id !== "string" || typeof title !== "string") return [];
    return [
      {
        id,
        title,
        published: now - Number(age[1]) * LENGTHS[age[2]!]!,
        views: views ? Math.round(Number(views[1]!.replaceAll(",", "")) * (SIZES[views[2] ?? ""] ?? 1)) : 0,
        isShort: shorts.includes(id),
        channel,
      },
    ];
  });
}

const WATCHED_FROM = 90;

function percentWatched(card: unknown): number {
  const bar = list(at(card, "contentImage", "thumbnailViewModel", "overlays"))
    .map((overlay) => at(overlay, "thumbnailBottomOverlayViewModel", "progressBar"))
    .find((found) => found !== undefined);
  return Number(at(bar, "thumbnailOverlayProgressBarViewModel", "startPercent") ?? 0);
}

export const watchedFromPage = (data: unknown): string[] =>
  videoCards(data)
    .filter((card) => percentWatched(card) >= WATCHED_FROM)
    .map((card) => at(card, "contentId"))
    .filter((id): id is string => typeof id === "string" && id !== "");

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

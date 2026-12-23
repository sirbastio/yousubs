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

function collaborators(owner: unknown): unknown[] {
  const dialog = at(owner, "navigationEndpoint", "showDialogCommand", "panelLoadingStrategy", "inlineContent");
  return list(at(dialog, "dialogViewModel", "customContent", "listViewModel", "listItems"));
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
  if (only) return [only];
  return collaborators(owner)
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

export const subscriptionFromRow = (row: unknown): PageChannel | null =>
  pageChannel(at(row, "channelId"), at(row, "title", "simpleText"), at(row, "thumbnail"));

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

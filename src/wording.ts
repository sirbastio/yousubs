import type { Video } from "./feed";
import type { NewVideos } from "./latest";
import { DAY, HOUR, MINUTE } from "./time";

const units: [string, number][] = [
  ["y", 365 * DAY],
  ["mo", 30 * DAY],
  ["w", 7 * DAY],
  ["d", DAY],
  ["h", HOUR],
  [" min", MINUTE],
];

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export function relativeTime(published: number, now: number): string {
  const age = now - published;
  const unit = units.find(([, length]) => age >= length);
  return unit ? `${Math.floor(age / unit[1])}${unit[0]} ago` : "just now";
}

// Unwatched videos are only missing when they are of a kind that is hidden.
export function nothingToShow(
  videos: Video[],
  unwatched: Video[],
  search = "",
  isLive: (video: Video) => boolean = () => false,
): string {
  if (videos.length === 0) return search ? `No videos match “${search}”.` : "No videos yet.";
  const everything = `You've watched everything${search ? ` that matches “${search}”` : ""}`;
  if (unwatched.length === 0) return search ? `${everything}.` : `${everything} here.`;
  const shorts = unwatched.some((video) => video.isShort);
  const live = unwatched.some((video) => !video.isShort && isLive(video));
  const kinds = [shorts && "Shorts", live && "live or upcoming videos"].filter(Boolean).join(" and ");
  const switches = [shorts && "Show Shorts", live && "Show live and upcoming"].filter(Boolean).join(" and ");
  const turnOn = `Turn on ${switches} in Options to see them.`;
  return videos.every((video) => video.isShort || isLive(video))
    ? `Only ${kinds} ${search ? `match “${search}”` : "lately"}. ${turnOn}`
    : `${everything} but the ${kinds}. ${turnOn}`;
}

export const noneLately = (search = ""): string =>
  `No videos from the last two weeks${search ? ` match “${search}”` : ""}.`;

// For a group's line of trending videos, which never has Shorts.
export function noTrending(videos: Video[], unwatched: Video[]): string {
  if (videos.length === 0) return noneLately();
  if (videos.every((video) => video.isShort)) return "Only Shorts lately.";
  return unwatched.every((video) => video.isShort)
    ? "You've watched everything here."
    : "Only live or upcoming videos left.";
}

export function spaceUsed(bytes: number, quota: number): { percent: number; text: string } {
  const percent = Math.min(100, Math.round((bytes / quota) * 100));
  return { percent, text: percent === 0 ? "Less than 1% full" : `${percent}% full` };
}

export const countOf = (number: number, thing: string): string => `${number} ${thing}${number === 1 ? "" : "s"}`;

export const nameOrCount = (channels: { name: string }[]): string =>
  channels.length === 1 ? channels[0]!.name : countOf(channels.length, "channel");

export const viewCount = (views: number): string => compact.format(views);

export const newCount = ({ count, atLeast }: NewVideos): string =>
  count > 99 ? "99+" : `${count}${atLeast ? "+" : ""}`;

export const WAS_UPDATED = "YouSubs was updated. Reload this page to keep using it.";

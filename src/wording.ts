import type { Video } from "./feed";
import type { NewVideos } from "./latest";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const units: [string, number][] = [
  ["y", 365 * DAY],
  ["mo", 30 * DAY],
  ["w", 7 * DAY],
  ["d", DAY],
  ["h", 60 * MINUTE],
  [" min", MINUTE],
];

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export function relativeTime(published: number, now: number): string {
  const age = now - published;
  const unit = units.find(([, length]) => age >= length);
  return unit ? `${Math.floor(age / unit[1])}${unit[0]} ago` : "just now";
}

export function nothingToShow(videos: Video[], unwatched: Video[], search = ""): string {
  if (videos.length === 0) return search ? `No videos match “${search}”.` : "No videos yet.";
  const everything = `You've watched everything${search ? ` that matches “${search}”` : ""}`;
  if (unwatched.length === 0) return search ? `${everything}.` : `${everything} here.`;
  return videos.every((video) => video.isShort)
    ? `Only Shorts ${search ? `match “${search}”` : "lately"}. Turn on Show Shorts in Options to see them.`
    : `${everything} but the Shorts. Turn on Show Shorts in Options to see them.`;
}

export function spaceUsed(bytes: number, quota: number): { percent: number; text: string } {
  const percent = Math.min(100, Math.round((bytes / quota) * 100));
  return { percent, text: percent === 0 ? "Less than 1% full" : `${percent}% full` };
}

export const nameOrCount = (channels: { name: string }[]): string =>
  channels.length === 1 ? channels[0]!.name : `${channels.length} channels`;

export const viewCount = (views: number): string => compact.format(views);

export const newCount = ({ count, atLeast }: NewVideos): string =>
  count > 99 ? "99+" : `${count}${atLeast ? "+" : ""}`;

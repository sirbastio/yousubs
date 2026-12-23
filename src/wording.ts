const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * DAY],
  ["month", 30 * DAY],
  ["week", 7 * DAY],
  ["day", DAY],
  ["hour", 60 * MINUTE],
  ["minute", MINUTE],
];

const ago = new Intl.RelativeTimeFormat("en", { numeric: "always" });
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export function relativeTime(published: number, now: number): string {
  const age = now - published;
  const unit = units.find(([, length]) => age >= length);
  return unit ? ago.format(-Math.floor(age / unit[1]), unit[0]) : "just now";
}

interface Refreshed {
  found: number;
  added: number;
  complete: boolean;
  more: boolean;
}

export function refreshed({ found, added, complete, more }: Refreshed): string {
  if (found === 0) return "YouTube didn't show any subscriptions.";
  const news = added === 0 ? "No new subscriptions." : `Added ${added} ${added === 1 ? "subscription" : "subscriptions"} to Ungrouped.`;
  if (complete) return news;
  return more
    ? `${news} YouTube only sent part of your list. If YouTube's All subscriptions page is sorted another way, choose Most relevant there, then refresh.`
    : `${news} YouTube may not have shown your whole list, so YouSubs didn't look for channels you've unsubscribed from.`;
}

export const viewCount = (views: number): string => `${compact.format(views)} ${views === 1 ? "view" : "views"}`;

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

export const viewCount = (views: number): string => `${compact.format(views)} ${views === 1 ? "view" : "views"}`;

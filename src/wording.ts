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

export const viewCount = (views: number): string => compact.format(views);

import { accountPage } from "./subscriptions";
import { watchedFromPage } from "./youtube-data";

export interface Watched {
  ids: string[];
  read: number;
  failed: boolean;
  off?: boolean;
}

const MOST_IDS = 2000;
const MINUTE = 60_000;
const AFTER_FAILING = 10 * MINUTE;

export const neverRead: Watched = { ids: [], read: 0, failed: false };

export function readHistory(html: string): { account: string; ids: string[] } | null {
  const page = accountPage(html);
  return page && { account: page.account, ids: watchedFromPage(page.data) };
}

export const withLatest = (known: string[], latest: string[]): string[] =>
  [...new Set([...latest, ...known])].slice(0, MOST_IDS);

export const waitToRead = ({ read, failed }: Watched, now: number): number =>
  Math.max(0, read + (failed ? AFTER_FAILING : MINUTE) - now);

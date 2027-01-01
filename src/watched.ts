import type { LastRead } from "./latest";
import { type SignedInPage, accountPage } from "./subscriptions";
import { MINUTE } from "./time";
import { WATCHED_FROM, listedCards } from "./youtube-data";

export interface Watched extends LastRead {
  ids: string[];
  // How much was watched of the videos that were started, in percent.
  partly?: Record<string, number>;
  off?: boolean;
}

const MOST_IDS = 2000;
const MOST_PARTLY = 500;
const AFTER_FAILING = 10 * MINUTE;

export const neverRead: Watched = { ids: [], read: 0, failed: false };

type Kept = Pick<Watched, "ids" | "partly">;

interface HistoryPage extends SignedInPage, Required<Kept> {}

export function readHistory(html: string): HistoryPage | null {
  const page = accountPage(html);
  if (!page) return null;
  const cards = listedCards(page.data);
  const partly = cards.filter(({ percent }) => percent > 0 && percent < WATCHED_FROM);
  return {
    account: page.account,
    ids: cards.filter(({ percent }) => percent >= WATCHED_FROM).map(({ id }) => id),
    partly: Object.fromEntries(partly.map(({ id, percent }) => [id, percent])),
  };
}

export function withLatest(known: Kept, latest: Kept): Required<Kept> {
  const ids = new Set([...latest.ids, ...known.ids].filter((id) => !(id in (latest.partly ?? {}))));
  const partly = Object.entries({ ...latest.partly, ...known.partly, ...latest.partly }).filter(([id]) => !ids.has(id));
  return { ids: [...ids].slice(0, MOST_IDS), partly: Object.fromEntries(partly.slice(0, MOST_PARTLY)) };
}

export const waitToRead = ({ read, failed }: LastRead, now: number): number =>
  Math.max(0, read + (failed ? AFTER_FAILING : MINUTE) - now);

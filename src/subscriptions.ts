import type { ListedVideo } from "./latest";
import {
  type PageChannel,
  type SubscriptionOrder,
  moreSubscriptions,
  subscriptionOrders,
  subscriptionsFromPage,
  videosFromPage,
} from "./youtube-data";

// A page YouTube made for the account that is signed in.
export interface SignedInPage {
  account: string;
}

interface AccountPage extends SignedInPage {
  data: unknown;
}

interface LatestVideosPage extends SignedInPage {
  videos: ListedVideo[];
}

export interface SubscriptionList extends SignedInPage {
  channels: PageChannel[];
  complete: boolean;
  // YouTube sent only part of the list, or may have.
  cutOff: boolean;
  next: string | null;
  orders: SubscriptionOrder[];
  // The order the page was asked to go back to. Only the next visit can tell whether it did.
  goBackTo?: number;
}

const YOUTUBE_PAGE_LIMIT = 200;
const MOST_PARTS = 100;
// YouTube ignores a change of order that comes within about a second of the one before.
const BEFORE_GOING_BACK = 2000;
const PAGE_DATA = /var ytInitialData = (\{.*?\});<\/script>/s;
const ACCOUNT = /"DATASYNC_ID":"([^"]+)"/;

export function pageData(html: string): unknown {
  try {
    return JSON.parse(PAGE_DATA.exec(html)?.[1] ?? "null");
  } catch {
    return null;
  }
}

export function accountPage(html: string): AccountPage | null {
  const account = ACCOUNT.exec(html)?.[1];
  const data = pageData(html);
  return account && data ? { account, data } : null;
}

export function readSubscriptions(html: string, sidebar: string[]): SubscriptionList | null {
  const page = accountPage(html);
  if (!page) return null;
  const { rows, more, next, channels } = subscriptionsFromPage(page.data);
  const cutOff = more || rows === YOUTUBE_PAGE_LIMIT;
  const listed = new Set(channels.map((channel) => channel.id));
  const complete = rows > 0 && rows === channels.length && !cutOff && sidebar.every((id) => listed.has(id));
  return { account: page.account, channels, complete, cutOff, next, orders: subscriptionOrders(page.data) };
}

interface Asking {
  ask: (token: string) => Promise<unknown>;
  // Set when an earlier visit ended before it could go back.
  goBackTo?: number;
  onSwitch: (from: number) => Promise<void>;
  // Comes before going back, so that nobody waits for that to see their channels.
  onRead: (list: SubscriptionList) => Promise<void>;
  pause?: number;
}

// Going back is only owed while the page is still sorted A-Z. In any other order it went back, or the user chose anew.
export const stillOwed = ({ orders }: SubscriptionList, goBackTo: number | undefined): number | undefined =>
  orders.at(-1)?.chosen ? goBackTo : undefined;

// Only the A-Z order goes on past YouTube's limit. YouTube remembers the order that was asked for last, so the one the
// user had is asked for again at the end.
export async function readRest(
  list: SubscriptionList,
  sidebar: string[],
  { ask, goBackTo, onSwitch, onRead, pause = BEFORE_GOING_BACK }: Asking,
): Promise<void> {
  const { orders } = list;
  const chosen = goBackTo ?? orders.findIndex((order) => order.chosen);
  const alphabetical = orders.length - 1;
  const switches = !list.next;
  if (switches && (chosen < 0 || chosen === alphabetical)) return onRead(list);
  if (switches) await onSwitch(chosen);

  const channels = new Map(list.channels.map((channel) => [channel.id, channel]));
  let next = list.next ?? orders[alphabetical]!.token;
  let finished = false;
  let readable = true;
  for (let part = 0; part < MOST_PARTS && !finished; part++) {
    const found = moreSubscriptions(await ask(next));
    if (found.rows === 0) break;
    readable &&= found.rows === found.channels.length;
    for (const channel of found.channels) channels.set(channel.id, channel);
    finished = found.next === null;
    next = found.next ?? next;
  }
  const before = switches || goBackTo !== undefined ? orders[chosen] : undefined;
  const waited = new Promise((resolve) => setTimeout(resolve, before ? pause : 0));
  const complete = finished && readable && sidebar.every((id) => channels.has(id));
  const whole = { ...list, channels: [...channels.values()], complete, cutOff: !finished, goBackTo: before && chosen };
  try {
    await onRead(whole);
  } finally {
    await waited;
    if (before) await ask(before.token);
  }
}

export function readLatestVideos(html: string): LatestVideosPage | null {
  const page = accountPage(html);
  const videos = videosFromPage(page?.data);
  return page && videos.length > 0 ? { account: page.account, videos } : null;
}

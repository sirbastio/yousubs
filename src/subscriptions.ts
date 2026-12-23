import type { ListedVideo } from "./latest";
import { type PageChannel, subscriptionsFromPage, videosFromPage } from "./youtube-data";

export interface SubscriptionList {
  account: string;
  channels: PageChannel[];
  complete: boolean;
  more: boolean;
}

const YOUTUBE_PAGE_LIMIT = 200;
const PAGE_DATA = /var ytInitialData = (\{.*?\});<\/script>/s;
const ACCOUNT = /"DATASYNC_ID":"([^"]+)"/;

export function pageData(html: string): unknown {
  try {
    return JSON.parse(PAGE_DATA.exec(html)?.[1] ?? "null");
  } catch {
    return null;
  }
}

export function accountPage(html: string): { account: string; data: unknown } | null {
  const account = ACCOUNT.exec(html)?.[1];
  const data = pageData(html);
  return account && data ? { account, data } : null;
}

export function readSubscriptions(html: string, sidebar: string[]): SubscriptionList | null {
  const page = accountPage(html);
  if (!page) return null;
  const { rows, more, channels } = subscriptionsFromPage(page.data);
  const listed = new Set(channels.map((channel) => channel.id));
  const complete =
    rows > 0 && rows === channels.length && rows !== YOUTUBE_PAGE_LIMIT && !more && sidebar.every((id) => listed.has(id));
  return { account: page.account, channels, complete, more };
}

export function readLatestVideos(html: string): { account: string; videos: ListedVideo[] } | null {
  const account = ACCOUNT.exec(html)?.[1];
  const videos = videosFromPage(pageData(html));
  return account && videos.length > 0 ? { account, videos } : null;
}

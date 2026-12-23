import type { ChannelRef } from "./library";

export interface Video {
  id: string;
  title: string;
  published: number;
  views: number;
  isShort: boolean;
  channel: ChannelRef;
}

export interface FeedResult {
  videos: Video[];
  failed: ChannelRef[];
}

const PARALLEL_REQUESTS = 6;

export function parseFeed(xml: string, channel: ChannelRef): Video[] {
  const page = new DOMParser().parseFromString(xml, "text/xml");
  if (page.documentElement.localName !== "feed") throw new Error(`No video feed for ${channel.name}`);
  const videos = [...page.getElementsByTagName("entry")].map((entry) => ({
    id: entry.getElementsByTagName("yt:videoId")[0]?.textContent ?? "",
    title: entry.getElementsByTagName("title")[0]?.textContent ?? "",
    published: Date.parse(entry.getElementsByTagName("published")[0]?.textContent ?? ""),
    views: Number(entry.getElementsByTagName("media:statistics")[0]?.getAttribute("views") ?? 0),
    isShort: entry.getElementsByTagName("link")[0]?.getAttribute("href")?.includes("/shorts/") ?? false,
    channel,
  }));
  return videos.filter((video) => video.id && !Number.isNaN(video.published));
}

export async function loadFeeds(
  channels: ChannelRef[],
  readFeed: (channelId: string) => Promise<string>,
): Promise<FeedResult> {
  const waiting = [...channels];
  const videos: Video[] = [];
  const failed: ChannelRef[] = [];
  const work = async () => {
    for (let channel = waiting.shift(); channel; channel = waiting.shift()) {
      try {
        videos.push(...parseFeed(await readFeed(channel.id), channel));
      } catch {
        failed.push(channel);
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, work));
  return { videos, failed };
}

export const latestVideos = (videos: Video[], includeShorts: boolean): Video[] =>
  videos.filter((video) => includeShorts || !video.isShort).sort((a, b) => b.published - a.published);

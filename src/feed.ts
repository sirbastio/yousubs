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
  waiting: number;
}

const PARALLEL_REQUESTS = 6;
const FRESH_FOR = 5 * 60_000;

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

type FetchFeed = (list: string) => Promise<string | null>;
type ReadVideos = (channel: ChannelRef) => Promise<Video[]>;

async function readUploads(channel: ChannelRef, fetchFeed: FetchFeed): Promise<Video[]> {
  const uploads = await fetchFeed(`channel_id=${channel.id}`);
  if (uploads === null) throw new Error(`No video feed for ${channel.name}`);
  const latest = parseFeed(uploads, channel);
  if (!latest.some((video) => video.isShort)) return latest;
  const withoutShorts = await fetchFeed(`playlist_id=${channel.id.replace(/^UC/, "UULF")}`);
  const known = new Set(latest.map((video) => video.id));
  const more = withoutShorts === null ? [] : parseFeed(withoutShorts, channel);
  return [...latest, ...more.filter((video) => !known.has(video.id))];
}

export function createFeedReader(fetchFeed: FetchFeed, now = Date.now): ReadVideos {
  const recent = new Map<string, { at: number; videos: Promise<Video[]> }>();
  return (channel) => {
    const known = recent.get(channel.id);
    if (known && now() - known.at < FRESH_FOR) return known.videos;
    const videos = readUploads(channel, fetchFeed);
    recent.set(channel.id, { at: now(), videos });
    videos.catch(() => recent.delete(channel.id));
    return videos;
  };
}

export async function loadFeeds(
  channels: ChannelRef[],
  readVideos: ReadVideos,
  onProgress: (soFar: FeedResult) => void = () => {},
  signal?: AbortSignal,
): Promise<FeedResult> {
  const queue = [...channels];
  let waiting = channels.length;
  const videos: Video[] = [];
  const failed: ChannelRef[] = [];
  const soFar = (): FeedResult => ({ videos: [...videos], failed: [...failed], waiting });
  const work = async () => {
    for (let channel = queue.shift(); channel && !signal?.aborted; channel = queue.shift()) {
      try {
        videos.push(...(await readVideos(channel)));
      } catch {
        failed.push(channel);
      }
      waiting--;
      onProgress(soFar());
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, work));
  return soFar();
}

export const latestVideos = (videos: Video[], includeShorts: boolean): Video[] =>
  videos.filter((video) => includeShorts || !video.isShort).sort((a, b) => b.published - a.published);

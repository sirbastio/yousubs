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
  const broken = page.documentElement.localName !== "feed" || page.getElementsByTagName("parsererror").length > 0;
  if (broken) throw new Error(`No video feed for ${channel.name}`);
  const entries = [...page.getElementsByTagName("entry")];
  const videos = entries.map((entry) => ({
    id: entry.getElementsByTagName("yt:videoId")[0]?.textContent ?? "",
    title: entry.getElementsByTagName("title")[0]?.textContent ?? "",
    published: Date.parse(entry.getElementsByTagName("published")[0]?.textContent ?? ""),
    views: Number(entry.getElementsByTagName("media:statistics")[0]?.getAttribute("views") ?? 0),
    isShort: entry.getElementsByTagName("link")[0]?.getAttribute("href")?.includes("/shorts/") ?? false,
    channel,
  }));
  const readable = videos.filter((video) => video.id && !Number.isNaN(video.published));
  if (entries.length > 0 && readable.length === 0) throw new Error(`Can't read the video feed for ${channel.name}`);
  return readable;
}

type FetchFeed = (list: string) => Promise<string | null>;
type ReadVideos = (channel: ChannelRef, latestOnly?: boolean) => Promise<Video[]>;

export function createFeedReader(fetchFeed: FetchFeed, now = Date.now): ReadVideos {
  const recent = new Map<string, { at: number; videos: Promise<Video[]> }>();
  const readList = (list: string, read: (xml: string | null) => Video[]): Promise<Video[]> => {
    const known = recent.get(list);
    if (known && now() - known.at < FRESH_FOR) return known.videos;
    const videos = fetchFeed(list).then(read);
    recent.set(list, { at: now(), videos });
    videos.catch(() => recent.delete(list));
    return videos;
  };
  return async (channel, latestOnly = false) => {
    const latest = await readList(`channel_id=${channel.id}`, (xml) => {
      if (xml === null) throw new Error(`No video feed for ${channel.name}`);
      return parseFeed(xml, channel);
    });
    if (latestOnly || !latest.some((video) => video.isShort)) return latest;
    const withoutShorts = await readList(`playlist_id=${channel.id.replace(/^UC/, "UULF")}`, (xml) =>
      xml === null ? [] : parseFeed(xml, channel),
    );
    const known = new Set(latest.map((video) => video.id));
    return [...latest, ...withoutShorts.filter((video) => !known.has(video.id))];
  };
}

export async function readEach(
  channels: ChannelRef[],
  readVideos: ReadVideos,
  onRead: (channel: ChannelRef, videos: Video[] | null) => void,
  signal?: AbortSignal,
): Promise<void> {
  const queue = [...channels];
  const work = async () => {
    for (let channel = queue.shift(); channel && !signal?.aborted; channel = queue.shift()) {
      onRead(channel, await readVideos(channel).catch(() => null));
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, work));
}

export async function loadFeeds(
  channels: ChannelRef[],
  readVideos: ReadVideos,
  onProgress: (soFar: FeedResult) => void = () => {},
  signal?: AbortSignal,
): Promise<FeedResult> {
  let waiting = channels.length;
  const videos: Video[] = [];
  const failed: ChannelRef[] = [];
  const soFar = (): FeedResult => ({ videos: [...videos], failed: [...failed], waiting });
  const keep = (channel: ChannelRef, found: Video[] | null) => {
    if (found) videos.push(...found);
    else failed.push(channel);
    waiting--;
    onProgress(soFar());
  };
  await readEach(channels, readVideos, keep, signal);
  return soFar();
}

const newestFirst = (videos: Video[]): Video[] => videos.sort((a, b) => b.published - a.published);

export const latestVideos = (videos: Video[]): Video[] => newestFirst(videos.filter((video) => !video.isShort));
export const latestShorts = (videos: Video[]): Video[] => newestFirst(videos.filter((video) => video.isShort));

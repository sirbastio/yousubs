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
  fresh: Record<string, Video[]>;
  failed: ChannelRef[];
  waiting: number;
}

const PARALLEL_REQUESTS = 6;
const FRESH_FOR = 5 * 60_000;
const SECOND = 1000;
const LONGEST_PAUSE = 4;
const MOST_TRIES = 12;
const MOST_RETRIES = 300;
const MOST_REMEMBERED = 30;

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

export interface Feed {
  videos: Video[];
  complete: boolean;
}
type ReadFeed = (channel: ChannelRef, latestOnly?: boolean) => Promise<Feed>;

class MissingFeed extends Error {}

export function createFeedReader(fetchFeed: FetchFeed, now = Date.now): ReadFeed {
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
      if (xml === null) throw new MissingFeed(`No video feed for ${channel.name}`);
      return parseFeed(xml, channel);
    });
    if (latestOnly || !latest.some((video) => video.isShort)) return { videos: latest, complete: true };
    const withoutShorts = await readList(`playlist_id=${channel.id.replace(/^UC/, "UULF")}`, (xml) =>
      xml === null ? [] : parseFeed(xml, channel),
    ).catch(() => null);
    return { videos: withoutRepeats([...latest, ...(withoutShorts ?? [])]), complete: withoutShorts !== null };
  };
}

const withoutRepeats = (videos: Video[]): Video[] => [...new Map(videos.map((video) => [video.id, video])).values()];

interface EachChannel {
  read: (channel: ChannelRef) => Promise<Feed>;
  onRead: (channel: ChannelRef, feed: Feed) => void;
  onProblem?: (channel: ChannelRef, givenUp: boolean) => void;
  signal?: AbortSignal | undefined;
  pause?: (time: number) => Promise<void>;
}

const sleep = (time: number) => new Promise<void>((resolve) => setTimeout(resolve, time));

// YouTube's feeds can fail most of the time for hours, one request after another, so each channel gets many tries.
export async function readEach(
  channels: ChannelRef[],
  { read, onRead, onProblem = () => {}, signal, pause = sleep }: EachChannel,
): Promise<void> {
  let left = channels;
  let retries = MOST_RETRIES;
  for (let tries = 1; left.length > 0; tries++) {
    const queue = [...left];
    const failed = new Set<ChannelRef>();
    const work = async () => {
      for (let channel = queue.shift(); channel && !signal?.aborted; channel = queue.shift()) {
        try {
          const feed = await read(channel);
          onRead(channel, feed);
          if (!feed.complete) failed.add(channel);
        } catch (error) {
          const missing = error instanceof MissingFeed;
          if (!missing) failed.add(channel);
          onProblem(channel, missing);
        }
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, work));
    if (signal?.aborted) return;
    left = left.filter((channel) => failed.has(channel));
    retries -= left.length;
    if (tries === MOST_TRIES || retries < 0) break;
    if (left.length > 0) await pause(Math.min(tries, LONGEST_PAUSE) * SECOND);
    if (signal?.aborted) return;
  }
  for (const channel of left) onProblem(channel, true);
}

interface Loading {
  remembered?: Record<string, Video[]>;
  onProgress?: (soFar: FeedResult) => void;
  signal?: AbortSignal;
  pause?: (time: number) => Promise<void>;
}

export async function loadFeeds(
  channels: ChannelRef[],
  read: ReadFeed,
  { remembered = {}, onProgress = () => {}, signal, pause = sleep }: Loading = {},
): Promise<FeedResult> {
  const waiting = new Set(channels.map(({ id }) => id));
  const found = new Map<string, Video[]>();
  const fresh: Record<string, Video[]> = {};
  const failed: ChannelRef[] = [];
  const soFar = (): FeedResult => ({
    videos: [...found.values()].flat(),
    fresh: { ...fresh },
    failed: [...failed],
    waiting: waiting.size,
  });
  await readEach(channels, {
    read,
    onRead: ({ id }, { videos, complete }) => {
      const all = complete ? videos : withoutRepeats([...videos, ...(remembered[id] ?? [])]);
      found.set(id, all);
      fresh[id] = newestFirst(all).slice(0, MOST_REMEMBERED);
      if (complete) waiting.delete(id);
      onProgress(soFar());
    },
    onProblem: (channel, givenUp) => {
      const known = found.get(channel.id) ?? remembered[channel.id];
      if (known) found.set(channel.id, known);
      if (givenUp) {
        waiting.delete(channel.id);
        if (!known) failed.push(channel);
      }
      onProgress(soFar());
    },
    signal,
    pause,
  });
  return soFar();
}

const newestFirst = (videos: Video[]): Video[] => [...videos].sort((a, b) => b.published - a.published);

export const latestVideos = (videos: Video[]): Video[] => newestFirst(videos.filter((video) => !video.isShort));
export const latestShorts = (videos: Video[]): Video[] => newestFirst(videos.filter((video) => video.isShort));

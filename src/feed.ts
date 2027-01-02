import { uploadsListId } from "./addresses";
import type { ChannelRef } from "./library";
import { DAY, MINUTE, SECOND } from "./time";

export interface VideoLength {
  length?: string;
  // Only true for now, so it is never remembered.
  isLive?: true;
}

export interface Video extends VideoLength {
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
  // Every channel has been asked once. The ones still waiting are asked again.
  settled: boolean;
}

const PARALLEL_REQUESTS = 12;
const FRESH_FOR = 5 * MINUTE;
const LONGEST_PAUSE = 4;
const MOST_TRIES = 12;
const MOST_RETRIES = 300;
const MOST_REMEMBERED = 30;
const MOST_PAGES = 60;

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

function keepFresh(now: () => number) {
  const recent = new Map<string, { at: number; videos: Promise<Video[]> }>();
  return (key: string, read: () => Promise<Video[]>): Promise<Video[]> => {
    const known = recent.get(key);
    if (known && now() - known.at < FRESH_FOR) return known.videos;
    const videos = read();
    recent.set(key, { at: now(), videos });
    videos.catch(() => recent.delete(key));
    return videos;
  };
}

export function createFeedReader(fetchFeed: FetchFeed, now = Date.now): ReadFeed {
  const fresh = keepFresh(now);
  const readList = (list: string, read: (xml: string | null) => Video[]) => fresh(list, () => fetchFeed(list).then(read));
  return async (channel, latestOnly = false) => {
    const latest = await readList(`channel_id=${channel.id}`, (xml) => {
      if (xml === null) throw new Error(`No video feed for ${channel.name}`);
      return parseFeed(xml, channel);
    });
    if (latestOnly || !latest.some((video) => video.isShort)) return { videos: latest, complete: true };
    const onlyShorts = latest.every((video) => video.isShort);
    const withoutShorts = await readList(`playlist_id=${uploadsListId(channel.id, "UULF")}`, (xml) => {
      if (xml === null && !onlyShorts) throw new Error(`No feed without Shorts for ${channel.name}`);
      return xml === null ? [] : parseFeed(xml, channel);
    }).catch(() => null);
    return { videos: withoutRepeats([...latest, ...(withoutShorts ?? [])]), complete: withoutShorts !== null };
  };
}

type ReadPage = (channel: ChannelRef) => Promise<Video[]>;

export function createPageReader(fetchPage: ReadPage, now = Date.now): ReadPage {
  const fresh = keepFresh(now);
  return (channel) =>
    fresh(channel.id, async () => {
      const videos = await fetchPage(channel);
      if (videos.length === 0) throw new Error(`No videos on the page of ${channel.name}`);
      return videos;
    });
}

// A list goes back a hundred uploads. When most of those are Shorts, older videos are only on the one without Shorts.
export async function uploadsWith(
  videoIds: string[],
  channel: ChannelRef,
  readUploads: ReadPage,
  readWithoutShorts: ReadPage,
): Promise<Video[]> {
  const uploads = await readUploads(channel).catch(() => []);
  if (videoIds.every((videoId) => uploads.some(({ id }) => id === videoId))) return uploads;
  return [...uploads, ...(await readWithoutShorts(channel).catch(() => []))];
}

function withoutRepeats(videos: Video[]): Video[] {
  const found = new Map<string, Video>();
  for (const video of videos) found.set(video.id, { ...found.get(video.id), ...video });
  return [...found.values()];
}

interface EachChannel {
  read: (channel: ChannelRef) => Promise<Feed>;
  onRead: (channel: ChannelRef, feed: Feed) => void;
  onProblem?: (channel: ChannelRef, givenUp: boolean) => unknown;
  signal?: AbortSignal | undefined;
  pause?: (time: number) => Promise<void>;
}

const sleep = (time: number) => new Promise<void>((resolve) => setTimeout(resolve, time));

// YouTube's feeds can fail most of the time for days, one request after another, so each channel gets many tries.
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
        } catch {
          failed.add(channel);
          await onProblem(channel, false);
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
  readPage?: ReadPage;
  remembered?: Record<string, Video[]>;
  onProgress?: (soFar: FeedResult) => void;
  signal?: AbortSignal;
  pause?: (time: number) => Promise<void>;
}

export async function loadFeeds(
  channels: ChannelRef[],
  read: ReadFeed,
  { readPage, remembered = {}, onProgress = () => {}, signal, pause = sleep }: Loading = {},
): Promise<FeedResult> {
  const waiting = new Set(channels.map(({ id }) => id));
  const found = new Map<string, Video[]>();
  const fresh: Record<string, Video[]> = {};
  const failed: ChannelRef[] = [];
  const pages = new Set<string>();
  const tried = new Set<string>();
  const keep = (id: string, read: Video[]) => {
    // YouTube's feeds don't say how long a video is.
    const lengths = new Map(remembered[id]?.map((video) => [video.id, video.length]));
    const videos = read.map((video) => {
      const length = video.length ?? lengths.get(video.id);
      return length ? { ...video, length } : video;
    });
    found.set(id, videos);
    fresh[id] = newestFirst(videos).slice(0, MOST_REMEMBERED);
    waiting.delete(id);
  };
  const soFar = (): FeedResult => ({
    videos: [...found.values()].flat(),
    fresh: { ...fresh },
    failed: [...failed],
    waiting: waiting.size,
    settled: tried.size === channels.length,
  });
  await readEach(channels, {
    read,
    onRead: ({ id }, { videos, complete }) => {
      const known = found.get(id) ?? remembered[id] ?? [];
      tried.add(id);
      keep(id, complete ? videos : withoutRepeats([...known, ...videos]));
      onProgress(soFar());
    },
    onProblem: async (channel, givenUp) => {
      const { id } = channel;
      if (!found.has(id) && remembered[id]) found.set(id, remembered[id]);
      if (givenUp && waiting.delete(id) && !found.has(id)) failed.push(channel);
      const canReadPage = readPage && !pages.has(id) && pages.size < MOST_PAGES && !givenUp;
      if (!canReadPage) tried.add(id);
      onProgress(soFar());
      if (!canReadPage) return;
      pages.add(id);
      const videos = await readPage(channel).catch(() => null);
      tried.add(id);
      // The page only says roughly when a video came out, so what is known already wins.
      if (videos) keep(id, withoutRepeats([...videos, ...(found.get(id) ?? [])]));
      onProgress(soFar());
    },
    signal,
    pause,
  });
  return soFar();
}

const factsOf = (videos?: Video[]): string | undefined =>
  JSON.stringify(videos?.map(({ id, title, published, views, isShort, length }) => [id, title, published, views, isShort, length]));

export const changedFeeds = (fresh: Record<string, Video[]>, remembered: Record<string, Video[]>): Record<string, Video[]> =>
  Object.fromEntries(Object.entries(fresh).filter(([id, videos]) => factsOf(videos) !== factsOf(remembered[id])));

const newestFirst = (videos: Video[]): Video[] => [...videos].sort((a, b) => b.published - a.published);

export const latestVideos = (videos: Video[]): Video[] => newestFirst(videos.filter((video) => !video.isShort));
export const latestShorts = (videos: Video[]): Video[] => newestFirst(videos.filter((video) => video.isShort));

const FIRST_DAYS = 3;

// The middle one of the channel's views. Shorts and videos draw such different numbers that each has its own.
function usualViews(videos: Video[]): (video: Video) => number {
  const kind = ({ channel, isShort }: Video) => `${channel.id} ${isShort}`;
  const views = new Map<string, number[]>();
  for (const video of videos) if (video.views > 0) views.set(kind(video), [...(views.get(kind(video)) ?? []), video.views]);
  for (const each of views.values()) each.sort((a, b) => a - b);
  return (video) => {
    const each = views.get(kind(video)) ?? [];
    return each[Math.floor(each.length / 2)] ?? 1;
  };
}

const TRENDING_FOR = 14 * DAY;

export const ofLastTwoWeeks = (videos: Video[], now: number): Video[] =>
  videos.filter(({ published }) => now - published <= TRENDING_FOR);

// How a video does for its channel, falling with age. Its first days count the same, so a new one gets time to grow.
export function trendingFirst(videos: Video[], all: Video[], now: number): Video[] {
  const usual = usualViews(all);
  const score = (video: Video) => video.views / usual(video) / Math.max(FIRST_DAYS, (now - video.published) / DAY);
  const scores = new Map(videos.map((video) => [video, score(video)]));
  return [...videos].sort((a, b) => scores.get(b)! - scores.get(a)!);
}

import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { type UploadsList, uploadsListId } from "../addresses";
import {
  type FeedResult,
  type Video,
  type VideoLength,
  changedFeeds,
  createFeedReader,
  createPageReader,
  latestShorts,
  latestVideos,
  loadFeeds,
  ofLastTwoWeeks,
  trendingFirst,
  uploadsWith,
} from "../feed";
import type { Channel, ChannelRef } from "../library";
import { askYouTube } from "../bridge";
import { searchFor } from "../search";
import { fetchPublicPage } from "../pages";
import { rememberFeeds, rememberLengths, rememberedFeeds } from "../state";
import type { Watched } from "../watched";
import { noneLately, nothingToShow, relativeTime, viewCount } from "../wording";
import {
  type CardColours,
  type ListedCard,
  WATCHED_FROM,
  channelFromBrowse,
  shortsFromPage,
  uploadsFromPage,
} from "../youtube-data";
import type { About } from "../topics";
import { ChannelAvatar } from "./channel-avatar";
import { useColumns } from "./columns";
import { HoverPreview } from "./hover-preview";
import { ViewsIcon } from "./icons";
import { Link } from "./link";
import { ComingVideos, NotLoaded, useLoadingBar } from "./loading";
import { ShortsShelf } from "./shorts-shelf";
import { Thumbnail } from "./thumbnail";
import { VideoMenuButton } from "./video-menu";

const PAGE_SIZE = 60;
const MOST_TRENDING = 50;
// As on YouTube's homepage: two rows, or three videos when there is one column.
const videosAboveShorts = (columns: number): number => (columns === 1 ? 3 : columns * 2);
const LOAD_AHEAD = "1000px";
// With nothing to show yet, slow channels are waited for no longer than this.
const LONGEST_WAIT = 6000;
const PAGES_AT_ONCE = 4;
const MOST_LENGTH_PAGES = 60;

async function fetchFeed(list: string): Promise<string | null> {
  const response = await fetch(`/feeds/videos.xml?${list}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
  return response.text();
}

export const readFeed = createFeedReader(fetchFeed);

const fetchPlaylist = (list: UploadsList, { id }: ChannelRef) =>
  fetchPublicPage(`/playlist?list=${uploadsListId(id, list)}`);

// Enough for the lengths, and half of what telling the Shorts apart takes.
const uploadsReader = (list: UploadsList) =>
  createPageReader(async (channel) => uploadsFromPage(await fetchPlaylist(list, channel), [], channel, Date.now()));

const readUploads = uploadsReader("UU");
const readWithoutShorts = uploadsReader("UULF");

export const readPage = createPageReader(async (channel) => {
  const [uploads, page] = await Promise.all([readUploads(channel), fetchPlaylist("UUSH", channel)]);
  const shorts = shortsFromPage(page);
  return uploads.filter(({ isLive }) => !isLive).map((video) => ({ ...video, isShort: shorts.includes(video.id) }));
});

// Its page of videos also says how a channel describes itself. The feed only has titles, and often fails.
export async function readAbout(channel: ChannelRef): Promise<About> {
  try {
    const page = await fetchPublicPage(`/channel/${channel.id}/videos`);
    const titles = uploadsFromPage(page, [], channel, Date.now()).map(({ title }) => title);
    const about = channelFromBrowse(page);
    if (!about) throw new Error(`No page for ${channel.name}`);
    return { titles, description: about.description, tags: about.tags };
  } catch {
    const { videos } = await readFeed(channel, true);
    return { titles: videos.map(({ title }) => title) };
  }
}

interface MoreWhenNearProps {
  onNear: () => void;
  ahead?: string;
}

export function MoreWhenNear({ onNear, ahead = LOAD_AHEAD }: MoreWhenNearProps) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => entry?.isIntersecting && onNear(), { rootMargin: ahead });
    watcher.observe(end.current!);
    return () => watcher.disconnect();
  }, []);
  return <div ref={end} />;
}

interface CardProps {
  video: Video;
  length?: string | undefined;
  percent: number;
  rank?: number | undefined;
  colours?: CardColours | undefined;
}

const cardStyle = ({ glow, text, quiet }: CardColours) => ({
  "--video-glow": glow,
  "--video-text": text,
  "--video-quiet": quiet,
});

export function VideoCard({ video, length, percent, rank, colours }: CardProps) {
  const to = { kind: "video", id: video.id } as const;
  const card = useRef<HTMLLIElement>(null);
  const [found, setFound] = useState<CardColours>();
  const shown = colours ?? found;
  return (
    <li ref={card} class="video" style={shown && cardStyle(shown)}>
      <Link to={to} class="thumbnail" label={[rank && `Number ${rank}`, video.title, length].filter(Boolean).join(", ")}>
        <Thumbnail id={video.id} isShort={false} />
        <HoverPreview video={video} card={card} onColours={setFound} />
        {rank && <span class="rank">{rank}</span>}
        {length && <span class="length">{length}</span>}
        {percent > 0 && (
          <span class="progress" role="img" aria-label={`${percent}% watched`}>
            <span style={{ width: `${percent}%` }} />
          </span>
        )}
      </Link>
      <div class="video-about">
        <Link to={{ kind: "channel", id: video.channel.id }} label={video.channel.name}>
          <ChannelAvatar channel={video.channel} />
        </Link>
        <div class="video-text">
          <h3>
            <Link to={to}>{video.title}</Link>
          </h3>
          <p class="video-facts quiet">
            <Link to={{ kind: "channel", id: video.channel.id }}>{video.channel.name}</Link>
            <span class="views" role="img" aria-label={`${viewCount(video.views)} views`}>
              <ViewsIcon /> {viewCount(video.views)}
            </span>
            <span>{relativeTime(video.published, Date.now())}</span>
          </p>
        </div>
        <VideoMenuButton video={video} />
      </div>
    </li>
  );
}

// YouTube loads its own Subscriptions page underneath, with the length, red bar and colours of its newest videos.
export function useListed(): Map<string, ListedCard> {
  const [listed, setListed] = useState(new Map<string, ListedCard>());
  useEffect(() => {
    const read = () => setListed(new Map(askYouTube("listed", null)?.map((card) => [card.id, card])));
    const events = ["yt-page-data-updated", "yt-navigate-finish"];
    for (const event of events) document.addEventListener(event, read);
    read();
    return () => {
      for (const event of events) document.removeEventListener(event, read);
    };
  }, []);
  return listed;
}

// Some videos stay unknown, so every channel is only asked once.
export function useLengths(
  videos: Video[],
  shown: number,
  listed: Map<string, ListedCard>,
  ready: boolean,
): (video: Video) => VideoLength {
  const [read, setRead] = useState(new Map<string, VideoLength>());
  const aboutOf = (video: Video): VideoLength =>
    [video, listed.get(video.id), read.get(video.id)].find((about) => about?.length ?? about?.isLive) ?? {};
  const asked = useRef(new Set<string>());
  const unknown = (video: Video) => !aboutOf(video).length && !aboutOf(video).isLive;
  const wanted = ready ? videos.filter((video) => !aboutOf(video).isLive).slice(0, shown).filter(unknown) : [];
  const channels = new Map(wanted.map(({ channel }) => [channel.id, channel]));
  const next = [...channels.values()].filter(({ id }) => !asked.current.has(id)).slice(0, PAGES_AT_ONCE);
  const key = asked.current.size < MOST_LENGTH_PAGES ? next.map(({ id }) => id).join() : "";
  useEffect(() => {
    if (!key) return;
    for (const { id } of next) asked.current.add(id);
    const reading = next.map((channel) => {
      const missing = videos.filter((video) => video.channel.id === channel.id && unknown(video)).map(({ id }) => id);
      return uploadsWith(missing, channel, readUploads, readWithoutShorts);
    });
    void Promise.all(reading).then((pages) => {
      const found = pages.flat().flatMap(({ id, length }) => (length ? [[id, length]] : []));
      setRead((before) => new Map([...before, ...pages.flat().map((video): [string, VideoLength] => [video.id, video])]));
      if (found.length > 0) rememberLengths(Object.fromEntries(found));
    });
  }, [key]);
  return aboutOf;
}

interface FeedOptions {
  ready?: boolean;
  onLoaded?: (videos: Video[]) => void;
}

export function useFeeds(
  channels: Channel[],
  { ready = true, onLoaded }: FeedOptions,
): [FeedResult | null, () => void] {
  const [result, setResult] = useState<FeedResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const channelIds = channels.map((channel) => channel.id).join();
  useEffect(() => {
    if (!ready) return;
    const leaving = new AbortController();
    let latest: FeedResult | null = null;
    let shown = false;
    const show = (next: FeedResult | null) => {
      shown = next !== null;
      setResult(next);
    };
    show(null);
    const longest = setTimeout(() => !shown && show(latest), LONGEST_WAIT);
    // Everything appears together, as on YouTube's own pages, and not channel by channel.
    const keep = (soFar: FeedResult) => {
      if (soFar.settled && !latest?.settled) show(soFar);
      latest = soFar;
    };
    const load = async () => {
      const remembered = await rememberedFeeds(channels);
      if (leaving.signal.aborted) return;
      const known = Object.values(remembered);
      // A few of many would only move when the rest came.
      if (known.length * 2 >= channels.length) {
        show({ videos: known.flat(), fresh: {}, failed: [], waiting: channels.length, settled: false });
      }
      const loaded = await loadFeeds(channels, readFeed, { readPage, remembered, onProgress: keep, signal: leaving.signal });
      clearTimeout(longest);
      if (!leaving.signal.aborted) {
        show(loaded);
        onLoaded?.(latestVideos(loaded.videos));
      }
      const changed = changedFeeds(loaded.fresh, remembered);
      if (Object.keys(changed).length > 0) await rememberFeeds(changed);
    };
    // What was found is shown by then, and only remembering it can fail.
    void load().catch(() => {});
    return () => {
      leaving.abort();
      clearTimeout(longest);
    };
  }, [channelIds, attempt, ready]);
  return [result, () => setAttempt(attempt + 1)];
}

export function usePercent(watched: Watched | undefined, listed: Map<string, ListedCard>): (id: string) => number {
  const seen = useMemo(() => new Set(watched?.ids), [watched]);
  return (id) => (seen.has(id) ? 100 : (watched?.partly?.[id] ?? listed.get(id)?.percent ?? 0));
}

interface Props {
  channels: Channel[];
  trending: boolean;
  showShorts: boolean;
  showLive: boolean;
  hideWatched: boolean;
  watched: Watched | undefined;
  search: string;
  onLoaded: (videos: Video[]) => void;
}

export function Videos({ channels, trending, showShorts, showLive, hideWatched, watched, search, onLoaded }: Props) {
  const [result, retry] = useFeeds(channels, { onLoaded });
  const [columns, list] = useColumns();
  const [paging, setPaging] = useState({ search, shown: PAGE_SIZE });
  const shown = paging.search === search ? paging.shown : PAGE_SIZE;

  const found = useMemo(() => {
    const matches = searchFor(search);
    const matching = result?.videos.filter(({ title, channel }) => matches(`${title}\n${channel.name}`)) ?? [];
    return trending ? ofLastTwoWeeks(matching, Date.now()) : matching;
  }, [result, search, trending]);

  const listed = useListed();
  const percentOf = usePercent(watched, listed);
  const unwatched = hideWatched ? found.filter(({ id }) => percentOf(id) < WATCHED_FROM) : found;
  const ordered = (videos: Video[]) => (trending ? trendingFirst(videos, result?.videos ?? [], Date.now()) : videos);
  const regular = ordered(latestVideos(unwatched));
  const aboutOf = useLengths(regular, shown, listed, result?.settled === true);
  const wanted = showLive ? regular : regular.filter((video) => !aboutOf(video).isLive);
  const videos = trending ? wanted.slice(0, MOST_TRENDING) : wanted;
  const shorts = showShorts ? ordered(latestShorts(unwatched)) : [];
  const nothing = videos.length === 0 && shorts.length === 0;
  const finished = result?.waiting === 0;
  const coming = nothing && !finished;
  useLoadingBar(channels.length > 0 && (coming || !result?.settled));

  if (channels.length === 0) return <p class="empty">No channels here yet, so there are no videos to show.</p>;
  const cards = videos.slice(0, shown).map((video, at) => (
    <VideoCard
      key={video.id}
      video={video}
      length={aboutOf(video).length}
      percent={percentOf(video.id)}
      rank={trending ? at + 1 : undefined}
      colours={listed.get(video.id)?.colours}
    />
  ));
  if (shorts.length > 0) cards.splice(videosAboveShorts(columns), 0, <ShortsShelf key="shorts" shorts={shorts} />);
  return (
    <>
      {finished && result.failed.length > 0 && <NotLoaded channels={result.failed} onRetry={retry} />}
      {finished && nothing && result.failed.length < channels.length && (
        <p class="empty" role="status">
          {trending && found.length === 0
            ? noneLately(search.trim())
            : nothingToShow(found, unwatched, search.trim(), (video) => aboutOf(video).isLive === true)}
        </p>
      )}
      <ul ref={list} class="videos" aria-label="Videos" aria-busy={!finished}>
        {coming ? <ComingVideos count={columns * 3} /> : cards}
      </ul>
      {videos.length > shown && (
        <MoreWhenNear key={`${shown} ${search}`} onNear={() => setPaging({ search, shown: shown + PAGE_SIZE })} />
      )}
    </>
  );
}

import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import {
  type FeedResult,
  type Video,
  changedFeeds,
  createFeedReader,
  createPageReader,
  latestShorts,
  latestVideos,
  loadFeeds,
} from "../feed";
import type { Channel, ChannelRef } from "../library";
import { askYouTube } from "../bridge";
import { searchFor } from "../search";
import { fetchPublicPage } from "../public-pages";
import { rememberFeeds, rememberLengths, rememberedFeeds } from "../state";
import type { Watched } from "../watched";
import { nothingToShow, relativeTime, viewCount } from "../wording";
import { type ListedCard, WATCHED_FROM, shortsFromPage, uploadsFromPage } from "../youtube-data";
import { ChannelAvatar } from "./channel-avatar";
import { useColumns } from "./columns";
import { HoverPreview } from "./hover-preview";
import { ViewsIcon } from "./icons";
import { Link } from "./link";
import { NotLoaded, SHOW_EVERY, StillLoading } from "./loading";
import { ShortsShelf } from "./shorts-shelf";
import { Thumbnail } from "./thumbnail";
import { VideoMenuButton } from "./video-menu";

const PAGE_SIZE = 60;
// As on YouTube's homepage: two rows, or three videos when there is one column.
const videosAboveShorts = (columns: number): number => (columns === 1 ? 3 : columns * 2);
const LOAD_AHEAD = "1000px";
const PAGES_AT_ONCE = 4;
const MOST_LENGTH_PAGES = 60;

async function fetchFeed(list: string): Promise<string | null> {
  const response = await fetch(`/feeds/videos.xml?${list}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
  return response.text();
}

export const readFeed = createFeedReader(fetchFeed);

const fetchPlaylist = (kind: "UU" | "UUSH", { id }: ChannelRef) =>
  fetchPublicPage(`/playlist?list=${id.replace(/^UC/, kind)}`);

// Enough for the lengths, and half of what telling the Shorts apart takes.
const readUploads = createPageReader(async (channel) =>
  uploadsFromPage(await fetchPlaylist("UU", channel), [], channel, Date.now()),
);

const readPage = createPageReader(async (channel) => {
  const [uploads, page] = await Promise.all([readUploads(channel), fetchPlaylist("UUSH", channel)]);
  const shorts = shortsFromPage(page);
  return uploads.map((video) => ({ ...video, isShort: shorts.includes(video.id) }));
});

function MoreWhenNear({ onNear }: { onNear: () => void }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => entry?.isIntersecting && onNear(), { rootMargin: LOAD_AHEAD });
    watcher.observe(end.current!);
    return () => watcher.disconnect();
  }, []);
  return <div ref={end} />;
}

function VideoCard({ video, length, percent }: { video: Video; length?: string | undefined; percent: number }) {
  const to = { kind: "video", id: video.id } as const;
  const card = useRef<HTMLLIElement>(null);
  return (
    <li ref={card} class="video">
      <Link to={to} class="thumbnail" label={[video.title, length].filter(Boolean).join(", ")}>
        <Thumbnail id={video.id} isShort={false} />
        <HoverPreview video={video} card={card} />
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

// YouTube loads its own Subscriptions page underneath, with the length and the red bar of its newest videos.
function useListed(): Map<string, ListedCard> {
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

const isLengthKnown = (video: Video, listed: Map<string, ListedCard>, lengths: Record<string, string>): boolean =>
  Boolean(video.length ?? listed.get(video.id)?.length ?? lengths[video.id]);

// A live or coming video has no length, so every channel is only asked once.
function useLengths(videos: Video[], listed: Map<string, ListedCard>, ready: boolean): Record<string, string> {
  const [lengths, setLengths] = useState<Record<string, string>>({});
  const asked = useRef(new Set<string>());
  const wanted = ready ? videos.filter((video) => !isLengthKnown(video, listed, lengths)) : [];
  const channels = new Map(wanted.map(({ channel }) => [channel.id, channel]));
  const next = [...channels.values()].filter(({ id }) => !asked.current.has(id)).slice(0, PAGES_AT_ONCE);
  const key = asked.current.size < MOST_LENGTH_PAGES ? next.map(({ id }) => id).join() : "";
  useEffect(() => {
    if (!key) return;
    for (const { id } of next) asked.current.add(id);
    const read = next.map((channel) => readUploads(channel).catch(() => []));
    void Promise.all(read).then((pages) => {
      const found = pages.flat().flatMap(({ id, length }) => (length ? [[id, length]] : []));
      setLengths((before) => ({ ...before, ...Object.fromEntries(found) }));
      if (found.length > 0) rememberLengths(Object.fromEntries(found));
    });
  }, [key]);
  return lengths;
}

interface Props {
  channels: Channel[];
  showShorts: boolean;
  hideWatched: boolean;
  watched: Watched | undefined;
  search: string;
  onLoaded: (videos: Video[]) => void;
}

export function Videos({ channels, showShorts, hideWatched, watched, search, onLoaded }: Props) {
  const [result, setResult] = useState<FeedResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [columns, list] = useColumns();
  const [paging, setPaging] = useState({ search, shown: PAGE_SIZE });
  const shown = paging.search === search ? paging.shown : PAGE_SIZE;
  const channelIds = channels.map((channel) => channel.id).join();

  useEffect(() => {
    const leaving = new AbortController();
    let latest: FeedResult | null = null;
    setResult(null);
    const showing = setInterval(() => setResult(latest), SHOW_EVERY);
    const keep = (soFar: FeedResult) => {
      latest = soFar;
    };
    const load = async () => {
      const remembered = await rememberedFeeds(channels);
      const loaded = await loadFeeds(channels, readFeed, { readPage, remembered, onProgress: keep, signal: leaving.signal });
      clearInterval(showing);
      if (!leaving.signal.aborted) {
        setResult(loaded);
        onLoaded(latestVideos(loaded.videos));
      }
      const changed = changedFeeds(loaded.fresh, remembered);
      if (Object.keys(changed).length > 0) await rememberFeeds(changed);
    };
    void load();
    return () => {
      leaving.abort();
      clearInterval(showing);
    };
  }, [channelIds, attempt]);

  const found = useMemo(() => {
    const matches = searchFor(search);
    return result?.videos.filter(({ title, channel }) => matches(`${title}\n${channel.name}`)) ?? [];
  }, [result, search]);

  const listed = useListed();
  const seen = useMemo(() => new Set(watched?.ids), [watched]);
  const percentOf = (id: string) => (seen.has(id) ? 100 : (watched?.partly?.[id] ?? listed.get(id)?.percent ?? 0));
  const unwatched = hideWatched ? found.filter(({ id }) => percentOf(id) < WATCHED_FROM) : found;
  const videos = latestVideos(unwatched);
  const lengths = useLengths(videos.slice(0, shown), listed, result?.waiting === 0);

  if (channels.length === 0) return <p class="empty">No channels here yet, so there are no videos to show.</p>;
  const shorts = showShorts ? latestShorts(unwatched) : [];
  const nothing = videos.length === 0 && shorts.length === 0;
  const cards = videos.slice(0, shown).map((video) => (
    <VideoCard
      key={video.id}
      video={video}
      length={video.length ?? listed.get(video.id)?.length ?? lengths[video.id]}
      percent={percentOf(video.id)}
    />
  ));
  if (shorts.length > 0) cards.splice(videosAboveShorts(columns), 0, <ShortsShelf key="shorts" shorts={shorts} />);
  if (!result || (result.waiting > 0 && nothing)) {
    return (
      <p class="empty" role="status">
        Loading videos from {channels.length === 1 ? "1 channel" : `${channels.length} channels`}…
      </p>
    );
  }
  const finished = result.waiting === 0;
  return (
    <>
      {!finished && <StillLoading loaded={channels.length - result.waiting} total={channels.length} />}
      {finished && result.failed.length > 0 && (
        <NotLoaded channels={result.failed} onRetry={() => setAttempt(attempt + 1)} />
      )}
      {nothing && result.failed.length < channels.length && (
        <p class="empty" role="status">
          {nothingToShow(found, unwatched, search.trim())}
        </p>
      )}
      <ul ref={list} class="videos">
        {cards}
      </ul>
      {videos.length > shown && (
        <MoreWhenNear key={`${shown} ${search}`} onNear={() => setPaging({ search, shown: shown + PAGE_SIZE })} />
      )}
    </>
  );
}

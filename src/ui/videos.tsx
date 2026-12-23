import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { type FeedResult, type Video, createFeedReader, createPageReader, latestShorts, latestVideos, loadFeeds } from "../feed";
import type { Channel } from "../library";
import { searchFor } from "../search";
import { rememberFeeds, rememberedFeeds } from "../state";
import { pageData } from "../subscriptions";
import { nothingToShow, relativeTime, viewCount } from "../wording";
import { shortsFromPage, uploadsFromPage } from "../youtube-data";
import { ChannelAvatar } from "./channel-avatar";
import { useColumns } from "./columns";
import { ViewsIcon } from "./icons";
import { Link } from "./link";
import { NotLoaded, SHOW_EVERY, StillLoading } from "./loading";
import { ShortsShelf } from "./shorts-shelf";
import { Thumbnail } from "./thumbnail";

const PAGE_SIZE = 60;
// As on YouTube's homepage: two rows, or three videos when there is one column.
const videosAboveShorts = (columns: number): number => (columns === 1 ? 3 : columns * 2);
const LOAD_AHEAD = "1000px";

async function fetchFeed(list: string): Promise<string | null> {
  const response = await fetch(`/feeds/videos.xml?${list}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
  return response.text();
}

export const readFeed = createFeedReader(fetchFeed);

// Signed out, YouTube answers in the language asked for, and dates can only be read in one.
async function fetchPlaylist(id: string): Promise<unknown> {
  const response = await fetch(`/playlist?list=${id}`, { credentials: "omit", headers: { "Accept-Language": "en" } });
  if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
  return pageData(await response.text());
}

const readPage = createPageReader(async (channel) => {
  const playlists = ["UU", "UUSH"].map((kind) => fetchPlaylist(channel.id.replace(/^UC/, kind)));
  const [uploads, shorts] = await Promise.all(playlists);
  return uploadsFromPage(uploads, shortsFromPage(shorts), channel, Date.now());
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

function VideoCard({ video }: { video: Video }) {
  const to = { kind: "video", id: video.id } as const;
  return (
    <li class="video">
      <Link to={to} class="thumbnail" label={video.title}>
        <Thumbnail id={video.id} isShort={false} />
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
      </div>
    </li>
  );
}

interface Props {
  channels: Channel[];
  showShorts: boolean;
  watched: Set<string>;
  search: string;
  onLoaded: (videos: Video[]) => void;
}

export function Videos({ channels, showShorts, watched, search, onLoaded }: Props) {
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
      await rememberFeeds(loaded.fresh);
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

  if (channels.length === 0) return <p class="empty">No channels here yet, so there are no videos to show.</p>;
  const unwatched = found.filter((video) => !watched.has(video.id));
  const videos = latestVideos(unwatched);
  const shorts = showShorts ? latestShorts(unwatched) : [];
  const nothing = videos.length === 0 && shorts.length === 0;
  const cards = videos.slice(0, shown).map((video) => <VideoCard key={video.id} video={video} />);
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

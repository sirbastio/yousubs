import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { type FeedResult, type Video, createFeedReader, latestVideos, loadFeeds } from "../feed";
import type { Channel } from "../library";
import { searchFor } from "../search";
import { relativeTime, viewCount } from "../wording";
import { ChannelAvatar } from "./channel-avatar";
import { ViewsIcon } from "./icons";
import { Link } from "./link";

const PAGE_SIZE = 60;
const SHOW_EVERY = 500;
const MISSING_PICTURE_WIDTH = 120;
const LOAD_AHEAD = "1000px";

async function fetchFeed(list: string): Promise<string | null> {
  const response = await fetch(`/feeds/videos.xml?${list}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
  return response.text();
}

const readVideos = createFeedReader(fetchFeed);

function Thumbnail({ id }: { id: string }) {
  const [large, setLarge] = useState(true);
  return (
    <img
      src={`https://i.ytimg.com/vi/${id}/${large ? "hq720" : "mqdefault"}.jpg`}
      alt=""
      loading="lazy"
      onLoad={(event) => event.currentTarget.naturalWidth <= MISSING_PICTURE_WIDTH && setLarge(false)}
      onError={() => setLarge(false)}
    />
  );
}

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
        <Thumbnail id={video.id} />
        {video.isShort && <span class="badge">Short</span>}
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

function emptyMessage(anyVideos: boolean, onlyShorts: boolean, search: string): string {
  if (!anyVideos) return "No videos yet.";
  if (!onlyShorts) return `No videos match “${search}”.`;
  return `Only Shorts ${search ? `match “${search}”` : "lately"}. Turn on Show Shorts to see them.`;
}

interface Props {
  channels: Channel[];
  showShorts: boolean;
  search: string;
  onLoaded: (videos: Video[]) => void;
}

export function Videos({ channels, showShorts, search, onLoaded }: Props) {
  const [result, setResult] = useState<FeedResult | null>(null);
  const [attempt, setAttempt] = useState(0);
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
    void loadFeeds(channels, readVideos, keep, leaving.signal).then((loaded) => {
      clearInterval(showing);
      if (leaving.signal.aborted) return;
      setResult(loaded);
      onLoaded(latestVideos(loaded.videos, false));
    });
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
  const videos = latestVideos(found, showShorts);
  if (!result || (result.waiting > 0 && videos.length === 0)) {
    return (
      <p class="empty" role="status">
        Loading videos from {channels.length === 1 ? "1 channel" : `${channels.length} channels`}…
      </p>
    );
  }
  const loaded = channels.length - result.waiting;
  const finished = result.waiting === 0;
  return (
    <>
      {!finished && (
        <p
          class="still-loading quiet"
          role="progressbar"
          aria-label="Loading videos"
          aria-valuenow={loaded}
          aria-valuemax={channels.length}
        >
          Loaded {loaded} of {channels.length} channels…
        </p>
      )}
      {finished && result.failed.length > 0 && (
        <p class="notice" role="status">
          Couldn't load videos from {result.failed.map((channel) => channel.name).join(", ")}.
          <button type="button" class="text-button strong" onClick={() => setAttempt(attempt + 1)}>
            Try again
          </button>
        </p>
      )}
      {videos.length === 0 && result.failed.length < channels.length && (
        <p class="empty" role="status">
          {emptyMessage(result.videos.length > 0, found.length > 0, search.trim())}
        </p>
      )}
      <ul class="videos">
        {videos.slice(0, shown).map((video) => (
          <VideoCard key={video.id} video={video} />
        ))}
      </ul>
      {videos.length > shown && (
        <MoreWhenNear key={`${shown} ${search}`} onNear={() => setPaging({ search, shown: shown + PAGE_SIZE })} />
      )}
    </>
  );
}

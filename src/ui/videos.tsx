import { useEffect, useState } from "preact/hooks";
import { type FeedResult, type Video, latestVideos, loadFeeds } from "../feed";
import type { Channel } from "../library";
import { relativeTime, viewCount } from "../wording";
import { ChannelAvatar } from "./channel-avatar";
import { Link } from "./link";

const PAGE_SIZE = 60;
const FRESH_FOR = 5 * 60_000;
const recent = new Map<string, { at: number; page: Promise<string> }>();

async function fetchFeed(channelId: string): Promise<string> {
  const response = await fetch(`/feeds/videos.xml?channel_id=${channelId}`);
  if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
  return response.text();
}

function readFeed(channelId: string): Promise<string> {
  const known = recent.get(channelId);
  if (known && Date.now() - known.at < FRESH_FOR) return known.page;
  const page = fetchFeed(channelId);
  recent.set(channelId, { at: Date.now(), page });
  page.catch(() => recent.delete(channelId));
  return page;
}

function VideoCard({ video }: { video: Video }) {
  const to = { kind: "video", id: video.id } as const;
  return (
    <li class="video">
      <Link to={to} class="thumbnail" label={video.title}>
        <img src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`} alt="" loading="lazy" />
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
          <Link to={{ kind: "channel", id: video.channel.id }} class="quiet">
            {video.channel.name}
          </Link>
          <p class="quiet">
            {viewCount(video.views)} • {relativeTime(video.published, Date.now())}
          </p>
        </div>
      </div>
    </li>
  );
}

export function Videos({ channels, showShorts }: { channels: Channel[]; showShorts: boolean }) {
  const [result, setResult] = useState<FeedResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [shown, setShown] = useState(PAGE_SIZE);
  const channelIds = channels.map((channel) => channel.id).join();

  useEffect(() => {
    let current = true;
    setResult(null);
    void loadFeeds(channels, readFeed).then((loaded) => current && setResult(loaded));
    return () => {
      current = false;
    };
  }, [channelIds, attempt]);

  if (channels.length === 0) return <p class="empty">No channels here yet, so there are no videos to show.</p>;
  if (!result) {
    return (
      <p class="empty" role="status">
        Loading videos from {channels.length === 1 ? "1 channel" : `${channels.length} channels`}…
      </p>
    );
  }
  const videos = latestVideos(result.videos, showShorts);
  return (
    <>
      {result.failed.length > 0 && (
        <p class="notice" role="status">
          Couldn't load videos from {result.failed.map((channel) => channel.name).join(", ")}.
          <button type="button" class="text-button strong" onClick={() => setAttempt(attempt + 1)}>
            Try again
          </button>
        </p>
      )}
      {videos.length === 0 && result.failed.length < channels.length && (
        <p class="empty">
          {result.videos.length > 0 ? "Only Shorts lately. Turn on Show Shorts to see them." : "No videos yet."}
        </p>
      )}
      <ul class="videos">
        {videos.slice(0, shown).map((video) => (
          <VideoCard key={video.id} video={video} />
        ))}
      </ul>
      {videos.length > shown && (
        <button type="button" class="pill centred" onClick={() => setShown(shown + PAGE_SIZE)}>
          Show more
        </button>
      )}
    </>
  );
}

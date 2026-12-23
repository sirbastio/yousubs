import { useEffect, useState } from "preact/hooks";
import { type FeedResult, type Video, createFeedReader, latestVideos, loadFeeds } from "../feed";
import type { Channel } from "../library";
import { relativeTime, viewCount } from "../wording";
import { ChannelAvatar } from "./channel-avatar";
import { Link } from "./link";

const PAGE_SIZE = 60;

async function fetchFeed(list: string): Promise<string | null> {
  const response = await fetch(`/feeds/videos.xml?${list}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
  return response.text();
}

const readVideos = createFeedReader(fetchFeed);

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
    void loadFeeds(channels, readVideos).then((loaded) => current && setResult(loaded));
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

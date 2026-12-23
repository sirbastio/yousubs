import { useEffect, useRef, useState } from "preact/hooks";
import { readEach } from "../feed";
import type { Channel } from "../library";
import { type LastUpload, keepPlaces, lastUpload, quietChannels, stillFresh } from "../quiet";
import { rememberLastUploads, useYouSubs } from "../state";
import { relativeTime } from "../wording";
import { Channels } from "./channels";
import { NotLoaded, SHOW_EVERY, StillLoading } from "./loading";
import { readVideos } from "./videos";

const withoutFailed = <T,>(results: Record<string, T | null>): Record<string, T> =>
  Object.fromEntries(Object.entries(results).filter((entry): entry is [string, T] => entry[1] !== null));

interface Props {
  channels: Channel[];
  view: string;
  search: string;
}

export function Quiet({ channels, view, search }: Props) {
  const { lastUploads } = useYouSubs();
  const [uploads, setUploads] = useState<Record<string, LastUpload | null>>(() => stillFresh(lastUploads, Date.now()));
  const [attempt, setAttempt] = useState(0);
  const [, sortAgain] = useState({});
  const area = useRef<HTMLDivElement>(null);
  const placed = useRef<string[]>([]);
  const channelIds = channels.map((channel) => channel.id).join();
  const missing = channels.filter(({ id }) => !(id in uploads));

  useEffect(() => {
    if (missing.length === 0) return;
    const leaving = new AbortController();
    const found: Record<string, LastUpload | null> = {};
    const show = () => setUploads((known) => ({ ...known, ...found }));
    const showing = setInterval(show, SHOW_EVERY);
    void readEach(
      missing,
      (channel) => readVideos(channel, true),
      ({ id }, videos) => {
        found[id] = videos && lastUpload(videos, Date.now());
      },
      leaving.signal,
    ).then(() => {
      clearInterval(showing);
      if (!leaving.signal.aborted) show();
      return rememberLastUploads(withoutFailed(found));
    });
    return () => {
      leaving.abort();
      clearInterval(showing);
    };
  }, [channelIds, attempt]);

  if (channels.length === 0) return <Channels channels={channels} view={view} search={search} />;
  const now = Date.now();
  const longestFirst = quietChannels(channels, uploads, now);
  const inUse = area.current?.matches(":hover, :focus-within");
  const quiet = inUse ? keepPlaces(longestFirst, placed.current) : longestFirst;
  placed.current = quiet.map(({ id }) => id);
  const notes = Object.fromEntries(
    quiet.map(({ id, lastUploadAt }) => [
      id,
      lastUploadAt === null ? "No videos" : `Last video ${relativeTime(lastUploadAt, now)}`,
    ]),
  );
  const failed = channels.filter(({ id }) => uploads[id] === null);
  const finished = missing.length === 0;
  const notLoaded = finished && failed.length > 0 && (
    <NotLoaded
      channels={failed}
      onRetry={() => {
        setUploads(withoutFailed(uploads));
        setAttempt(attempt + 1);
      }}
    />
  );
  return (
    <>
      {!finished && <StillLoading loaded={channels.length - missing.length} total={channels.length} />}
      {quiet.length === 0 && notLoaded}
      {!finished && quiet.length === 0 && (
        <p class="empty" role="status">
          Looking for quiet channels…
        </p>
      )}
      {finished && quiet.length === 0 && failed.length < channels.length && (
        <p class="empty">
          {failed.length > 0
            ? "Every other channel has posted in the last 6 months."
            : "Nothing quiet here. Every channel has posted in the last 6 months."}
        </p>
      )}
      {quiet.length > 0 && (
        <div ref={area} onMouseLeave={() => sortAgain({})}>
          <Channels channels={quiet} view={view} search={search} notes={notes} />
        </div>
      )}
      {/* Below the list, so that its arrival doesn't move an Unsubscribe button under the pointer. */}
      {quiet.length > 0 && notLoaded}
    </>
  );
}

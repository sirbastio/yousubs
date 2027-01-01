import { useEffect } from "preact/hooks";
import { readEach } from "../feed";
import { type LastUpload, isInactive, lastUpload, needsReading } from "../inactive";
import type { Channel } from "../library";
import { rememberLastUploads, useYouSubs } from "../state";
import { relativeTime } from "../wording";
import { InactiveIcon } from "./icons";
import { readFeed } from "./videos";

const SAVE_EVERY = 2000;

export function useLastUploads(channels: Channel[]): Record<string, LastUpload> {
  const { lastUploads } = useYouSubs();
  const channelIds = channels.map((channel) => channel.id).join();
  useEffect(() => {
    const unknown = channels.filter(({ id }) => needsReading(lastUploads[id], Date.now()));
    if (unknown.length === 0) return;
    const leaving = new AbortController();
    let found: Record<string, LastUpload> = {};
    const save = () => {
      if (Object.keys(found).length > 0) void rememberLastUploads(found).catch(() => {});
      found = {};
    };
    const saving = setInterval(save, SAVE_EVERY);
    const stop = () => {
      clearInterval(saving);
      save();
    };
    void readEach(unknown, {
      read: (channel) => readFeed(channel, true),
      onRead: ({ id }, { videos }) => {
        found[id] = lastUpload(videos, Date.now());
      },
      signal: leaving.signal,
    }).then(stop);
    return () => {
      leaving.abort();
      stop();
    };
  }, [channelIds]);
  return lastUploads;
}

export function InactiveMark({ last }: { last: LastUpload | undefined }) {
  const now = Date.now();
  if (!last || !isInactive(last, now)) return null;
  const why = last.at === null ? "Inactive: no videos" : `Inactive: last video ${relativeTime(last.at, now)}`;
  return (
    <span class="inactive" role="img" aria-label={why} title={why}>
      <InactiveIcon />
    </span>
  );
}

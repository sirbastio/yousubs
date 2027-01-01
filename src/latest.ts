import type { VideoLength } from "./feed";
import type { Group, Library } from "./library";

export interface ListedVideo extends Pick<VideoLength, "isLive"> {
  id: string;
  channel: string;
}

// When a page of YouTube's was last read, and whether that worked.
export interface LastRead {
  read: number;
  failed: boolean;
}

export interface Latest extends LastRead {
  videos: ListedVideo[];
  seen: Record<string, string[]>;
}

const MARKER_LENGTH = 20;

const newestIds = (videos: { id: string }[]): string[] => videos.slice(0, MARKER_LENGTH).map(({ id }) => id);

export function withList(before: Latest | undefined, groups: Group[], videos: ListedVideo[], read: number): Latest {
  const earlier = before?.videos.length ? before.videos : videos;
  const seen = Object.fromEntries(groups.map(({ id }) => [id, before?.seen[id] ?? newestIds(earlier)]));
  return { read, failed: false, videos, seen };
}

export const withFailure = (before: Latest | undefined, read: number): Latest => ({
  videos: [],
  seen: {},
  ...before,
  read,
  failed: true,
});

const withoutLive = (videos: ListedVideo[]): ListedVideo[] => videos.filter(({ isLive }) => !isLive);

// A live video that is hidden isn't seen, so it still counts as new once it has ended.
export function withSeen(latest: Latest, groupId: string, shown: { id: string }[], showLive = false): Latest {
  const listed = showLive ? latest.videos : withoutLive(latest.videos);
  const hidden = new Set(latest.videos.filter((video) => !listed.includes(video)).map(({ id }) => id));
  const marker = [...new Set([...newestIds(shown.filter(({ id }) => !hidden.has(id))), ...newestIds(listed)])];
  const known = latest.seen[groupId];
  if (latest.videos.length === 0 || (known && marker.every((id) => known.includes(id)))) return latest;
  return { ...latest, seen: { ...latest.seen, [groupId]: marker } };
}

export interface NewVideos {
  count: number;
  atLeast: boolean;
}

export function newVideosIn(
  latest: Latest | undefined,
  library: Library,
  groupIds: string[],
  showLive = false,
): NewVideos {
  const videos = showLive ? (latest?.videos ?? []) : withoutLive(latest?.videos ?? []);
  const found = new Set<string>();
  let atLeast = false;
  for (const groupId of groupIds) {
    const seen = latest?.seen[groupId];
    if (!seen) continue;
    const isSeen = (video: ListedVideo | undefined) => !video || seen.includes(video.id);
    // A live or upcoming video can stay on top of newer ones, so one seen video alone doesn't end the new ones.
    const seenFrom = videos.findIndex((video, at) => isSeen(video) && isSeen(videos[at + 1]));
    const since = seenFrom === -1 ? videos : videos.slice(0, seenFrom);
    const added = since.filter((video) => !isSeen(video) && library.channels[video.channel]?.groupIds.includes(groupId));
    for (const { id } of added) found.add(id);
    // The list ended before anything seen, so there may be more new videos than it holds.
    if (seenFrom === -1 && added.length > 0) atLeast = true;
  }
  return { count: found.size, atLeast };
}

// The one last used on YouTube, because each read of the subscriptions is for the account signed in at the time.
export const lastAccount = (refreshes: Record<string, Pick<LastRead, "read">>): string =>
  Object.entries(refreshes).sort(([, a], [, b]) => b.read - a.read)[0]?.[0] ?? "";

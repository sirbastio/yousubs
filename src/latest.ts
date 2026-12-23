import type { Group, Library } from "./library";

export interface ListedVideo {
  id: string;
  channel: string;
}

export interface Latest {
  read: number;
  failed: boolean;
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

export function withSeen(latest: Latest, groupId: string, shown: { id: string }[]): Latest {
  const marker = [...new Set([...newestIds(shown), ...newestIds(latest.videos)])];
  const known = latest.seen[groupId];
  if (latest.videos.length === 0 || (known && marker.every((id) => known.includes(id)))) return latest;
  return { ...latest, seen: { ...latest.seen, [groupId]: marker } };
}

export function hasNewVideos(latest: Latest | undefined, library: Library, groupId: string): boolean {
  const seen = latest?.seen[groupId];
  if (!seen) return false;
  const lastSeen = latest.videos.findIndex(({ id }) => seen.includes(id));
  const since = lastSeen === -1 ? latest.videos : latest.videos.slice(0, lastSeen);
  return since.some(({ channel }) => library.channels[channel]?.groupIds.includes(groupId));
}

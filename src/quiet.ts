import type { Video } from "./feed";
import type { Channel } from "./library";

export interface LastUpload {
  at: number | null;
  read: number;
}

const DAY = 24 * 60 * 60_000;
const QUIET_AFTER = 183 * DAY;
const REMEMBER_FOR = DAY;

export const lastUpload = (videos: Video[], now: number): LastUpload => ({
  at: videos.length > 0 ? Math.max(...videos.map((video) => video.published)) : null,
  read: now,
});

export const stillFresh = (remembered: Record<string, LastUpload>, now: number): Record<string, LastUpload> =>
  Object.fromEntries(Object.entries(remembered).filter(([, { read }]) => now - read < REMEMBER_FOR));

export function quietChannels(
  channels: Channel[],
  uploads: Record<string, LastUpload | null>,
  now: number,
): (Channel & { lastUploadAt: number | null })[] {
  return channels
    .flatMap((channel) => {
      const last = uploads[channel.id];
      return last && (last.at === null || now - last.at > QUIET_AFTER) ? [{ ...channel, lastUploadAt: last.at }] : [];
    })
    .sort((a, b) => (a.lastUploadAt ?? 0) - (b.lastUploadAt ?? 0));
}

export function keepPlaces<T extends { id: string }>(items: T[], placed: string[]): T[] {
  const place = new Map(placed.map((id, index) => [id, index]));
  const placeOf = ({ id }: T) => place.get(id) ?? placed.length;
  return [...items].sort((a, b) => placeOf(a) - placeOf(b));
}

import type { Video } from "./feed";

export interface LastUpload {
  at: number | null;
  read: number;
}

const DAY = 24 * 60 * 60_000;
const INACTIVE_AFTER = 183 * DAY;
const ASK_AGAIN_AFTER = DAY;

export const lastUpload = (videos: Video[], now: number): LastUpload => ({
  at: videos.length > 0 ? Math.max(...videos.map((video) => video.published)) : null,
  read: now,
});

export const isInactive = ({ at }: LastUpload, now: number): boolean => at === null || now - at > INACTIVE_AFTER;

// An active channel can't become inactive before its last upload is old enough, so nothing needs asking until then.
export const needsReading = (last: LastUpload | undefined, now: number): boolean =>
  !last || (isInactive(last, now) && now - last.read >= ASK_AGAIN_AFTER);

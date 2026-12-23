import { expect, test } from "vitest";
import type { Video } from "../src/feed";
import { type LastUpload, isInactive, lastUpload, needsReading } from "../src/inactive";

const HOUR = 60 * 60_000;
const now = Date.parse("2026-12-23T12:00:00Z");
const on = (date: string, read = now): LastUpload => ({ at: Date.parse(date), read });
const video = (published: number, isShort = false): Video => ({
  id: String(published),
  title: "",
  published,
  views: 0,
  isShort,
  channel: { id: "a", name: "a" },
});

test("a channel is inactive when its last upload is over six months old, or it has none", () => {
  expect(isInactive(on("2026-06-20T12:00:00Z"), now)).toBe(true);
  expect(isInactive(on("2026-07-01T12:00:00Z"), now)).toBe(false);
  expect(isInactive({ at: null, read: now }, now)).toBe(true);
});

test("the last upload is the newest video, Shorts included", () => {
  expect(lastUpload([video(1), video(3, true), video(2)], now)).toEqual({ at: 3, read: now });
  expect(lastUpload([], now)).toEqual({ at: null, read: now });
});

test("an active channel isn't asked about again until it could be inactive, an inactive one after a day", () => {
  expect(needsReading(undefined, now)).toBe(true);
  expect(needsReading(on("2026-12-01T00:00:00Z", now - 20 * 24 * HOUR), now)).toBe(false);
  expect(needsReading(on("2026-06-20T12:00:00Z", now - 100 * 24 * HOUR), now)).toBe(true);
  expect(needsReading(on("2020-01-01T00:00:00Z", now - 23 * HOUR), now)).toBe(false);
  expect(needsReading(on("2020-01-01T00:00:00Z", now - 25 * HOUR), now)).toBe(true);
});

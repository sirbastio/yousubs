import { describe, expect, test } from "vitest";
import type { Video } from "../src/feed";
import { type LastUpload, keepPlaces, lastUpload, quietChannels, stillFresh } from "../src/quiet";

const HOUR = 60 * 60_000;
const now = Date.parse("2026-12-23T12:00:00Z");
const on = (date: string): LastUpload => ({ at: Date.parse(date), read: now });
const channel = (id: string) => ({ id, name: id, subscribedBy: [], groupIds: [] });
const video = (published: number, isShort = false): Video => ({
  id: String(published),
  title: "",
  published,
  views: 0,
  isShort,
  channel: channel("a"),
});

describe("a channel is quiet", () => {
  const quiet = (uploads: Record<string, LastUpload | null>) =>
    quietChannels(Object.keys(uploads).map(channel), uploads, now).map(({ id }) => id);

  test("when its last upload is over six months old", () => {
    expect(quiet({ june: on("2026-06-20T12:00:00Z"), july: on("2026-07-01T12:00:00Z") })).toEqual(["june"]);
  });

  test("when it has no videos, and the longest silent come first", () => {
    const none = { at: null, read: now };
    expect(quiet({ a: on("2025-01-01T00:00:00Z"), b: on("2020-01-01T00:00:00Z"), c: none })).toEqual(["c", "b", "a"]);
  });

  test("but not when its feed failed or hasn't been read", () => {
    expect(quiet({ failed: null })).toEqual([]);
    expect(quietChannels([channel("unread")], {}, now)).toEqual([]);
  });
});

test("the last upload is the newest video, Shorts included", () => {
  expect(lastUpload([video(1), video(3, true), video(2)], now)).toEqual({ at: 3, read: now });
  expect(lastUpload([], now)).toEqual({ at: null, read: now });
});

test("upload times are remembered for a day", () => {
  const recent = { at: 1, read: now - 23 * HOUR };
  expect(stillFresh({ recent, old: { at: 1, read: now - 25 * HOUR } }, now)).toEqual({ recent });
});

test("rows in use keep their places, and new ones join at the end", () => {
  const rows = ["new1", "a", "new2", "b", "c"].map((id) => ({ id }));
  expect(keepPlaces(rows, ["c", "gone", "a", "b"]).map(({ id }) => id)).toEqual(["c", "a", "b", "new1", "new2"]);
});

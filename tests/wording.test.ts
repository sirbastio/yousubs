import { expect, test } from "vitest";
import type { Video } from "../src/feed";
import { newCount, noTrending, noneLately, nothingToShow, relativeTime, spaceUsed, viewCount } from "../src/wording";

const now = Date.parse("2026-12-23T12:00:00Z");

test.each([
  ["2026-12-23T11:59:40Z", "just now"],
  ["2026-12-23T11:15:00Z", "45 min ago"],
  ["2026-12-23T11:00:00Z", "1h ago"],
  ["2026-12-20T12:00:00Z", "3d ago"],
  ["2026-12-05T12:00:00Z", "2w ago"],
  ["2026-10-20T12:00:00Z", "2mo ago"],
  ["2024-12-01T12:00:00Z", "2y ago"],
])("%s reads as %s", (published, words) => {
  expect(relativeTime(Date.parse(published), now)).toBe(words);
});

test.each([
  [0, "0"],
  [1, "1"],
  [999, "999"],
  [5_635_054, "5.6M"],
])("%d views reads as %s", (views, words) => {
  expect(viewCount(views)).toBe(words);
});

test.each([
  [0, 0, "Less than 1% full"],
  [300, 0, "Less than 1% full"],
  [13_000, 13, "13% full"],
  [102_400, 100, "100% full"],
])("%d synced bytes are %d%", (bytes, percent, text) => {
  expect(spaceUsed(bytes, 102_400)).toEqual({ percent, text });
});

test("an empty page says why it is empty", () => {
  const video = (isShort: boolean): Video => ({
    id: "v",
    title: "",
    published: 0,
    views: 0,
    isShort,
    channel: { id: "UCa", name: "A" },
  });
  const [regular, short] = [video(false), video(true)];
  expect(nothingToShow([], [])).toBe("No videos yet.");
  expect(nothingToShow([regular, short], [])).toBe("You've watched everything here.");
  expect(nothingToShow([short], [short])).toMatch(/^Only Shorts lately/);
  expect(nothingToShow([regular, short], [short])).toMatch(/^You've watched everything but the Shorts/);
  expect(nothingToShow([], [], "cats")).toBe("No videos match “cats”.");
  expect(nothingToShow([regular], [], "cats")).toBe("You've watched everything that matches “cats”.");
  expect(nothingToShow([short], [short], "cats")).toMatch(/^Only Shorts match “cats”/);
  const live = () => true;
  expect(nothingToShow([regular], [regular], "", live)).toBe(
    "Only live or upcoming videos lately. Turn on Show live and upcoming in Options to see them.",
  );
  expect(nothingToShow([regular, short], [regular, short], "", live)).toBe(
    "Only Shorts and live or upcoming videos lately. Turn on Show Shorts and Show live and upcoming in Options to see them.",
  );
});

test("a group's empty line of videos says why it is empty", () => {
  const video = (isShort: boolean): Video => ({
    id: "v",
    title: "",
    published: 0,
    views: 0,
    isShort,
    channel: { id: "UCa", name: "A" },
  });
  const [regular, short] = [video(false), video(true)];
  expect(noTrending([], [])).toBe("No videos from the last two weeks.");
  expect(noneLately("cats")).toBe("No videos from the last two weeks match “cats”.");
  expect(noTrending([short], [short])).toBe("Only Shorts lately.");
  expect(noTrending([regular, short], [short])).toBe("You've watched everything here.");
  expect(noTrending([regular, short], [regular, short])).toBe("Only live or upcoming videos left.");
});

test("the number of new videos stays short, and says when there may be more", () => {
  expect(newCount({ count: 3, atLeast: false })).toBe("3");
  expect(newCount({ count: 12, atLeast: true })).toBe("12+");
  expect(newCount({ count: 99, atLeast: false })).toBe("99");
  expect(newCount({ count: 100, atLeast: false })).toBe("99+");
  expect(newCount({ count: 104, atLeast: true })).toBe("99+");
});

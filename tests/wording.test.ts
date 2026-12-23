import { expect, test } from "vitest";
import { relativeTime, viewCount } from "../src/wording";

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

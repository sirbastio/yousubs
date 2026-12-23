import { describe, expect, test } from "vitest";
import { neverRead, readHistory, waitToRead, withLatest } from "../src/watched";

const bar = (startPercent: number) => ({
  thumbnailBottomOverlayViewModel: { progressBar: { thumbnailOverlayProgressBarViewModel: { startPercent } } },
});
const card = (contentId: string, overlays: object[], contentType = "LOCKUP_CONTENT_TYPE_VIDEO") => ({
  lockupViewModel: { contentId, contentType, contentImage: { thumbnailViewModel: { overlays } } },
});

function page(cards: object[], config = `"DATASYNC_ID":"123||"`): string {
  const contents = [{ itemSectionRenderer: { contents: cards } }, { continuationItemRenderer: {} }];
  const data = JSON.stringify({ contents: { tabs: [{ sectionListRenderer: { contents } }] } });
  return `<script>ytcfg.set({${config}});</script><script>var ytInitialData = ${data};</script>`;
}

describe("reading the history page", () => {
  test("finds the videos watched to at least 90%, latest first", () => {
    const cards = [card("whole", [{}, bar(100)]), card("most", [bar(90)]), card("half", [bar(89)]), card("none", [{}])];
    expect(readHistory(page(cards))).toEqual({ account: "123||", ids: ["whole", "most"] });
  });

  test("leaves out anything that isn't a video", () => {
    expect(readHistory(page([card("list", [bar(100)], "LOCKUP_CONTENT_TYPE_PLAYLIST")]))?.ids).toEqual([]);
  });

  test("an empty history can be read, a page without an account can't", () => {
    expect(readHistory(page([]))).toEqual({ account: "123||", ids: [] });
    expect(readHistory(page([card("a", [bar(100)])], ""))).toBeNull();
    expect(readHistory("<html>We're sorry</html>")).toBeNull();
  });
});

describe("the watched videos kept", () => {
  test("build up without repeats, latest first", () => {
    expect(withLatest(["b", "a"], ["c", "b"])).toEqual(["c", "b", "a"]);
  });

  test("stop at 2,000, dropping the oldest", () => {
    const known = Array.from({ length: 2000 }, (_, n) => `v${n}`);
    const kept = withLatest(known, ["new"]);
    expect(kept).toHaveLength(2000);
    expect(kept[0]).toBe("new");
    expect(kept).not.toContain("v1999");
  });
});

test("the history is read at once, then once a minute, and less often after a failure", () => {
  const now = 1_000_000_000;
  const read = now - 20_000;
  expect(waitToRead(neverRead, now)).toBe(0);
  expect(waitToRead({ ...neverRead, read }, now)).toBe(40_000);
  expect(waitToRead({ ...neverRead, read: now - 60_000 }, now)).toBe(0);
  expect(waitToRead({ ...neverRead, read: now - 60_000, failed: true }, now)).toBe(9 * 60_000);
});

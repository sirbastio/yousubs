// @vitest-environment jsdom
import { render } from "preact";
import { expect, test, vi } from "vitest";
import { addToGroup, createGroup, emptyLibrary } from "../src/library";
import { currentState, setState } from "../src/state";
import { GroupsPage } from "../src/ui/groups-page";

test("each group's feeds are read only when its row is near, and nothing is marked as seen", async () => {
  const near: (() => void)[] = [];
  class FakeIntersectionObserver {
    constructor(notice: (entries: { isIntersecting: boolean }[]) => void) {
      near.push(() => notice([{ isIntersecting: true }]));
    }
    observe() {}
    disconnect() {}
  }
  class FakeResizeObserver {
    observe() {}
    disconnect() {}
  }
  const saved: object[] = [];
  const fetched: string[] = [];
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.stubGlobal("chrome", {
    storage: { local: { get: async () => ({}), set: async (items: object) => void saved.push(items) } },
  });
  Object.assign(navigator, { locks: { request: (_name: string, work: () => unknown) => work() } });
  vi.stubGlobal("fetch", async (address: string) => {
    fetched.push(address);
    return new Response('<feed xmlns="http://www.w3.org/2005/Atom"></feed>');
  });
  const groups = [
    { id: "0000000a", name: "Cooking" },
    { id: "0000000b", name: "Music" },
  ];
  const library = addToGroup(
    addToGroup(groups.reduce(createGroup, emptyLibrary), [{ id: "UCcook", name: "Cook" }], "0000000a"),
    [{ id: "UCsong", name: "Song" }],
    "0000000b",
  );
  const latest = { me: { read: 1, failed: false, videos: [{ id: "new", channel: "UCcook" }], seen: { "0000000a": ["old"] } } };
  setState({ library, latest, watched: { me: { ids: [], read: 0, failed: false, off: true } }, account: "me" });

  const page = document.createElement("div");
  render(<GroupsPage />, page);
  await vi.waitFor(() => expect(near).toHaveLength(2));
  expect([...page.querySelectorAll("h2")].map((heading) => heading.textContent?.trim())).toEqual(["Cooking", "Music"]);
  expect(page.querySelectorAll(".side-new")).toHaveLength(1);
  expect(fetched).toEqual([]);

  near[1]!();
  await vi.waitFor(() => expect(page.textContent).toContain("No videos from the last two weeks."));
  expect(fetched).toEqual(["/feeds/videos.xml?channel_id=UCsong"]);
  expect(currentState().latest).toBe(latest);
  expect(saved.some((items) => "latest" in items)).toBe(false);
  render(null, page);
});

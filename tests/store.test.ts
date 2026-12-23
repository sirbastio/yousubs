import { describe, expect, test } from "vitest";
import { addSharedGroup, channelsIn, createGroup, emptyLibrary, importSubscriptions, setGroupIcon, setMembership } from "../src/library";
import { type SyncArea, createStore } from "../src/store";

const size = (key: string, value: unknown) => new TextEncoder().encode(key + JSON.stringify(value)).length;

function fakeSync(totalBytes = 102_400) {
  let items: Record<string, unknown> = {};
  let failure: string | null = null;
  const writes: string[][] = [];
  const area: SyncArea = {
    get: async () => structuredClone(items),
    set: async (changes) => {
      if (failure) throw new Error(failure);
      const next = { ...items, ...structuredClone(changes) };
      const sizes = Object.entries(next).map(([key, value]) => size(key, value));
      if (sizes.some((bytes) => bytes > 8192)) throw new Error("Resource::kQuotaBytesPerItem quota exceeded");
      if (sizes.reduce((a, b) => a + b, 0) > totalBytes) throw new Error("Resource::kQuotaBytes quota exceeded");
      items = next;
      writes.push(Object.keys(changes));
    },
  };
  return {
    area,
    writes,
    put: (changes: Record<string, unknown>) => (items = { ...items, ...changes }),
    failWith: (message: string | null) => (failure = message),
  };
}

const manyChannels = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `UC${String(i).padStart(22, "0")}`, name: `Channel number ${i}` }));

describe("saving", () => {
  test("what is saved is what is loaded", async () => {
    const { area } = fakeSync();
    await createStore(area).update((library) => {
      const grouped = createGroup(library, { id: "tech", name: "Tech & “más”" });
      const imported = importSubscriptions(grouped, "a1b2c3d4", manyChannels(3), true);
      return setMembership(imported, manyChannels(1)[0]!, "tech", true);
    });
    const library = await createStore(area).load();
    expect(library.groups).toEqual([{ id: "tech", name: "Tech & “más”" }]);
    expect(channelsIn(library, "tech").map((c) => c.name)).toEqual(["Channel number 0"]);
    expect(channelsIn(library, "ungrouped").map((c) => [c.name, c.subscribedBy])).toEqual([
      ["Channel number 1", ["a1b2c3d4"]],
      ["Channel number 2", ["a1b2c3d4"]],
    ]);
  });

  test("a group's icon is saved, and groups saved before icons still load", async () => {
    const { area, put } = fakeSync();
    put({ groups: [["old", "Old"], ["tech", "Tech"]] });
    const store = createStore(area);
    await store.update((library) => setGroupIcon(library, "tech", "from-a-newer-version"));
    expect((await store.load()).groups).toStrictEqual([
      { id: "old", name: "Old" },
      { id: "tech", name: "Tech", icon: "from-a-newer-version" },
    ]);
    expect((await area.get()).groups).toEqual([["old", "Old"], ["tech", "Tech", "from-a-newer-version"]]);
  });

  test("a thousand channels fit in Chrome's limits", async () => {
    const { area } = fakeSync();
    const store = createStore(area);
    await store.update((library) => importSubscriptions(library, "a1b2c3d4", manyChannels(1000), true));
    expect(channelsIn(await store.load(), "ungrouped")).toHaveLength(1000);
  });

  test("removed channels stay removed", async () => {
    const { area } = fakeSync();
    const store = createStore(area);
    await store.update((library) => importSubscriptions(library, "a1b2c3d4", manyChannels(5), true));
    await store.update(() => emptyLibrary);
    expect(await store.load()).toEqual(emptyLibrary);
  });

  test("a channel an older version hid comes back with the next import", async () => {
    const { area, put } = fakeSync();
    const store = createStore(area);
    const subscribed = manyChannels(2);
    await store.update((library) => importSubscriptions(library, "a1b2c3d4", subscribed, true));
    const items = await area.get();
    const key = Object.keys(items).find((name) => subscribed[0]!.id in Object(items[name]))!;
    put({ [key]: { ...(items[key] as object), [subscribed[0]!.id]: ["", "a1b2c3d4"] } });
    expect(channelsIn(await store.load(), "ungrouped").map((c) => c.name)).toEqual(["Channel number 1"]);
    await store.update((library) => importSubscriptions(library, "a1b2c3d4", subscribed, true));
    expect(channelsIn(await store.load(), "ungrouped")).toHaveLength(2);
  });

  test("two changes at once are both kept", async () => {
    const { area } = fakeSync();
    const store = createStore(area);
    await Promise.all([
      store.update((library) => createGroup(library, { id: "a", name: "A" })),
      store.update((library) => createGroup(library, { id: "b", name: "B" })),
    ]);
    expect((await store.load()).groups.map((g) => g.name)).toEqual(["A", "B"]);
  });
});

test("only what changed is written, so other computers' changes aren't overwritten", async () => {
  const { area, writes } = fakeSync();
  const store = createStore(area);
  await store.update((library) => importSubscriptions(library, "a1b2c3d4", manyChannels(300), true));
  await store.update((library) => createGroup(library, { id: "a", name: "A" }));
  await store.update((library) => library);
  expect(writes.slice(1)).toEqual([["groups"]]);
});

describe("when saving fails", () => {
  test("later changes still work", async () => {
    const { area, failWith } = fakeSync();
    const store = createStore(area);
    failWith("Something else");
    const failed = store.update((library) => createGroup(library, { id: "a", name: "A" }));
    await expect(failed).rejects.toThrow();
    failWith(null);
    await store.update((library) => createGroup(library, { id: "b", name: "B" }));
    expect((await store.load()).groups.map((g) => g.name)).toEqual(["B"]);
  });

  test("a full store says so and keeps what was there", async () => {
    const { area } = fakeSync(1500);
    const store = createStore(area);
    await store.update((library) => createGroup(library, { id: "tech", name: "Tech" }));
    const tooMuch = store.update((library) => importSubscriptions(library, "a1b2c3d4", manyChannels(200), true));
    await expect(tooMuch).rejects.toThrow(/storage is full/i);
    const library = await store.load();
    expect(library.groups.map((g) => g.name)).toEqual(["Tech"]);
    expect(channelsIn(library, "ungrouped")).toEqual([]);
  });

  test("a shared group that doesn't fit is not added at all", async () => {
    const { area } = fakeSync(1500);
    const store = createStore(area);
    await store.update((library) => setMembership(createGroup(library, { id: "a", name: "A" }), manyChannels(1)[0]!, "a", true));
    const before = await area.get();
    const tooMuch = store.update((library) => addSharedGroup(library, { id: "b", name: "B" }, manyChannels(200)));
    await expect(tooMuch).rejects.toThrow(/storage is full/i);
    expect(await area.get()).toEqual(before);
  });

  test.each([
    ["This request exceeds the MAX_WRITE_OPERATIONS_PER_MINUTE quota.", /wait a minute/i],
    ["Extension context invalidated.", /reload this page/i],
    ["Something else", /couldn't save/i],
  ])("%s", async (chromeMessage, shown) => {
    const { area, failWith } = fakeSync();
    failWith(chromeMessage);
    const change = createStore(area).update((library) => createGroup(library, { id: "a", name: "A" }));
    await expect(change).rejects.toThrow(shown);
  });
});

describe("loading data from another computer", () => {
  test("a channel whose group no longer exists shows in Ungrouped", async () => {
    const { area, put } = fakeSync();
    const store = createStore(area);
    await store.update((library) =>
      setMembership(createGroup(library, { id: "tech", name: "Tech" }), manyChannels(1)[0]!, "tech", true),
    );
    put({ groups: [] });
    expect(channelsIn(await store.load(), "ungrouped").map((c) => c.name)).toEqual(["Channel number 0"]);
  });

  test("a channel that arrives before its group is in the group once that arrives", async () => {
    const { area, put } = fakeSync();
    const store = createStore(area);
    await store.update((library) =>
      setMembership(createGroup(library, { id: "tech", name: "Tech" }), manyChannels(1)[0]!, "tech", true),
    );
    put({ groups: [] });
    await store.update((library) => importSubscriptions(library, "a1b2c3d4", manyChannels(200), true));
    put({ groups: [["tech", "Tech"]] });
    expect(channelsIn(await store.load(), "tech").map((c) => c.name)).toEqual(["Channel number 0"]);
  });

  test("entries it can't read are skipped", async () => {
    const { area, put } = fakeSync();
    put({ groups: [["a", "A"], ["broken"], 7], c0: { UCx: ["Good", ""], UCy: "bad" }, c1: null });
    const library = await createStore(area).load();
    expect(library.groups).toEqual([{ id: "a", name: "A" }]);
    expect(Object.keys(library.channels)).toEqual(["UCx"]);
  });
});

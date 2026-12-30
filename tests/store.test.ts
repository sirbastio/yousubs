import { describe, expect, test } from "vitest";
import { type Library, addSharedGroup, addToGroup, channelsIn, createGroup, emptyLibrary, importSubscriptions, setGroupIcon, setMembership } from "../src/library";
import { type Area, type Store, createStore as createStoreIn } from "../src/store";

function fakeLocal(): Area {
  let items: Record<string, unknown> = {};
  return {
    get: async () => structuredClone(items),
    set: async (changes) => void (items = { ...items, ...structuredClone(changes) }),
  };
}

// Each sync area belongs to one computer here, unless a test gives another local area.
const computers = new WeakMap<Area, Area>();
function createStore(sync: Area, local = computers.get(sync) ?? fakeLocal()) {
  if (!computers.has(sync)) computers.set(sync, local);
  return createStoreIn(sync, local);
}

const size = (key: string, value: unknown) => new TextEncoder().encode(key + JSON.stringify(value)).length;

function fakeSync(totalBytes = 102_400) {
  let items: Record<string, unknown> = {};
  let failure: string | null = null;
  const writes: string[][] = [];
  const area: Area = {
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

  test("a thousand grouped channels fit in Chrome's limits", async () => {
    const { area } = fakeSync();
    const store = createStore(area);
    await store.update((library) => {
      const subscribed = importSubscriptions(library, "a1b2c3d4", manyChannels(1000), true);
      return addToGroup(createGroup(subscribed, { id: "177c8b1b", name: "Tech" }), manyChannels(1000), "177c8b1b");
    });
    expect(channelsIn(await store.load(), "177c8b1b")).toHaveLength(1000);
  });

  test("removed channels stay removed", async () => {
    const { area } = fakeSync();
    const store = createStore(area);
    await store.update((library) => importSubscriptions(library, "a1b2c3d4", manyChannels(5), true));
    await store.update(() => emptyLibrary);
    expect(await store.load()).toEqual(emptyLibrary);
  });

  test("a channel an older version hid is there again", async () => {
    const { area, put } = fakeSync();
    const store = createStore(area);
    const subscribed = manyChannels(2);
    await store.update((library) => importSubscriptions(library, "a1b2c3d4", subscribed, true));
    const items = await area.get();
    expect(items).toEqual({});
    put({ c0: { [subscribed[0]!.id]: ["", "a1b2c3d4"] } });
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
  await store.update((library) => addToGroup(createGroup(library, { id: "a", name: "A" }), manyChannels(300), "a"));
  await store.update((library) => createGroup(library, { id: "b", name: "B" }));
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
    await store.update((library) => importSubscriptions(library, "a1b2c3d4", manyChannels(200), true));
    const tooMuch = store.update((library) => addToGroup(library, manyChannels(200), "tech"));
    await expect(tooMuch).rejects.toThrow(/storage is full/i);
    const library = await store.load();
    expect(channelsIn(library, "tech")).toEqual([]);
    expect(channelsIn(library, "ungrouped")).toHaveLength(200);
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

describe("subscriptions in no group", () => {
  const subscribe = (count: number) => (library: Library) =>
    importSubscriptions(library, "a1b2c3d4", manyChannels(count), true);
  const names = async (store: Store, view: string) => channelsIn(await store.load(), view).map((c) => c.name);

  test("stay on this computer, and a channel is synced only while it is in a group", async () => {
    const { area, writes } = fakeSync();
    const store = createStore(area);
    await store.update(subscribe(200));
    expect(writes).toEqual([]);
    await store.update((library) => createGroup(library, { id: "a", name: "A" }));
    await store.update((library) => setMembership(library, manyChannels(1)[0]!, "a", true));
    expect(JSON.stringify(await area.get()).match(/Channel number/g)).toHaveLength(1);
    expect(await names(store, "ungrouped")).toHaveLength(199);
    await store.update((library) => setMembership(library, manyChannels(1)[0]!, "a", false));
    expect(JSON.stringify(await area.get())).not.toContain("Channel number");
    expect(await names(store, "ungrouped")).toHaveLength(200);
  });

  test("move here from where an older version synced them", async () => {
    const { area, put } = fakeSync();
    const [first, second] = manyChannels(2);
    put({ groups: [["a", "A"]], c0: { [first!.id]: ["One", "a1b2c3d4"] }, c1: { [second!.id]: ["Two", "a1b2c3d4", "a"] } });
    const store = createStore(area);
    expect(await names(store, "ungrouped")).toEqual(["One"]);
    await store.update((library) => library);
    expect(JSON.stringify(await area.get())).not.toContain("One");
    expect(await names(store, "ungrouped")).toEqual(["One"]);
    expect(await names(store, "a")).toEqual(["Two"]);
  });

  test("a channel grouped on another computer is in that group here", async () => {
    const { area } = fakeSync();
    const here = createStoreIn(area, fakeLocal());
    const there = createStoreIn(area, fakeLocal());
    await here.update(subscribe(2));
    await there.update(subscribe(2));
    await there.update((library) => setMembership(createGroup(library, { id: "a", name: "A" }), manyChannels(1)[0]!, "a", true));
    expect(await names(here, "a")).toEqual(["Channel number 0"]);
    expect(await names(here, "ungrouped")).toEqual(["Channel number 1"]);
  });
});

import { describe, expect, test } from "vitest";
import { importGroups, readBackup, whatWasAdded, writeBackup } from "../src/backup";
import { type Library, addToGroup, channelsIn, createGroup, emptyLibrary, importSubscriptions, renameGroup } from "../src/library";
import { createStore } from "../src/store";

const mkbhd = { id: "UCBJycsmduvYEL83R_U4JriQ", name: "Marques Brownlee" };
const kurzgesagt = { id: "UCsXVk37bltHxD1rDPwtNM8Q", name: "Kurzgesagt – In a Nutshell 🦆" };
const ted = { id: "UCAuUUnT6oDeKwE6v1NGQxug", name: "TED" };
const tech = { id: "177c8b1b", name: "Tech & “más”", icon: "tech" };
const science = { id: "a0b1c2d3", name: "Science" };
const empty = { id: "00000000", name: "Empty", icon: "from-a-newer-version" };

const withGroup = (library: Library, group: typeof science, ...channels: (typeof ted)[]) =>
  addToGroup(createGroup(library, group), channels, group.id);
const subscribed = importSubscriptions(emptyLibrary, "a1b2c3d4", [mkbhd, ted], true);
const full = createGroup(withGroup(withGroup(subscribed, tech, mkbhd, kurzgesagt), science, kurzgesagt), empty);

const read = (text: string) => readBackup(new Blob([text]));
const restore = async (library: Library, from: Library) => importGroups(library, await read(writeBackup(from)));
const shown = (library: Library) =>
  library.groups.map((group) => [group, channelsIn(library, group.id).map(({ id, name }) => ({ id, name }))]);

describe("a backup", () => {
  test("brings back every group, in order, with its icon and channels", async () => {
    const restored = await restore(emptyLibrary, full);
    expect(shown(restored)).toStrictEqual(shown(full));
    expect(restored.groups).toStrictEqual([tech, science, empty]);
    expect(whatWasAdded(emptyLibrary, restored)).toBe("Added 3 groups.");
  });

  test("holds nothing about the account, or channels in no group", () => {
    expect(JSON.parse(writeBackup(full))).toEqual({
      format: "yousubs-groups",
      version: 1,
      groups: [
        { ...tech, channels: { [mkbhd.id]: mkbhd.name, [kurzgesagt.id]: kurzgesagt.name } },
        { ...science, channels: { [kurzgesagt.id]: kurzgesagt.name } },
        { ...empty, channels: {} },
      ],
    });
  });

  test("still works when a channel's name is too long or can't be seen", async () => {
    const odd = withGroup(emptyLibrary, science, { ...ted, name: "x".repeat(150) }, { ...mkbhd, name: "\u200b" });
    const { channels } = await restore(emptyLibrary, odd);
    expect([channels[ted.id]?.name, channels[mkbhd.id]?.name]).toEqual(["x".repeat(100), mkbhd.id]);
  });
});

describe("importing into groups that are already there", () => {
  test("the same file adds nothing the second time", async () => {
    const again = await restore(full, full);
    expect(again).toStrictEqual(full);
    expect(whatWasAdded(full, again)).toMatch(/nothing to add/i);
  });

  test("a group with the same ID keeps its new name, icon, place and channels", async () => {
    const now = withGroup(renameGroup(withGroup(emptyLibrary, science, ted), science.id, "Physics"), tech);
    const next = await restore(now, full);
    expect(next.groups).toStrictEqual([{ ...science, name: "Physics" }, tech, empty]);
    expect(channelsIn(next, science.id).map(({ name }) => name)).toEqual([kurzgesagt.name, "TED"]);
    expect(whatWasAdded(now, next)).toBe("Added 1 group, and 2 channels to groups you already had.");
  });

  test("a group with the same name is the same group", async () => {
    const now = withGroup(emptyLibrary, { id: "99999999", name: "SCIENCE" }, ted);
    const next = await restore(now, withGroup(emptyLibrary, science, kurzgesagt));
    expect(next.groups).toEqual(now.groups);
    expect(channelsIn(next, "99999999")).toHaveLength(2);
    expect(whatWasAdded(now, next)).toBe("Added 1 channel to groups you already had.");
  });

  test("two groups in the file never become one", async () => {
    const now = renameGroup(withGroup(emptyLibrary, tech), tech.id, "Science");
    const next = await restore(now, full);
    expect(next.groups.map(({ name }) => name)).toEqual(["Science", "Science 2", "Empty"]);
    expect(await restore(next, full)).toStrictEqual(next);
  });

  test("a known channel keeps its name and subscription, and a new one isn't subscribed to", async () => {
    const now = importSubscriptions(emptyLibrary, "a1b2c3d4", [{ ...mkbhd, name: "MKBHD" }], true);
    const { channels } = await restore(now, full);
    expect(channels[mkbhd.id]).toEqual({ id: mkbhd.id, name: "MKBHD", subscribedBy: ["a1b2c3d4"], groupIds: [tech.id] });
    expect(channels[kurzgesagt.id]?.subscribedBy).toEqual([]);
  });
});

describe("a file that is refused", () => {
  const group = { ...science, channels: { [ted.id]: "TED" } };
  const file = (groups: unknown, more = {}) => JSON.stringify({ format: "yousubs-groups", version: 1, groups, ...more });

  test("the same file without a fault does work", async () => {
    expect(await read(file([group]))).toEqual([{ ...science, channels: [ted] }]);
  });

  test.each([
    ["empty", ""],
    ["not JSON", "hello"],
    ["cut short", file([group]).slice(0, -5)],
    ["nothing", "null"],
    ["a list", "[]"],
    ["something else", '{"groups":[]}'],
    ["no version", file([group], { version: undefined })],
    ["an unknown version", file([group], { version: "1" })],
    ["no groups", file(undefined)],
    ["groups that aren't a list", file({ 0: group })],
    ["too many groups", file(Array(1001).fill(group))],
    ["too big", file([group]) + " ".repeat(5_000_000)],
    ["a group that is nothing", file([group, null])],
    ["no group ID", file([{ ...group, id: undefined }])],
    ["a group ID with a meaning", file([{ ...group, id: "ungrouped" }])],
    ["a group ID followed by a new line", file([{ ...group, id: `${science.id}\n` }])],
    ["a group name nobody can see", file([{ ...group, name: "\u200b " }])],
    ["a group name that is too long", file([{ ...group, name: "x".repeat(51) }])],
    ["an icon that isn't text", file([{ ...group, icon: { x: 1 } }])],
    ["an icon that isn't a key", file([{ ...group, icon: "<svg>" }])],
    ["channels in a list", file([{ ...group, channels: [ted] }])],
    ["no channels", file([{ ...group, channels: undefined }])],
    ["a channel ID that is wrong", file([group, { ...group, channels: { "../watch": "TED" } }])],
    ["__proto__ as a channel", `{"format":"yousubs-groups","version":1,"groups":[{"id":"a0b1c2d3","name":"A","channels":{"__proto__":"A"}}]}`],
    ["a channel name that isn't text", file([{ ...group, channels: { [ted.id]: 7 } }])],
    ["a channel name that is too long", file([{ ...group, channels: { [ted.id]: "x".repeat(101) } }])],
  ])("%s", async (_, text) => {
    await expect(read(text)).rejects.toThrow(/isn't a YouSubs backup/);
  });

  test("not UTF-8", async () => {
    const bytes = Buffer.from(file([{ ...group, name: "é" }]), "latin1");
    await expect(readBackup(new Blob([bytes]))).rejects.toThrow(/isn't a YouSubs backup/);
  });

  test("a newer version says to update", async () => {
    await expect(read(file({}, { version: 2 }))).rejects.toThrow(/newer version/);
  });
});

test("characters that hide or reorder text are dropped, and HTML stays plain text", async () => {
  const text = writeBackup(withGroup(emptyLibrary, { ...science, name: "<b>Te\u202ech</b>" }, ted));
  expect((await read(text))[0]?.name).toBe("<b>Tech</b>");
});

test("when storage is full, nothing is imported", async () => {
  const area = (fits: (items: object) => boolean) => {
    let items: Record<string, unknown> = {};
    return {
      get: async () => structuredClone(items),
      set: async (changes: Record<string, unknown>) => {
        const next = { ...items, ...changes };
        if (!fits(next)) throw new Error("Resource::kQuotaBytes quota exceeded");
        items = next;
      },
    };
  };
  const sync = area((items) => JSON.stringify(items).length < 1500);
  const local = area(() => true);
  const store = createStore(sync, local);
  await store.update(() => withGroup(subscribed, science, ted));
  const before = [await sync.get(), await local.get()];
  const channels = Array.from({ length: 200 }, (_, i) => ({ id: `UC${String(i).padStart(22, "0")}`, name: `Channel ${i}` }));
  const groups = await read(writeBackup(withGroup(full, { id: "bbbbbbbb", name: "Big" }, ...channels, mkbhd)));
  await expect(store.update((library) => importGroups(library, groups))).rejects.toThrow(/storage is full/i);
  expect([await sync.get(), await local.get()]).toEqual(before);
});

import { describe, expect, test } from "vitest";
import {
  type Library,
  UNGROUPED,
  addSharedGroup,
  addToGroup,
  channelsIn,
  createGroup,
  deleteGroup,
  emptyLibrary,
  groupNameProblem,
  groupsOf,
  moveGroup,
  importSubscriptions,
  endSubscriptions,
  removeChannels,
  renameGroup,
  setGroupIcon,
  setMembership,
  shiftGroup,
  stillUnsubscribed,
  unsubscribedSince,
} from "../src/library";

const mkbhd = { id: "UCBJycsmduvYEL83R_U4JriQ", name: "Marques Brownlee" };
const veritasium = { id: "UCHnyfMqiRRG1u-2MsSQLbXA", name: "Veritasium" };
const names = (library: Library, view: string) => channelsIn(library, view).map((c) => c.name);

const mine = "account-1";
const other = "account-2";
const imported = (account: string, ...channels: (typeof mkbhd)[]) =>
  importSubscriptions(emptyLibrary, account, channels, true);

const withGroups = () =>
  createGroup(createGroup(emptyLibrary, { id: "tech", name: "Tech" }), { id: "fav", name: "Favourites" });

test("a channel stays in Ungrouped while its groups are being chosen", () => {
  const library = setMembership({ ...imported(mine, mkbhd, veritasium), groups: withGroups().groups }, mkbhd, "tech", true);
  const shown = (view: string, choosingFor?: string) => channelsIn(library, view, choosingFor).map(({ name }) => name);
  expect(shown(UNGROUPED, mkbhd.id)).toEqual([mkbhd.name, veritasium.name]);
  expect(shown(UNGROUPED)).toEqual([veritasium.name]);
  expect(shown("fav", mkbhd.id)).toEqual([]);
});

describe("the order of groups", () => {
  const ordered = (ids: string) =>
    [...ids].reduce((library, id) => createGroup(library, { id, name: `Group ${id}`, icon: "star" }), emptyLibrary);
  const order = (library: Library) => library.groups.map(({ id }) => id).join("");

  test("a group moves in front of the ones that follow it", () => {
    expect(order(moveGroup(ordered("abcd"), "a", ["c", "d"]))).toBe("bacd");
    expect(order(moveGroup(ordered("abcd"), "d", ["a", "b", "c"]))).toBe("dabc");
    expect(order(moveGroup(ordered("abcd"), "b", []))).toBe("acdb");
  });

  test("a move keeps the group's name and icon, and every channel", () => {
    const library = setMembership(ordered("ab"), mkbhd, "a", true);
    const moved = moveGroup(library, "a", []);
    expect(moved.groups).toEqual([library.groups[1], library.groups[0]]);
    expect(moved.channels).toEqual(library.channels);
  });

  test("a move fits in with groups another computer added, deleted or reordered meanwhile", () => {
    expect(order(moveGroup(ordered("abdx"), "a", ["c", "d"]))).toBe("badx");
    expect(order(moveGroup(ordered("dcba"), "a", ["c", "d"]))).toBe("dacb");
    expect(order(moveGroup(ordered("abx"), "a", ["c", "d"]))).toBe("bxa");
    expect(order(moveGroup(ordered("bcd"), "a", ["c", "d"]))).toBe("bcd");
  });

  test("a group shifts one place, and stays put at either end", () => {
    expect(order(shiftGroup(ordered("abc"), "b", -1))).toBe("bac");
    expect(order(shiftGroup(ordered("abc"), "b", 1))).toBe("acb");
    expect(order(shiftGroup(ordered("abc"), "a", -1))).toBe("abc");
    expect(order(shiftGroup(ordered("abc"), "c", 1))).toBe("abc");
    expect(order(shiftGroup(ordered("abc"), "x", 1))).toBe("abc");
  });
});

describe("groups", () => {
  test("a channel can be in several groups at once", () => {
    let library = setMembership(withGroups(), mkbhd, "tech", true);
    library = setMembership(library, mkbhd, "fav", true);
    expect(names(library, "tech")).toEqual(["Marques Brownlee"]);
    expect(names(library, "fav")).toEqual(["Marques Brownlee"]);
    expect(names(library, "ungrouped")).toEqual([]);
  });

  test("adding a channel to a group it is already in changes nothing", () => {
    const once = setMembership(withGroups(), mkbhd, "tech", true);
    expect(groupsOf(setMembership(once, mkbhd, "tech", true), mkbhd.id).map((g) => g.name)).toEqual(["Tech"]);
  });

  test("a channel that changed its name is shown with the new one", () => {
    const before = setMembership(withGroups(), mkbhd, "tech", true);
    expect(names(setMembership(before, { ...mkbhd, name: "MKBHD" }, "fav", true), "tech")).toEqual(["MKBHD"]);
  });

  test("a subscription taken out of its last group goes back to Ungrouped", () => {
    let library = importSubscriptions(withGroups(), mine, [mkbhd], true);
    library = setMembership(library, mkbhd, "tech", true);
    library = setMembership(library, mkbhd, "tech", false);
    expect(names(library, "tech")).toEqual([]);
    expect(names(library, "ungrouped")).toEqual(["Marques Brownlee"]);
  });

  test("a channel not subscribed to goes when it leaves its last group", () => {
    let library = setMembership(withGroups(), mkbhd, "tech", true);
    library = setMembership(library, mkbhd, "fav", true);
    library = setMembership(library, mkbhd, "tech", false);
    expect(names(library, "fav")).toEqual(["Marques Brownlee"]);
    library = setMembership(library, mkbhd, "fav", false);
    expect(library.channels).toEqual({});
  });

  test("deleting a group sends only its otherwise ungrouped subscriptions to Ungrouped", () => {
    let library = importSubscriptions(withGroups(), mine, [mkbhd, veritasium], true);
    library = setMembership(library, mkbhd, "tech", true);
    library = setMembership(library, veritasium, "tech", true);
    library = setMembership(library, veritasium, "fav", true);
    library = setMembership(library, { id: "3", name: "Not subscribed" }, "tech", true);
    library = deleteGroup(library, "tech");
    expect(library.groups.map((g) => g.name)).toEqual(["Favourites"]);
    expect(names(library, "ungrouped")).toEqual(["Marques Brownlee"]);
    expect(names(library, "fav")).toEqual(["Veritasium"]);
    expect(library.channels["3"]).toBeUndefined();
  });

  test("several channels join a group together and keep the groups they had", () => {
    let library = importSubscriptions(withGroups(), mine, [mkbhd, veritasium], true);
    library = setMembership(library, mkbhd, "fav", true);
    library = addToGroup(library, [mkbhd, veritasium], "tech");
    expect(names(library, "tech")).toEqual(["Marques Brownlee", "Veritasium"]);
    expect(names(library, "fav")).toEqual(["Marques Brownlee"]);
    expect(names(library, "ungrouped")).toEqual([]);
    expect(library.channels[veritasium.id]?.subscribedBy).toEqual([mine]);
  });

  test("renaming keeps the channels", () => {
    let library = setMembership(withGroups(), mkbhd, "tech", true);
    library = renameGroup(library, "tech", "  Gadgets ");
    expect(library.groups.map((g) => g.name)).toEqual(["Gadgets", "Favourites"]);
    expect(names(library, "tech")).toEqual(["Marques Brownlee"]);
  });

  test("a group's icon can be changed, survives a rename, and can go back to the folder", () => {
    let library = setGroupIcon(withGroups(), "tech", "computer");
    library = renameGroup(library, "tech", "Gadgets");
    expect(library.groups).toEqual([
      { id: "tech", name: "Gadgets", icon: "computer" },
      { id: "fav", name: "Favourites" },
    ]);
    expect(setGroupIcon(library, "tech").groups[0]).toStrictEqual({ id: "tech", name: "Gadgets" });
  });

  test("a group name must be present, short, unique and not Ungrouped", () => {
    const library = withGroups();
    expect(groupNameProblem(library, "  ")).toMatch(/name/i);
    expect(groupNameProblem(library, "\u200b")).toMatch(/name/i);
    expect(groupNameProblem(library, "🎬")).toBeNull();
    expect(groupNameProblem(library, "x".repeat(51))).toMatch(/50/);
    expect(groupNameProblem(library, "x".repeat(50))).toBeNull();
    expect(groupNameProblem(library, "tech ")).toMatch(/already/i);
    expect(groupNameProblem(library, "ungrouped")).toMatch(/already/i);
    expect(groupNameProblem(library, "Tech", "tech")).toBeNull();
    expect(groupNameProblem(library, "Music")).toBeNull();
  });

  test("a removed channel is gone from every view", () => {
    const library = removeChannels(setMembership(withGroups(), mkbhd, "tech", true), [mkbhd.id]);
    expect(names(library, "tech")).toEqual([]);
    expect(names(library, "ungrouped")).toEqual([]);
  });

  test("an ungrouped channel goes at once when it is unsubscribed from here", () => {
    const library = endSubscriptions(imported(mine, mkbhd, veritasium), mine, [mkbhd.id]);
    expect(names(library, "ungrouped")).toEqual(["Veritasium"]);
  });

  test("a channel another account subscribes to stays when this one unsubscribes", () => {
    let library = importSubscriptions(imported(mine, mkbhd), other, [mkbhd], true);
    library = endSubscriptions(library, mine, [mkbhd.id]);
    expect(library.channels[mkbhd.id]?.subscribedBy).toEqual([other]);
  });

  test("channels are listed by name, ignoring case", () => {
    let library = emptyLibrary;
    library = importSubscriptions(library, mine, [
      { id: "1", name: "zebra" },
      { id: "2", name: "Apple" },
      { id: "3", name: "banana" },
    ], true);
    expect(names(library, "ungrouped")).toEqual(["Apple", "banana", "zebra"]);
  });
});

describe("importing subscriptions", () => {
  test("new channels land in Ungrouped and existing groups are untouched", () => {
    const before = setMembership(withGroups(), mkbhd, "tech", true);
    const after = importSubscriptions(before, mine, [mkbhd, veritasium], true);
    expect(names(after, "tech")).toEqual(["Marques Brownlee"]);
    expect(names(after, "ungrouped")).toEqual(["Veritasium"]);
  });

  const grouped = (library: Library, ...channels: (typeof mkbhd)[]) =>
    channels.reduce((all, channel) => setMembership(all, channel, "tech", true), library);
  const gone = (library: Library, account: string, ...listed: (typeof mkbhd)[]) =>
    unsubscribedSince(library, account, listed).map((channel) => channel.name);

  test("an ungrouped channel goes when it is unsubscribed from", () => {
    const library = importSubscriptions(imported(mine, mkbhd, veritasium), mine, [mkbhd], true);
    expect(names(library, "ungrouped")).toEqual(["Marques Brownlee"]);
    expect(gone(library, mine, mkbhd)).toEqual([]);
  });

  test("a grouped channel that is unsubscribed from is asked about, not removed", () => {
    const before = grouped(importSubscriptions(withGroups(), mine, [mkbhd, veritasium], true), veritasium);
    const library = importSubscriptions(before, mine, [mkbhd], true);
    expect(gone(library, mine, mkbhd)).toEqual(["Veritasium"]);
    expect(names(library, "tech")).toEqual(["Veritasium"]);
  });

  test("a grouped channel that was never subscribed to is left alone", () => {
    const library = importSubscriptions(grouped(withGroups(), veritasium), mine, [mkbhd], true);
    expect(names(library, "tech")).toEqual(["Veritasium"]);
    expect(gone(library, mine, mkbhd)).toEqual([]);
  });

  test("a kept channel is not asked about again until it is subscribed to again", () => {
    let library = grouped(importSubscriptions(withGroups(), mine, [mkbhd, veritasium], true), veritasium);
    library = endSubscriptions(library, mine, [veritasium.id]);
    expect(gone(library, mine, mkbhd)).toEqual([]);
    library = importSubscriptions(library, mine, [mkbhd, veritasium], true);
    expect(gone(library, mine, mkbhd)).toEqual(["Veritasium"]);
  });

  test("an unsubscribed channel waits for an answer until it is kept or removed", () => {
    const library = grouped(importSubscriptions(withGroups(), mine, [mkbhd, veritasium], true), veritasium);
    const waiting = (after: Library) => stillUnsubscribed(after, mine, [veritasium.id]).map((c) => c.name);
    expect(waiting(library)).toEqual(["Veritasium"]);
    expect(waiting(endSubscriptions(library, mine, [veritasium.id]))).toEqual([]);
    expect(waiting(removeChannels(library, [veritasium.id]))).toEqual([]);
  });

  test("a second account's list never touches the first account's channels", () => {
    const library = importSubscriptions(imported(mine, mkbhd), other, [veritasium], true);
    expect(names(library, "ungrouped")).toEqual(["Marques Brownlee", "Veritasium"]);
    expect(gone(library, other, veritasium)).toEqual([]);
  });

  test("a channel another account still subscribes to stays, without asking", () => {
    let library = importSubscriptions(imported(mine, mkbhd), other, [mkbhd], true);
    library = importSubscriptions(library, other, [], true);
    expect(names(library, "ungrouped")).toEqual(["Marques Brownlee"]);
    expect(gone(library, other)).toEqual([]);
    expect(names(importSubscriptions(library, mine, [], true), "ungrouped")).toEqual([]);
  });

  test("a cut-off list changes nothing about the channels it lacks", () => {
    const library = importSubscriptions(imported(mine, mkbhd), mine, [], false);
    expect(library).toEqual(imported(mine, mkbhd));
  });
});

describe("adding a shared group", () => {
  const shared = (library: Library, name: string) =>
    addSharedGroup(library, { id: "new", name, icon: "science" }, [mkbhd, veritasium]);

  test("it becomes a group with its channels, and nothing is subscribed to", () => {
    const library = shared(withGroups(), "Science");
    expect(library.groups.at(-1)).toEqual({ id: "new", name: "Science", icon: "science" });
    expect(names(library, "new")).toEqual(["Marques Brownlee", "Veritasium"]);
    expect(Object.values(library.channels).flatMap((c) => c.subscribedBy)).toEqual([]);
  });

  test("a channel already here keeps its name, groups and subscription", () => {
    const before = setMembership(createGroup(imported(mine, mkbhd), { id: "tech", name: "Tech" }), mkbhd, "tech", true);
    const library = addSharedGroup(before, { id: "new", name: "Trap" }, [{ ...mkbhd, name: "Not Marques" }]);
    expect(library.channels[mkbhd.id]).toEqual({ ...mkbhd, subscribedBy: [mine], groupIds: ["tech", "new"] });
  });

  test("a name that is taken gets the next free number", () => {
    const nameOf = (library: Library, name: string) => shared(library, name).groups.at(-1)?.name;
    expect(nameOf(withGroups(), "TECH")).toBe("TECH 2");
    expect(nameOf(createGroup(withGroups(), { id: "2", name: "Tech 2" }), "Tech")).toBe("Tech 3");
    expect(nameOf(emptyLibrary, "Ungrouped")).toBe("Ungrouped 2");
  });

  test.each(["x".repeat(50), `${"x".repeat(47)}😀!`, `${"x".repeat(46)}    `.padEnd(50, "y")])(
    "a numbered name is still allowed: %s",
    (name) => {
      const library = shared(createGroup(emptyLibrary, { id: "a", name }), name);
      const numbered = library.groups.at(-1)!.name;
      expect(numbered).toMatch(/^x+ 2$/);
      expect(groupNameProblem(createGroup(emptyLibrary, { id: "a", name }), numbered)).toBeNull();
    },
  );
});

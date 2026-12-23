import { describe, expect, test } from "vitest";
import {
  type Library,
  channelsIn,
  createGroup,
  deleteGroup,
  emptyLibrary,
  groupNameProblem,
  groupsOf,
  importSubscriptions,
  keepUnsubscribed,
  removeChannels,
  renameGroup,
  setMembership,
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

  test("a channel taken out of its last group goes to Ungrouped", () => {
    let library = setMembership(withGroups(), mkbhd, "tech", true);
    library = setMembership(library, mkbhd, "tech", false);
    expect(names(library, "tech")).toEqual([]);
    expect(names(library, "ungrouped")).toEqual(["Marques Brownlee"]);
  });

  test("deleting a group sends only its otherwise ungrouped channels to Ungrouped", () => {
    let library = setMembership(withGroups(), mkbhd, "tech", true);
    library = setMembership(library, veritasium, "tech", true);
    library = setMembership(library, veritasium, "fav", true);
    library = deleteGroup(library, "tech");
    expect(library.groups.map((g) => g.name)).toEqual(["Favourites"]);
    expect(names(library, "ungrouped")).toEqual(["Marques Brownlee"]);
    expect(names(library, "fav")).toEqual(["Veritasium"]);
  });

  test("renaming keeps the channels", () => {
    let library = setMembership(withGroups(), mkbhd, "tech", true);
    library = renameGroup(library, "tech", "  Gadgets ");
    expect(library.groups.map((g) => g.name)).toEqual(["Gadgets", "Favourites"]);
    expect(names(library, "tech")).toEqual(["Marques Brownlee"]);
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

  test("a removed channel stays away while it is still subscribed to", () => {
    let library = removeChannels(imported(mine, mkbhd, veritasium), [mkbhd.id]);
    library = importSubscriptions(library, mine, [mkbhd, veritasium], true);
    expect(names(library, "ungrouped")).toEqual(["Veritasium"]);
    expect(unsubscribedSince(library, mine, [veritasium])).toEqual([]);
  });

  test("a removed channel comes back when it is added to a group", () => {
    const library = setMembership(removeChannels(importSubscriptions(withGroups(), mine, [mkbhd], true), [mkbhd.id]), mkbhd, "tech", true);
    expect(names(library, "tech")).toEqual(["Marques Brownlee"]);
  });

  test("a removed channel that is unsubscribed from, then subscribed to again, is new", () => {
    let library = removeChannels(imported(mine, mkbhd, veritasium), [mkbhd.id]);
    library = importSubscriptions(library, mine, [veritasium], true);
    expect(library.channels[mkbhd.id]).toBeUndefined();
    library = importSubscriptions(library, mine, [mkbhd, veritasium], true);
    expect(names(library, "ungrouped")).toEqual(["Marques Brownlee", "Veritasium"]);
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

  test("a channel in YouSubs without ever being subscribed to is left alone", () => {
    const never = setMembership(grouped(withGroups(), veritasium), veritasium, "tech", false);
    const library = importSubscriptions(never, mine, [mkbhd], true);
    expect(names(library, "ungrouped")).toEqual(["Marques Brownlee", "Veritasium"]);
    expect(gone(library, mine, mkbhd)).toEqual([]);
  });

  test("a kept channel is not asked about again until it is subscribed to again", () => {
    let library = grouped(importSubscriptions(withGroups(), mine, [mkbhd, veritasium], true), veritasium);
    library = keepUnsubscribed(library, mine, [veritasium.id]);
    expect(gone(library, mine, mkbhd)).toEqual([]);
    library = importSubscriptions(library, mine, [mkbhd, veritasium], true);
    expect(gone(library, mine, mkbhd)).toEqual(["Veritasium"]);
  });

  test("an unsubscribed channel waits for an answer until it is kept or removed", () => {
    const library = grouped(importSubscriptions(withGroups(), mine, [mkbhd, veritasium], true), veritasium);
    const waiting = (after: Library) => stillUnsubscribed(after, mine, [veritasium.id]).map((c) => c.name);
    expect(waiting(library)).toEqual(["Veritasium"]);
    expect(waiting(keepUnsubscribed(library, mine, [veritasium.id]))).toEqual([]);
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

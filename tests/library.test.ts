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
  unsubscribedSince,
} from "../src/library";

const mkbhd = { id: "UCBJycsmduvYEL83R_U4JriQ", name: "Marques Brownlee" };
const veritasium = { id: "UCHnyfMqiRRG1u-2MsSQLbXA", name: "Veritasium" };
const names = (library: Library, view: string) => channelsIn(library, view).map((c) => c.name);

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

  test("channels are listed by name, ignoring case", () => {
    let library = emptyLibrary;
    library = importSubscriptions(library, [
      { id: "1", name: "zebra" },
      { id: "2", name: "Apple" },
      { id: "3", name: "banana" },
    ]);
    expect(names(library, "ungrouped")).toEqual(["Apple", "banana", "zebra"]);
  });
});

describe("importing subscriptions", () => {
  test("new channels land in Ungrouped and existing groups are untouched", () => {
    const before = setMembership(withGroups(), mkbhd, "tech", true);
    const after = importSubscriptions(before, [mkbhd, veritasium]);
    expect(names(after, "tech")).toEqual(["Marques Brownlee"]);
    expect(names(after, "ungrouped")).toEqual(["Veritasium"]);
  });

  test("a channel that left the subscriptions list is reported, not removed", () => {
    const library = importSubscriptions(importSubscriptions(emptyLibrary, [mkbhd, veritasium]), [mkbhd]);
    expect(unsubscribedSince(library, [mkbhd]).map((c) => c.name)).toEqual(["Veritasium"]);
    expect(names(library, "ungrouped")).toEqual(["Marques Brownlee", "Veritasium"]);
  });

  test("a channel grouped without ever being subscribed to is never reported", () => {
    const library = setMembership(withGroups(), veritasium, "tech", true);
    expect(unsubscribedSince(library, [mkbhd])).toEqual([]);
  });

  test("a kept channel is not asked about again until it is subscribed to again", () => {
    let library = importSubscriptions(emptyLibrary, [mkbhd, veritasium]);
    library = keepUnsubscribed(library, [veritasium.id]);
    expect(unsubscribedSince(library, [mkbhd])).toEqual([]);
    library = importSubscriptions(library, [mkbhd, veritasium]);
    expect(unsubscribedSince(library, [mkbhd]).map((c) => c.name)).toEqual(["Veritasium"]);
  });
});

import { describe, expect, test } from "vitest";
import { type Latest, lastAccount, newVideosIn, withFailure, withList, withSeen } from "../src/latest";
import { type Library, addToGroup, createGroup, emptyLibrary } from "../src/library";

const channel = (id: string) => ({ id, name: id });
const video = (id: string, by = "tech") => ({ id, channel: by });
const older = Array.from({ length: 30 }, (_, n) => video(`old${n}`, n % 2 ? "tech" : "music"));

const groups = [
  { id: "g1", name: "Tech" },
  { id: "g2", name: "Music" },
];
const library: Library = addToGroup(
  addToGroup(groups.reduce(createGroup, emptyLibrary), [channel("tech")], "g1"),
  [channel("music")],
  "g2",
);
const lit = (latest: Latest | undefined, inLibrary = library) =>
  inLibrary.groups.filter(({ id }) => newVideosIn(latest, inLibrary, [id]).count > 0).map(({ id }) => id);
const first = withList(undefined, groups, older, 1);

describe("which groups have new videos", () => {
  test("none before the first list or after it", () => {
    expect(lit(undefined)).toEqual([]);
    expect(lit(first)).toEqual([]);
  });

  test("the group whose channel posted, until it is opened", () => {
    const next = withList(first, groups, [video("new"), ...older], 2);
    expect(lit(next)).toEqual(["g1"]);
    expect(lit(withSeen(next, "g1", []))).toEqual([]);
    expect(lit(withList(next, groups, [video("other", "music"), video("new"), ...older], 3))).toEqual(["g1", "g2"]);
  });

  test("a video by a channel in no group lights nothing", () => {
    expect(lit(withList(first, groups, [video("new", "stranger"), ...older], 2))).toEqual([]);
  });

  test("a seen video that stays on top doesn't hide a newer one below it", () => {
    const pinned = withSeen(withList(undefined, groups, [video("live"), ...older], 1), "g1", []);
    expect(lit(pinned)).toEqual([]);
    expect(lit(withList(pinned, groups, [video("live"), video("new"), ...older], 2))).toEqual(["g1"]);
  });

  test("a live video counts only when live videos are shown, and again once it has ended", () => {
    const live = { ...video("live"), isLive: true as const };
    const next = withList(first, groups, [live, ...older], 2);
    const count = (latest: Latest, showLive: boolean) => newVideosIn(latest, library, ["g1"], showLive).count;
    expect([count(next, false), count(next, true)]).toEqual([0, 1]);
    const opened = withSeen(next, "g1", [live, ...older], false);
    expect(count(withList(opened, groups, [video("live"), ...older], 3), false)).toBe(1);
    const watching = withSeen(next, "g1", [live, ...older], true);
    expect(count(withList(watching, groups, [video("live"), ...older], 3), false)).toBe(0);
  });

  test("a deleted video doesn't make older ones new", () => {
    expect(lit(withList(first, groups, older.slice(3), 2))).toEqual([]);
  });

  test("when everything seen has dropped off the list, the whole list is new", () => {
    expect(lit(withList(first, groups, [video("a"), video("b")], 2))).toEqual(["g1"]);
  });

  test("a group made since the last list starts from that list", () => {
    const added = { id: "g3", name: "Late" };
    const withThird = addToGroup(createGroup(library, added), [channel("tech")], "g3");
    expect(lit(first, withThird)).toEqual([]);
    const unchanged = withList(first, withThird.groups, older, 2);
    expect(lit(unchanged, withThird)).toEqual([]);
    expect(lit(withList(first, withThird.groups, [video("new"), ...older], 2), withThird)).toEqual(["g1", "g3"]);
  });

  test("a channel added to a group brings only what it posted since the group was opened", () => {
    const withMusic = addToGroup(library, [channel("music")], "g1");
    expect(lit(first, withMusic)).toEqual([]);
    expect(lit(withList(first, groups, [video("new", "music"), ...older], 2), withMusic)).toEqual(["g1", "g2"]);
  });

  test("a video seen in the group before the list has it isn't new when the list catches up", () => {
    const opened = withSeen(first, "g1", [video("early"), video("old1")]);
    expect(withSeen(opened, "g1", [])).toBe(opened);
    expect(lit(withList(opened, groups, [video("early"), ...older], 2))).toEqual([]);
    expect(lit(withList(opened, groups, [video("later"), video("early"), ...older], 2))).toEqual(["g1"]);
  });
});

describe("how many new videos", () => {
  const added = [video("a"), video("b", "music"), video("c")];
  const count = (latest: Latest | undefined, groupIds: string[], inLibrary = library) =>
    newVideosIn(latest, inLibrary, groupIds);

  test("each group counts its own channels, and opening it clears only its own", () => {
    const next = withList(first, groups, [...added, ...older], 2);
    expect(count(next, ["g1"])).toEqual({ count: 2, atLeast: false });
    expect(count(next, ["g2"])).toEqual({ count: 1, atLeast: false });
    const opened = withSeen(next, "g1", []);
    expect(count(opened, ["g1"])).toEqual({ count: 0, atLeast: false });
    expect(count(opened, ["g1", "g2"])).toEqual({ count: 1, atLeast: false });
  });

  test("a video in two groups counts once in the total, until both are opened", () => {
    const shared = addToGroup(library, [channel("tech")], "g2");
    const next = withList(first, groups, [...added, ...older], 2);
    expect(count(next, ["g2"], shared).count).toBe(3);
    expect(count(next, ["g1", "g2"], shared).count).toBe(3);
    expect(count(withSeen(next, "g2", []), ["g1", "g2"], shared).count).toBe(2);
  });

  test("a live video on top and a deleted one don't change the number", () => {
    const pinned = withSeen(withList(undefined, groups, [video("live"), ...older], 1), "g1", []);
    const next = withList(pinned, groups, [video("live"), ...added, ...older.slice(3)], 2);
    expect(count(next, ["g1"])).toEqual({ count: 2, atLeast: false });
  });

  test("is only a minimum when nothing seen is left in the list", () => {
    const next = withList(first, groups, added, 2);
    expect(count(next, ["g1"])).toEqual({ count: 2, atLeast: true });
    expect(count(withSeen(next, "g1", []), ["g1"])).toEqual({ count: 0, atLeast: false });
    expect(count(withSeen(next, "g1", []), ["g1", "g2"])).toEqual({ count: 1, atLeast: true });
  });

  test("Ungrouped has none", () => {
    expect(count(withList(first, groups, added, 2), ["ungrouped"])).toEqual({ count: 0, atLeast: false });
  });
});

test("the last account is the one whose subscriptions were read last", () => {
  expect(lastAccount({})).toBe("");
  expect(lastAccount({ a: { read: 1 }, b: { read: 3 }, c: { read: 2 } })).toBe("b");
});

describe("keeping the list", () => {
  test("a deleted group's marker goes", () => {
    expect(Object.keys(withList(first, [groups[0]!], older, 2).seen)).toEqual(["g1"]);
  });

  test("a failure keeps what was known", () => {
    expect(withFailure(first, 5)).toEqual({ ...first, read: 5, failed: true });
  });

  test("opening a group after a failed first read leaves nothing to light up later", () => {
    const failed = withFailure(undefined, 1);
    expect(withSeen(failed, "g1", [video("shown")])).toBe(failed);
    expect(lit(withList(failed, groups, older, 2))).toEqual([]);
  });
});

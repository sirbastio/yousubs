import { describe, expect, test } from "vitest";
import { type Latest, hasNewVideos, withFailure, withList, withSeen } from "../src/latest";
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
  inLibrary.groups.filter(({ id }) => hasNewVideos(latest, inLibrary, id)).map(({ id }) => id);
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

import { expect, test } from "vitest";
import { GROUPS, addressOf, droppedAddress, shareLink, sharedAt, viewAt } from "../src/addresses";
import { UNGROUPED } from "../src/library";

const visit = (address: string) => viewAt(`https://www.youtube.com${address}`);

test("a group's address opens that group", () => {
  expect(visit(addressOf({ kind: "group", view: "a&b" }))).toBe("a&b");
});

test("the page with every group has an address that no group can have", () => {
  expect(visit(addressOf({ kind: "group", view: GROUPS }))).toBe(GROUPS);
  expect(GROUPS).not.toBe(UNGROUPED);
  expect(GROUPS).not.toMatch(/^[\da-f]{8}$/);
});

test("YouTube's own pages are left alone", () => {
  expect(visit("/feed/subscriptions")).toBeNull();
  expect(visit("/feed/channels")).toBeNull();
  expect(visit("/watch?v=x&yousubs=tech")).toBeNull();
});

test("a group's address that YouTube dropped while loading is put back", () => {
  const group = "https://www.youtube.com/feed/subscriptions?yousubs=tech";
  const plain = "https://www.youtube.com/feed/subscriptions";
  expect(droppedAddress(group, plain)).toBe(group);
  expect(droppedAddress(group, group)).toBeNull();
  expect(droppedAddress(plain, plain)).toBeNull();
  expect(droppedAddress(group, "https://www.youtube.com/watch?v=x")).toBeNull();
});

test("a shared group's address opens what it carries, on that page only", () => {
  const link = shareLink("1.a-b_c");
  expect(sharedAt(link)).toBe("1.a-b_c");
  expect(viewAt(link)).toBeNull();
  expect(new URL(link).search).toBe("");
  expect(sharedAt(shareLink(""))).toBe("");
  expect(sharedAt("https://www.youtube.com/feed/subscriptions")).toBeNull();
  expect(sharedAt("https://www.youtube.com/feed/subscriptions#other")).toBeNull();
  expect(sharedAt("https://www.youtube.com/watch?v=x#yousubs=1.a")).toBeNull();
  expect(sharedAt("https://www.youtube.com/feed/subscriptions?yousubs=tech#yousubs=1.a")).toBeNull();
});

test("a shared group that YouTube dropped while loading is put back", () => {
  const link = shareLink("1.abc");
  const plain = "https://www.youtube.com/feed/subscriptions";
  expect(droppedAddress(link, plain)).toBe(link);
  expect(droppedAddress(link, link)).toBeNull();
  expect(droppedAddress(link, `${plain}?yousubs=tech`)).toBeNull();
  expect(droppedAddress(link, "https://www.youtube.com/watch?v=x")).toBeNull();
});

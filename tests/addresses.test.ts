import { expect, test } from "vitest";
import { addressOf, droppedAddress, viewAt } from "../src/addresses";

const visit = (address: string) => viewAt(`https://www.youtube.com${address}`);

test("a group's address opens that group", () => {
  expect(visit(addressOf({ kind: "group", view: "a&b" }))).toBe("a&b");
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

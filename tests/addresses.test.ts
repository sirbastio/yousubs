import { expect, test } from "vitest";
import { addressOf, viewAt } from "../src/addresses";

const visit = (address: string) => viewAt(`https://www.youtube.com${address}`);

test("a group's address opens that group", () => {
  expect(visit(addressOf({ kind: "group", view: "a&b" }))).toBe("a&b");
});

test("YouTube's own pages are left alone", () => {
  expect(visit("/feed/subscriptions")).toBeNull();
  expect(visit("/feed/channels")).toBeNull();
  expect(visit("/watch?v=x&yousubs=tech")).toBeNull();
});

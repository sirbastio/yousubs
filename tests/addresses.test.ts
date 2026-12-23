import { expect, test } from "vitest";
import { addressOf, openPlace } from "../src/addresses";

const visit = (address: string) => openPlace(`https://www.youtube.com${address}`);

test("a group's address opens that group", () => {
  expect(visit(addressOf({ kind: "group", view: "a&b" }))).toEqual({ kind: "group", view: "a&b" });
});

test("the import address opens the import", () => {
  expect(visit(addressOf({ kind: "import" }))).toEqual({ kind: "import" });
});

test("YouTube's own pages are left alone", () => {
  expect(visit("/feed/subscriptions")).toBeNull();
  expect(visit("/feed/channels")).toBeNull();
  expect(visit("/watch?v=x&yousubs=import")).toBeNull();
});

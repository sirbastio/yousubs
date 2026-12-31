import { afterEach, expect, test, vi } from "vitest";
import { wasUpdated } from "../src/ui/updated";

afterEach(() => vi.unstubAllGlobals());

test("a tab is cut off once Chrome takes the extension's ID away", () => {
  vi.stubGlobal("chrome", { runtime: { id: "yousubs" } });
  expect(wasUpdated()).toBe(false);
  vi.stubGlobal("chrome", { runtime: {} });
  expect(wasUpdated()).toBe(true);
  vi.stubGlobal("chrome", {});
  expect(wasUpdated()).toBe(true);
});

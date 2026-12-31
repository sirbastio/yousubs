// @vitest-environment jsdom
import { render } from "preact";
import { expect, test, vi } from "vitest";
import { createGroup } from "../src/library";
import { currentLibrary, saveLibrary } from "../src/state";
import { AddToGroupButton } from "../src/ui/group-picker";

const saved: Record<string, Record<string, unknown>> = { sync: {}, local: {} };
const area = (name: string) => ({
  get: async (key: string | null) => structuredClone(key ? { [key]: saved[name]![key] } : saved[name]),
  set: async (items: object) => void Object.assign(saved[name]!, structuredClone(items)),
});

test("the menu offers a new group for every topic that fits, likeliest first, above the other groups", async () => {
  vi.stubGlobal("chrome", { storage: { sync: area("sync"), local: area("local") } });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("navigator", { locks: { request: (_: string, work: () => unknown) => work() } });
  await saveLibrary(() =>
    ["Friends", "Travel"].reduce((library, name) => createGroup(library, { id: name, name }), { groups: [], channels: {} } as never),
  );
  const channel = {
    id: "UC1",
    name: "Travel Kitchen",
    avatar: null,
    description: "Cooking, recipes and street food. Marketing for startups. Travel.",
  };
  const page = document.createElement("div");
  document.body.append(page);
  render(<AddToGroupButton channels={[channel]} look="page" />, page);
  page.querySelector("[popover]")!.dispatchEvent(Object.assign(new Event("toggle"), { newState: "open" }));
  const rows = () => [...page.querySelectorAll(".picker-groups li")].map((row) => row.textContent);
  await vi.waitFor(() =>
    expect(rows()).toEqual(["CookingSuggested", "TravelSuggested", "BusinessSuggested", "Friends"]),
  );

  page.querySelector<HTMLElement>("[aria-label='Create Cooking, suggested']")!.click();
  await vi.waitFor(() => expect(currentLibrary().groups.map(({ name }) => name)).toEqual(["Friends", "Travel", "Cooking"]));
  await vi.waitFor(() => expect(page.querySelector("[aria-label^='Create Cooking']")).toBeNull());
  expect(rows()).toEqual(["CookingSuggested", "TravelSuggested", "BusinessSuggested", "Friends"]);
  expect(page.querySelector<HTMLInputElement>(".picker-groups input")!.checked).toBe(true);
  render(null, page);
});

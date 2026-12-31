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

test("the menu has the fitting groups first, and new ones for the other topics last", async () => {
  vi.stubGlobal("chrome", { storage: { sync: area("sync"), local: area("local") } });
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("navigator", { locks: { request: (_: string, work: () => unknown) => work() } });
  await saveLibrary(() =>
    createGroup(createGroup({ groups: [], channels: {} }, { id: "f", name: "Friends" }), { id: "t", name: "Travel" }),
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
  const rows = () => [...page.querySelectorAll(".picker-group, .picker-new")].map((row) => row.textContent!.trim());
  await vi.waitFor(() =>
    expect(rows()).toEqual(["TravelSuggested", "Friends", "CookingSuggested", "BusinessSuggested", "New group"]),
  );

  page.querySelector<HTMLElement>("[aria-label='Create Cooking, suggested']")!.click();
  await vi.waitFor(() => expect(currentLibrary().groups.map(({ name }) => name)).toEqual(["Friends", "Travel", "Cooking"]));
  await vi.waitFor(() => expect(page.querySelector("[aria-label^='Create Cooking']")).toBeNull());
  expect(rows()).toEqual(["TravelSuggested", "Friends", "Cooking", "BusinessSuggested", "New group"]);
  expect([...page.querySelectorAll<HTMLInputElement>(".picker-groups input")].map(({ checked }) => checked)).toEqual([false, false, true]);
  render(null, page);
});

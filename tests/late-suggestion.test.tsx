// @vitest-environment jsdom
import { render } from "preact";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createGroup, emptyLibrary } from "../src/library";
import { setState } from "../src/state";
import { AddToGroupButton } from "../src/ui/group-picker";

const channel = { id: `UC${"x".repeat(22)}`, name: "Quiet One", avatar: null };
const groups = [
  { id: "0000000a", name: "AI" },
  { id: "0000000b", name: "Cooking" },
];
const address = `https://www.youtube.com/channel/${channel.id}`;
const page = `<script>var ytInitialData = ${JSON.stringify({
  metadata: {
    channelMetadataRenderer: { externalId: channel.id, title: channel.name, description: "Recipes from a chef's kitchen.", channelUrl: address },
  },
})};</script>`;

let answer: () => void;
let host: HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal("chrome", { storage: { local: { get: async () => ({}) }, sync: { get: async () => ({}) } } });
  vi.stubGlobal("fetch", () => new Promise((resolve) => (answer = () => resolve(new Response(page)))));
  host = document.body.appendChild(document.createElement("div"));
});

afterEach(() => {
  render(null, host);
  host.remove();
  vi.useRealTimers();
});

const open = async (library = groups.reduce(createGroup, emptyLibrary)) => {
  setState({ library });
  render(<AddToGroupButton channels={[channel]} look="page" />, host);
  const menu = host.querySelector<HTMLElement>("[popover]")!;
  // jsdom can't open popovers, and nothing hidden can have the focus.
  menu.style.display = "block";
  menu.dispatchEvent(Object.assign(new Event("toggle"), { newState: "open" }));
  await vi.advanceTimersByTimeAsync(100);
};
const rows = () => [...host.querySelectorAll(".picker-group")].map((row) => row.textContent);

test("a quick answer puts the fitting group first", async () => {
  await open();
  expect(host.querySelector(".picker")).toBeNull();
  answer();
  await vi.advanceTimersByTimeAsync(100);
  expect(rows()).toEqual(["CookingSuggested", "AI"]);
});

test("a slow answer marks the fitting group in the open menu, and moves nothing", async () => {
  await open();
  await vi.advanceTimersByTimeAsync(3000);
  expect(rows()).toEqual(["AI", "Cooking"]);
  const focused = document.activeElement;
  expect(focused?.textContent).toContain("New group");
  answer();
  await vi.advanceTimersByTimeAsync(100);
  expect(rows()).toEqual(["AI", "CookingSuggested"]);
  expect(document.activeElement).toBe(focused);
});

test("a slow answer keeps the name being typed", async () => {
  await open(emptyLibrary);
  await vi.advanceTimersByTimeAsync(3000);
  const input = host.querySelector("input")!;
  answer();
  await vi.advanceTimersByTimeAsync(100);
  expect(host.querySelector(".picker-suggested")?.textContent).toContain("Cooking");
  expect(host.querySelector("input")).toBe(input);
  expect(document.activeElement).toBe(input);
});

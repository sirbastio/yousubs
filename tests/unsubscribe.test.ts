import { beforeEach, expect, test, vi } from "vitest";
import { type Library, emptyLibrary, importSubscriptions } from "../src/library";

const page = vi.hoisted(() => ({
  library: {} as unknown,
  asked: [] as string[],
  refuses: [] as string[],
  messages: [] as string[],
  choice: undefined as { undo: () => unknown; otherwise?: () => unknown } | undefined,
  answered: (_status: number) => {},
}));

vi.mock("../src/state", () => ({
  changeLibrary: async (change: (library: Library) => Library) => {
    page.library = change(page.library as Library);
    return true;
  },
  currentState: () => ({ avatars: {} }),
  rememberAvatars: async () => {},
  showMessage: (text: string, choice?: typeof page.choice) => {
    page.messages.push(text);
    page.choice = choice;
  },
}));
vi.mock("../src/bridge", () => ({
  askYouTube: (_question: string, id: string) => {
    page.asked.push(id);
    queueMicrotask(() => page.answered(page.refuses.includes(id) ? 400 : 200));
    return true;
  },
}));

const { unsubscribe } = await import("../src/unsubscribe");

const channels = ["A", "B", "C", "D", "E"].map((name) => ({ id: `UC${name.repeat(22)}`, name }));
const idsOf = (names: string) => [...names].map((name) => `UC${name.repeat(22)}`);
const left = () => Object.values((page.library as Library).channels).map(({ name }) => name).join("");

beforeEach(() => {
  Object.assign(page, { asked: [], refuses: [], messages: [], choice: undefined });
  page.library = importSubscriptions(emptyLibrary, "me", channels, true);
  vi.stubGlobal("navigator", { locks: { request: (_name: string, run: () => unknown) => run() } });
  vi.stubGlobal(
    "PerformanceObserver",
    class {
      constructor(found: (list: unknown) => void) {
        page.answered = (responseStatus) =>
          found({ getEntries: () => [{ name: "/youtubei/v1/subscription/unsubscribe", responseStatus }] });
      }
      observe() {}
      disconnect() {}
    },
  );
});

test("several channels leave at once, and YouTube isn't asked before it's too late to undo", async () => {
  await unsubscribe("me", channels.slice(0, 3));
  expect(left()).toBe("DE");
  expect(page.messages).toEqual(["Unsubscribing from 3 channels"]);
  expect(page.asked).toEqual([]);
  await page.choice!.otherwise!();
  expect(page.asked).toEqual(idsOf("ABC"));
  expect(left()).toBe("DE");
});

test("Undo brings them all back without asking YouTube", async () => {
  await unsubscribe("me", channels);
  await page.choice!.undo();
  expect([...left()].sort().join("")).toBe("ABCDE");
  expect(page.asked).toEqual([]);
});

test("only the ones YouTube refuses come back", async () => {
  page.refuses = idsOf("B");
  await unsubscribe("me", channels.slice(0, 3));
  await page.choice!.otherwise!();
  expect([...left()].sort().join("")).toBe("BDE");
  expect(page.messages.at(-1)).toBe("Couldn't unsubscribe from B. Try again.");
});

test("YouTube isn't asked any further after refusing three", async () => {
  page.refuses = idsOf("ABCDE");
  await unsubscribe("me", channels);
  await page.choice!.otherwise!();
  expect(page.asked).toEqual(idsOf("ABC"));
  expect([...left()].sort().join("")).toBe("ABCDE");
  expect(page.messages.at(-1)).toBe("Couldn't unsubscribe from 5 channels. Try again.");
});

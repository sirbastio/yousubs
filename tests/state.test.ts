import { afterEach, expect, test, vi } from "vitest";
import { createGroup, emptyLibrary, setMembership } from "../src/library";
import { changeLibrary, currentLibrary, rememberAvatars, setState } from "../src/state";

afterEach(() => vi.unstubAllGlobals());

test("a group is made even when nothing else can be saved on this computer", async () => {
  const synced: object[] = [];
  const full = async () => {
    throw new Error("Resource::kQuotaBytes quota exceeded");
  };
  vi.stubGlobal("chrome", {
    storage: {
      sync: { get: async () => ({}), set: async (items: object) => void synced.push(items) },
      local: { get: async () => ({}), set: full },
    },
  });
  vi.stubGlobal("navigator", { locks: { request: (_name: string, work: () => unknown) => work() } });
  // The picture of a channel that is gone is deleted after the next change.
  setState({ library: emptyLibrary, avatars: { UCgone: "https://yt3.ggpht.com/gone" } });

  const channel = { id: "UCcook", name: "Cook", avatar: "https://yt3.ggpht.com/cook" };
  const saved = await changeLibrary((library) =>
    setMembership(createGroup(library, { id: "0000000a", name: "Cooking" }), channel, "0000000a", true),
  );
  await rememberAvatars([channel]);

  expect(saved).toBe(true);
  expect(synced).toHaveLength(1);
  expect(currentLibrary().groups).toEqual([{ id: "0000000a", name: "Cooking" }]);
});

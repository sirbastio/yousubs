import { expect, test } from "vitest";
import { matches } from "../src/search";
import { findIcons } from "../src/ui/group-icon";

const first = (wanted: string) => findIcons(wanted)[0]?.label;

test("icons are found by name or by a related word, best match first", () => {
  expect(first("brain")).toBe("AI");
  expect(first("ai")).toBe("AI");
  expect(first("Artificial Intelligence")).toBe("AI");
  expect(first("car")).toBe("Cars");
  expect(first("minecraft")).toBeUndefined();
});

test("every icon shows until something is typed, the folder first", () => {
  expect(first("")).toBe("Folder");
  expect(findIcons("  ")).toHaveLength(findIcons("").length);
  expect(new Set(findIcons("").map(({ label }) => label)).size).toBe(findIcons("").length);
});

test("icons already saved with groups still exist", () => {
  const saved =
    "music gaming films tv podcasts sport fitness food tech coding science learning books news money work travel cars home diy art photography comedy animals nature kids space heart star";
  const icons = findIcons("").map(({ icon }) => icon);
  for (const icon of saved.split(" ")) expect(icons).toContain(icon);
});

test("matching ignores case, accents and word order", () => {
  expect(matches("Pokémon Café", "cafe pokemon")).toBe(true);
  expect(matches("Pokémon Café", "cafe tea")).toBe(false);
});

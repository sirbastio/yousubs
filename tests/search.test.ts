import { expect, test } from "vitest";
import { searchFor, setTicked, toggleShown } from "../src/search";

test.each([
  ["", "Veritasium"],
  ["  ", "Veritasium"],
  ["VERI", "Veritasium"],
  [" nutshell  kurz ", "Kurzgesagt – In a Nutshell"],
  ["pokemon", "Pokémon"],
  ["pokémon", "Pokemon"],
  ["cafe\u0301", "CAF\u00c9"],
  ["rode lodz dai", "RØDE Łódź Đại"],
  ["strasse", "Straße"],
  ["istanbul isik", "İstanbul Işık"],
  ["οδος", "ΟΔΌΣ"],
  ["елка", "Ёлка"],
  ["东京", "東京 东京"],
  ["ゲーム", "日本のｹﾞｰﾑ"],
  ["한국", "한국어 채널"],
  ["हिन्दी", "हिन्दी समाचार"],
  ["احمد", "أحمد"],
  ["abc new", "ＡＢＣ 𝗡𝗲𝘄𝘀"],
  ["don't", "Don’t stop"],
  ["c++ (part", "C++ (Part 1)"],
  ["🎸", "Guitar 🎸"],
])("“%s” finds “%s”", (search, text) => {
  expect(searchFor(search)(text)).toBe(true);
});

test.each([
  ["veritas kurz", "Veritasium"],
  ["हिन्दू", "हिन्दी समाचार"],
  ["한글", "한국어 채널"],
  [".*", "Veritasium"],
])("“%s” doesn't find “%s”", (search, text) => {
  expect(searchFor(search)(text)).toBe(false);
});

test.each([
  ["ticks the shown channels when none of them is ticked", [], ["b", "c"], ["b", "c"]],
  ["keeps hidden ticks when ticking the shown channels", ["a"], ["b", "c"], ["a", "b", "c"]],
  ["unticks only the shown channels when some are ticked", ["a", "b"], ["b", "c"], ["a"]],
  ["unticks only the shown channels when all are ticked", ["a", "b", "c"], ["b", "c"], ["a"]],
])("the top tick box %s", (_, ticked, shown, expected) => {
  expect(toggleShown(ticked, shown)).toEqual(expected);
});

test("ticking one channel leaves the others as they are", () => {
  expect(setTicked(["a"], "b", true)).toEqual(["a", "b"]);
  expect(setTicked(["a", "b"], "a", false)).toEqual(["b"]);
});

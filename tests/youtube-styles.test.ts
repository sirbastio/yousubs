// @vitest-environment jsdom
import { expect, test, vi } from "vitest";

vi.stubGlobal("CSSStyleSheet", class { replaceSync() {} });
const { partRules } = await import("../src/youtube-styles");

test("only YouTube's rules for buttons and tabs are taken, inside the media query they came with", () => {
  const style = document.createElement("style");
  style.textContent = `
    .ytSpecButtonShapeNextHost { height: 40px; }
    ytd-app { color: red; }
    @media (hover: none) { .ytChipShapeChip { color: blue; } p { color: green; } }
    @media print { p { color: green; } }`;
  document.head.append(style);
  const rules = partRules(style.sheet!.cssRules).map((rule) => rule.replace(/\s+/g, " "));
  expect(rules).toHaveLength(2);
  expect(rules[0]).toMatch(/^\.ytSpecButtonShapeNextHost/);
  expect(rules[1]).toMatch(/^@media \(hover: none\) \{ \.ytChipShapeChip \{ color: blue; ?\} \}$/);
});

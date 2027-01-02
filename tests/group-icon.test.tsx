// @vitest-environment jsdom
import { render } from "preact";
import { expect, test } from "vitest";
import { GroupIcon } from "../src/ui/group-icon";
import { drawings } from "../src/ui/icon-drawings";

const drawn = (icon: string | undefined, filled: boolean) => {
  const host = document.createElement("div");
  render(<GroupIcon icon={icon} filled={filled} />, host);
  return host.querySelector("path")!.getAttribute("d");
};

test("an open group's icon is filled by leaving out its holes, or by filling only those", () => {
  const { path, holes } = drawings.gaming!;
  expect(drawn("gaming", false)).toBe(`${path}${holes}`);
  expect(drawn("gaming", true)).toBe(path);
  expect(drawn("sport", true)).toBe(drawings.sport!.holes);
  expect(drawn(undefined, true)).not.toBe(drawn(undefined, false));
});

test("every icon that fills its holes has some", () => {
  expect(Object.values(drawings).filter(({ panels, holes }) => panels && !holes)).toEqual([]);
});

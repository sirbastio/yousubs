// @vitest-environment jsdom
import { render } from "preact";
import { expect, test } from "vitest";
import { Light } from "../src/ui/light";
import { OUTLINED, PILL, PILL_FILLED, TEXT_BUTTON } from "../src/ui/looks";

test("a button gets the light of YouTube's buttons with the same look", () => {
  const lightOn = (look: string) => {
    const button = document.createElement("button");
    render(<Light on={look} />, button);
    return button.innerHTML;
  };
  expect(lightOn(PILL)).toContain("contribYtLightShapeStaticRimLightTonal");
  expect(lightOn(PILL_FILLED)).toContain("contribYtLightShapeStaticWashLightSolid");
  expect(lightOn(OUTLINED)).toContain("contribYtLightShapeStaticRimLightOutline");
  expect(lightOn(OUTLINED)).not.toContain("WashLight");
  expect(lightOn(TEXT_BUTTON)).toBe("");
});

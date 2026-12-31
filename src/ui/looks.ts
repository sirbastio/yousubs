// The classes YouTube gives its own buttons. Its styles for them are read from the page, and styles.css has a look for
// when they aren't there.
const youTubeButton = (look: string, size: "S" | "M", colour = "Mono"): string =>
  ["Host", look, colour, `Size${size}`].map((part) => `ytSpecButtonShapeNext${part}`).join(" ");

export const PILL = `pill ${youTubeButton("Tonal", "M")}`;
export const PILL_FILLED = `pill filled ${youTubeButton("Filled", "M")}`;
export const PILL_SMALL = `pill small ${youTubeButton("Tonal", "S")}`;
export const PILL_SMALL_FILLED = `pill small filled ${youTubeButton("Filled", "S")}`;
export const TEXT_BUTTON = `text-button ${youTubeButton("Text", "S")}`;
export const DIALOG_BUTTON = `text-button dialog ${youTubeButton("Text", "M")}`;
export const DIALOG_BUTTON_STRONG = `text-button dialog strong ${youTubeButton("Text", "M", "CallToAction")}`;
export const OUTLINED = youTubeButton("Outline", "M");
export const ROUND = `${youTubeButton("Text", "M")} ytSpecButtonShapeNextIconButton`;

export const chip = (selected: boolean): string => `chip ytChipShapeChip ytChipShape${selected ? "Active" : "Inactive"}`;

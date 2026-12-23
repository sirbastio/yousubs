import { searchFor } from "../search";
import { drawings } from "./icon-drawings";
import { FolderIcon } from "./icons";

interface IconChoice {
  icon?: string;
  label: string;
  words: string;
}

const choices: IconChoice[] = [
  { label: "Folder", words: "none default" },
  ...Object.entries(drawings).map(([icon, { label, words }]) => ({ icon, label, words })),
];

export function findIcons(wanted: string): IconChoice[] {
  const matches = searchFor(wanted);
  const named = choices.filter(({ label }) => matches(label));
  const related = choices.filter((choice) => !named.includes(choice) && matches(`${choice.label} ${choice.words}`));
  return [...named, ...related];
}

const drawingOf = (icon: string | undefined) =>
  icon !== undefined && Object.hasOwn(drawings, icon) ? drawings[icon] : undefined;

export const isFolder = (icon: string | undefined): boolean => !drawingOf(icon);

export function GroupIcon({ icon }: { icon?: string | undefined }) {
  const drawing = drawingOf(icon);
  if (!drawing) return <FolderIcon />;
  return (
    <svg viewBox="0 -960 960 960" width="24" height="24" fill="currentColor" aria-hidden="true">
      <path d={drawing.path} />
    </svg>
  );
}

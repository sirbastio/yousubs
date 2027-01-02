import { searchFor } from "../search";
import { type Shape, drawings } from "./icon-drawings";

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

const folder: Shape = {
  path: "M432-800H80v640h800v-568H504L432-800Z",
  holes: "M408-740 480-668h340v448H140v-520h268Z",
};
const squares: Shape = {
  path: "M120-840h320v320H120v-320ZM520-840h320v320H520v-320ZM120-440h320v320H120v-320ZM520-440h320v320H520v-320Z",
  holes: "M180-780v200h200v-200H180ZM580-780v200h200v-200H580ZM180-380v200h200v-200H180ZM580-380v200h200v-200H580Z",
};

interface Look {
  // As YouTube draws the icon of the page that is open.
  filled?: boolean;
}

function Icon({ shape: { path, holes = "", panels, wide }, filled }: { shape: Shape } & Look) {
  return (
    <svg
      class="group-icon"
      viewBox={wide ? "0 -960 960 960" : "44 -916 872 872"}
      width="24"
      height="24"
      fill="currentColor"
      aria-hidden="true"
    >
      {filled && panels ? (
        <path d={holes} class="panels" />
      ) : (
        <path d={filled ? path : path + holes} fill-rule={filled ? "evenodd" : undefined} />
      )}
    </svg>
  );
}

export const GroupIcon = ({ icon, filled }: { icon?: string | undefined } & Look) => (
  <Icon shape={drawingOf(icon) ?? folder} filled={filled} />
);

export const GroupsIcon = ({ filled }: Look) => <Icon shape={squares} filled={filled} />;

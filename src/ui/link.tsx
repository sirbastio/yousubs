import type { ComponentChildren } from "preact";
import { addressOf } from "../addresses";
import { type Destination, askYouTube } from "../bridge";

let importChosen = false;

export function takeImportChoice(): boolean {
  const chosen = importChosen;
  importChosen = false;
  return chosen;
}

export function openDestination(destination: Destination): void {
  importChosen = destination.kind === "import";
  if (!askYouTube("go", destination)) location.assign(addressOf(destination));
}

interface Props {
  to: Destination;
  class?: string;
  current?: boolean;
  label?: string;
  children: ComponentChildren;
}

export const Link = ({ to, class: className, current, label, children }: Props) => (
  <a
    href={addressOf(to)}
    class={className}
    aria-current={current ? "page" : undefined}
    aria-label={label}
    onClick={(event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openDestination(to);
    }}
  >
    {children}
  </a>
);

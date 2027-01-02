import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { Light } from "./light";

const GAP = 8;

interface Props {
  label: string;
  class: string;
  button: ComponentChildren;
  children: (close: () => void) => ComponentChildren;
  onOpen?: (open: boolean) => void;
}

export function Popover({ label, class: className, button, children, onOpen }: Props) {
  const anchor = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const place = () => {
    const from = anchor.current!.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = panel.current!;
    const below = from.bottom + GAP;
    const top = below + height > innerHeight ? Math.max(GAP, from.top - GAP - height) : below;
    panel.current!.style.top = `${top}px`;
    panel.current!.style.left = `${Math.max(GAP, Math.min(from.left, innerWidth - width - GAP))}px`;
  };

  const close = () => {
    const focused = (panel.current?.getRootNode() as ShadowRoot | undefined)?.activeElement;
    const movedOn = focused ? !panel.current?.contains(focused) : document.activeElement !== document.body;
    panel.current?.hidePopover();
    // Before Chrome 133, moving a row hides its open popover without a toggle event.
    setOpen(false);
    if (!movedOn) anchor.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    anchor.current!.popoverTargetElement = panel.current;
  }, []);

  // A plain effect is only cleaned up after the next paint, when a removed menu can still be placed once more.
  useLayoutEffect(() => {
    if (!open) return;
    onOpen?.(true);
    place();
    const resized = new ResizeObserver(place);
    resized.observe(panel.current!);
    const hide = () => panel.current?.hidePopover();
    document.addEventListener("scroll", hide);
    return () => {
      resized.disconnect();
      document.removeEventListener("scroll", hide);
      onOpen?.(false);
    };
  }, [open]);

  return (
    <>
      <button
        ref={anchor}
        type="button"
        class={className}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        {button}
        <Light on={className} />
      </button>
      <div
        ref={panel}
        popover="auto"
        class="popover"
        role="dialog"
        aria-label={label}
        onToggle={(event) => setOpen(event.newState === "open")}
      >
        {open && children(close)}
      </div>
    </>
  );
}

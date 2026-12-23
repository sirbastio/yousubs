import { useRef, useState } from "preact/hooks";
import { moveGroup } from "../library";
import { changeLibrary, currentLibrary } from "../state";

const START_AFTER = 5;
const LEEWAY = 40;

interface Drag {
  groupId: string;
  place: number;
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(value, max));

export function useReorder() {
  const [drag, setDrag] = useState<Drag | null>(null);
  const saving = useRef(false);

  const press = (groupId: string, row: HTMLElement, down: PointerEvent) => {
    const onLink = (down.target as Element).closest("a");
    const modified = down.metaKey || down.ctrlKey || down.shiftKey || down.altKey;
    // Touch scrolls the sidebar instead.
    if (saving.current || !onLink || down.button !== 0 || modified || down.pointerType === "touch") return;

    const list = row.parentElement!;
    const grabbedAt = down.clientY - row.getBoundingClientRect().top;
    const listening = new AbortController();
    const options = { capture: true, signal: listening.signal };
    let step: "pressed" | "dragging" | "cancelled" = "pressed";
    let pointer: MouseEvent = down;

    const follow = (): { from: number; place: number } | null => {
      const { groups } = currentLibrary();
      const from = groups.findIndex(({ id }) => id === groupId);
      const next = row.nextElementSibling as HTMLElement | null;
      const pitch = next ? next.offsetTop - row.offsetTop : 0;
      const { left, right, top } = list.getBoundingClientRect();
      const { clientX: x, clientY: y } = pointer;
      const last = groups.length - 1;
      const inside =
        x > left - LEEWAY && x < right + LEEWAY && y > top - LEEWAY && y < top + groups.length * pitch + LEEWAY;
      if (from === -1 || pitch <= 0 || !inside) {
        setDrag(null);
        return null;
      }
      const shift = clamp(y - grabbedAt - top - from * pitch, -from * pitch, (last - from) * pitch);
      const place = from + Math.round(shift / pitch);
      list.style.setProperty("--yousubs-drag", `${shift}px`);
      setDrag((shown) => (shown?.place === place ? shown : { groupId, place }));
      return { from, place };
    };

    const cancel = () => {
      step = "cancelled";
      setDrag(null);
    };

    const drop = async () => {
      const landing = follow();
      if (landing && landing.place !== landing.from) {
        const others = currentLibrary().groups.filter(({ id }) => id !== groupId);
        const following = others.slice(landing.place).map(({ id }) => id);
        saving.current = true;
        await changeLibrary((library) => moveGroup(library, groupId, following));
        saving.current = false;
      }
      setDrag(null);
    };

    const move = (event: PointerEvent) => {
      pointer = event;
      if (step === "pressed" && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) >= START_AFTER) {
        step = "dragging";
        row.setPointerCapture(event.pointerId);
      }
      if (step === "dragging") follow();
    };

    const release = (event: PointerEvent) => {
      pointer = event;
      // The click that ends a drag comes right after this event.
      setTimeout(() => listening.abort());
      if (step === "dragging") void drop();
    };

    const swallow = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };

    window.addEventListener("pointermove", move, options);
    window.addEventListener("pointerup", release, options);
    window.addEventListener("scroll", () => step === "dragging" && follow(), options);
    window.addEventListener("click", (event) => step !== "pressed" && swallow(event), options);
    window.addEventListener(
      "pointercancel",
      () => {
        cancel();
        listening.abort();
      },
      options,
    );
    window.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Escape" || step !== "dragging") return;
        swallow(event);
        cancel();
      },
      options,
    );
  };

  const look = (groupId: string, index: number): string => {
    if (!drag) return "side-row";
    if (drag.groupId === groupId) return "side-row dragged";
    const from = currentLibrary().groups.findIndex(({ id }) => id === drag.groupId);
    if (from < index && index <= drag.place) return "side-row aside-up";
    if (drag.place <= index && index < from) return "side-row aside-down";
    return "side-row";
  };

  return { dragging: drag !== null, look, press };
}

const NAMES = { Tonal: "Tonal", Filled: "Solid", Outline: "Outline" };

// The soft light and thin bright rim on YouTube's grey, solid and outlined buttons. Its text buttons have none.
export function Light({ on: look }: { on: string }) {
  const kind = look.match(/ytSpecButtonShapeNext(Tonal|Filled|Outline)\b/)?.[1] as keyof typeof NAMES | undefined;
  if (!kind) return null;
  const rim = "contribYtLightShapeStaticRimLight";
  const wash = "contribYtLightShapeStaticWashLight";
  return (
    <span class={`light contribYtLightShapeHost ${rim} ${rim}${NAMES[kind]}`}>
      {kind !== "Outline" && <span class={`${wash} ${wash}${NAMES[kind]}`} />}
    </span>
  );
}

// Tells the styles of a sidebar row where the mouse is, for the light that follows it.
export function moveLight({ target, clientX, clientY }: PointerEvent): void {
  const row = (target as Element).closest<HTMLElement>(".side-link");
  if (!row) return;
  const { left, top } = row.getBoundingClientRect();
  row.style.setProperty("--light-x", `${clientX - left}px`);
  row.style.setProperty("--light-y", `${clientY - top}px`);
}

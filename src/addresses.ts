import type { Destination } from "./bridge";

export function addressOf(destination: Destination): string {
  switch (destination.kind) {
    case "group":
      return `/feed/subscriptions?yousubs=${encodeURIComponent(destination.view)}`;
    case "import":
      return "/feed/channels?yousubs=import";
    case "channel":
      return `/channel/${destination.id}`;
    case "video":
      return `/watch?v=${destination.id}`;
  }
}

export function openPlace(address: string): { kind: "group"; view: string } | { kind: "import" } | null {
  const url = new URL(address);
  const place = url.searchParams.get("yousubs");
  if (!place) return null;
  if (url.pathname === "/feed/subscriptions") return { kind: "group", view: place };
  return url.pathname === "/feed/channels" && place === "import" ? { kind: "import" } : null;
}

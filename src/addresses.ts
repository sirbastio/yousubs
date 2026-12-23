import type { Destination } from "./bridge";

export function addressOf(destination: Destination): string {
  switch (destination.kind) {
    case "group":
      return `/feed/subscriptions?yousubs=${encodeURIComponent(destination.view)}`;
    case "channel":
      return `/channel/${destination.id}`;
    case "video":
      return `/watch?v=${destination.id}`;
  }
}

export function viewAt(address: string): string | null {
  const url = new URL(address);
  return url.pathname === "/feed/subscriptions" ? url.searchParams.get("yousubs") || null : null;
}
